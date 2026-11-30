import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {ZodError} from 'zod';
import {createAccountRouter} from '../server/account-routes.mjs';
import {profileDefaults,profileSchema,assertComplete,recommendationProfile,accountView} from '../server/profile.mjs';
import {rank} from '../server/ranking.mjs';
import {catalog} from '../server/catalog.mjs';
import {normalizeProducts} from '../server/discovery-products.mjs';

test('profile validation rejects invalid fields, injected entitlement and fabricated coordinates',()=>{
  const profile=structuredClone(profileDefaults);
  assert.ok(profileSchema.safeParse(profile).success);
  for(const patch of [{radius:20},{maxBudget:-1},{budget:Infinity},{plan:'Premium'},{postalCode:'invalid'},{locationId:'https://example.com'}]) {
    assert.equal(profileSchema.safeParse({...profile,...patch}).success,false);
  }
  assert.throws(()=>assertComplete(profile,true));
  assert.throws(()=>assertComplete({...profile,firstName:'A',displayName:'A',locationId:'FEUZB',latitude:43,longitude:-79,city:'Toronto',province:'Ontario'},false));
});
test('confirmed profile maps hard maximum, soft budget, colour and product-source preferences',()=>{
  const profile={...profileDefaults,budget:30,maxBudget:80,colors:['Black'],productTypes:['secondhand']};
  const prefs=recommendationProfile(profile,'Free');
  assert.equal(prefs.budget,80);assert.equal(prefs.generalBudget,30);assert.equal(prefs.plan,'Free');
  const items=rank(catalog,prefs);
  assert.ok(items.length>0&&items.length<=5);
  assert.ok(items.every(p=>p.price<=80&&p.condition==='Secondhand'));
  const black=catalog.find(p=>p.color==='Black');
  assert.ok(rank([{...black,price:20}],prefs)[0].scoreParts.color>0);
});
test('multiple sizes validate and legacy single-size accounts remain compatible',()=>{
  const profile=profileSchema.parse({...profileDefaults,size:['L','M','M'],shoeSize:['10','9']});
  assert.deepEqual(profile.size,['M','L']);
  assert.deepEqual(profile.shoeSize,['9','10']);
  const legacy=profileSchema.parse({...profileDefaults,size:'S',shoeSize:'8'});
  assert.deepEqual(legacy.size,['S']);assert.deepEqual(legacy.shoeSize,['8']);
  for(const patch of [{size:['XXL']},{shoeSize:['100']},{size:[1]},{size:['']}]) {
    assert.equal(profileSchema.safeParse({...profileDefaults,...patch}).success,false);
  }
  const response=accountView({profile:{size:'M',shoeSize:'9'}},{email:'test@example.test',imageUrl:''});
  assert.deepEqual(response.profile.size,['M']);assert.deepEqual(response.profile.shoeSize,['9']);
  assert.deepEqual(profileSchema.parse({...profileDefaults,size:[],shoeSize:[]}).size,[]);
});
test('audience preferences accept men and women selections and feed recommendations',()=>{
  const profile=profileSchema.parse({...profileDefaults,audiences:['womens','mens','womens']});
  assert.deepEqual(profile.audiences,['womens','mens']);
  assert.deepEqual(recommendationProfile(profile,'Free').audiences,['womens','mens']);
  assert.deepEqual(profileSchema.parse({...profileDefaults,audiences:undefined}).audiences,[]);
  assert.equal(profileSchema.safeParse({...profileDefaults,audiences:['kids']}).success,false);
});

test('private account routes reject unauthenticated requests',async()=>{
  const app=express();app.use(express.json());
  app.use('/api',createAccountRouter({getAuth:()=>({userId:null})}));
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try {
    const base=`http://127.0.0.1:${server.address().port}/api`;
    for(const [path,method] of [['/me','GET'],['/me','PUT'],['/me','DELETE'],['/demo-membership','PUT'],['/recommendations','POST'],['/feedback','PUT'],['/saved/demo-1','PUT']]) {
      const result=await fetch(base+path,{method,headers:{'Content-Type':'application/json'},...(method==='GET'?{}:{body:'{}'})});
      assert.equal(result.status,401,`${method} ${path}`);
    }
  } finally {await new Promise(resolve=>server.close(resolve));}
});

// Explicit opt-in: runs against the development database, and only deletes its own generated test rows.
test('development PostgreSQL keeps two accounts isolated and persists profile/saved/feedback/deletion',{skip:!process.env.RUN_DB_TESTS},async()=>{
  const {pool,ensureAccount,findAccount}=await import('../server/db.mjs');
  const suffix=crypto.randomUUID();
  const a=`upsight-test-a-${suffix}`,b=`upsight-test-b-${suffix}`;
  const deleted=[];
  let failProviderDeletion=false;
  const clerkClient={users:{
    getUser:async id=>({primaryEmailAddressId:'email',emailAddresses:[{id:'email',emailAddress:`${id}@example.test`,verification:{status:'verified'}}],imageUrl:''}),
    deleteUser:async id=>{if(failProviderDeletion)throw Object.assign(new Error('Unavailable'),{status:503});deleted.push(id);},
  }};
  const app=express();app.use(express.json());
  // Test-only identity injection; never mounted by server/index.mjs.
  app.use('/api',createAccountRouter({getAuth:req=>({userId:req.get('x-test-identity')}),clerkClient,pool,ensureAccount,findAccount}));
  app.use((error,_req,res,_next)=>res.status(error instanceof ZodError?400:error.status||500).json({error:error.message}));
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}/api`;
  async function call(user,path,method='GET',body) {
    const response=await fetch(base+path,{method,headers:{'x-test-identity':user,'Content-Type':'application/json'},
      ...(body===undefined?{}:{body:JSON.stringify(body)})});
    return {status:response.status,data:await response.json()};
  }
  try {
    for(const user of [a,b]){
      const response=await call(user,'/me');assert.equal(response.status,200);assert.equal(response.data.membership,'Free');
      assert.equal(response.data.onboardingComplete,false);assert.equal(response.data.profile.radius,25);
    }
    const profile={...structuredClone(profileDefaults),firstName:'Tester',displayName:'Private A',watchlist:['black jacket'],colors:['Black'],maxBudget:65};
    let response=await call(a,'/me','PUT',{profile,step:3});assert.equal(response.status,200);
    // Re-read with no client state to verify PostgreSQL persistence and resume position.
    response=await call(a,'/me');assert.equal(response.data.profile.displayName,'Private A');assert.equal(response.data.onboardingStep,3);
    response=await call(b,'/me');assert.equal(response.data.profile.displayName,'');assert.equal(response.data.onboardingStep,0);
    const crossSite=await fetch(base+'/me',{method:'PUT',headers:{'x-test-identity':a,'Content-Type':'application/json',Origin:'https://attacker.example'},body:JSON.stringify({profile,step:3})});
    assert.equal(crossSite.status,403);
    assert.equal((await call(a,'/recommendations','POST',{profile:{maxBudget:9999,plan:'Premium'}})).status,403);
    assert.equal((await call(a,'/me','PUT',{profile:{...profile,plan:'Premium'},step:3})).status,400);
    assert.equal((await call(a,'/me','PUT',{profile,step:5,complete:true,consent:false})).status,400);
    await call(a,'/saved/demo-1','PUT',{saved:true});await call(a,'/saved/demo-1','PUT',{saved:true});
    await call(a,'/feedback','PUT',{feedback:{'demo-1':'hide'}});
    response=await call(a,'/me');assert.deepEqual(response.data.saved,['demo-1']);assert.equal(response.data.feedback['demo-1'],'hide');
    response=await call(b,'/me');assert.deepEqual(response.data.saved,[]);assert.deepEqual(response.data.feedback,{});
    await call(a,'/feedback','PUT',{feedback:{}});assert.deepEqual((await call(a,'/me')).data.feedback,{});
    await call(a,'/saved/demo-1','PUT',{saved:false});assert.deepEqual((await call(a,'/me')).data.saved,[]);
    assert.equal((await call(a,'/saved/not-real','PUT',{saved:true})).status,404);
    assert.equal((await call(a,'/feedback','PUT',{feedback:{'not-real':'hide'}})).status,400);
    // Complete with independently verified Canadian gazetteer coordinates, rejecting client coordinate claims.
    const location={...profile,size:['M','L'],shoeSize:['9','10'],locationId:'FEUZB',city:'Fabricated',province:'Fabricated',latitude:0,longitude:0};
    response=await call(a,'/me','PUT',{profile:location,step:5,complete:true,consent:true});
    assert.equal(response.status,200);assert.equal(response.data.profile.city,'Toronto');
    assert.notEqual(response.data.profile.latitude,0);assert.ok(response.data.consentAt);
    assert.deepEqual((await call(a,'/me')).data.profile.size,['M','L']);
    assert.deepEqual((await call(a,'/me')).data.profile.shoeSize,['9','10']);
    const recommendations=await call(a,'/recommendations','POST',{profile:{budget:99999,plan:'Premium'},userId:b});
    assert.equal(recommendations.status,200);assert.equal(recommendations.data.limit,5);
    assert.ok(recommendations.data.items.every(x=>x.price<=65));
    // Server-owned live snapshots stay private and survive an expired search cache.
    const live=normalizeProducts([{title:'Cotton shirt',source:'Canadian retailer',price:'$20.00',link:'https://www.google.com/search?ibp=oshop&q=shirt'}]);
    await pool.query(`INSERT INTO upsight_discovery(user_id,products,cached_items,fetched_at)
      VALUES($1,$2::jsonb,$2::jsonb,now()-interval '2 hours')`,[a,JSON.stringify(live)]);
    assert.equal((await call(a,`/saved/${live[0].id}`,'PUT',{saved:true})).status,200);
    assert.equal((await call(b,`/saved/${live[0].id}`,'PUT',{saved:true})).status,404);
    assert.equal((await call(b,'/feedback','PUT',{feedback:{[live[0].id]:'like'}})).status,400);
    assert.ok((await call(a,'/discovery')).data.catalog.some(x=>x.id===live[0].id));
    assert.ok(!(await call(b,'/me')).data.saved.includes(live[0].id));
    // Only the explicit demo simulator may change membership; no billing is involved.
    assert.equal((await call(a,'/demo-membership','PUT',{membership:'Premium'})).status,400);
    assert.equal((await call(a,'/demo-membership','PUT',{membership:'Premium',demoConsent:false})).status,400);
    assert.equal((await call(a,'/demo-membership','PUT',{membership:'Premium',demoConsent:true,userId:b})).status,400);
    const crossPlan=await fetch(base+'/demo-membership',{method:'PUT',headers:{
      'x-test-identity':a,'Content-Type':'application/json',Origin:'https://attacker.example'},
      body:JSON.stringify({membership:'Premium',demoConsent:true})});
    assert.equal(crossPlan.status,403);
    const beforeUpgrade=(await call(a,'/me')).data;
    assert.equal((await call(a,'/demo-membership','PUT',{membership:'Premium',demoConsent:true})).data.membership,'Premium');
    assert.equal((await call(a,'/recommendations','POST',{profile:{plan:'Free'}})).data.limit,150);
    const afterUpgrade=(await call(a,'/me')).data;
    assert.deepEqual(afterUpgrade.saved,beforeUpgrade.saved);
    assert.deepEqual(afterUpgrade.feedback,beforeUpgrade.feedback);
    assert.deepEqual(afterUpgrade.profile,beforeUpgrade.profile);
    assert.equal((await call(b,'/me')).data.membership,'Free');
    assert.equal((await call(a,'/demo-membership','PUT',{membership:'Free',demoConsent:true})).data.membership,'Free');
    assert.equal((await call(a,'/recommendations','POST',{})).data.limit,5);
    assert.deepEqual((await call(a,'/me')).data.saved,beforeUpgrade.saved);
    assert.equal((await call(a,'/me','DELETE',{confirmation:'no'})).status,400);
    assert.equal((await call(a,'/me','DELETE',{confirmation:'DELETE'})).status,200);
    assert.ok(deleted.includes(a));assert.equal(await findAccount(a),undefined);assert.ok(await findAccount(b));
    assert.equal((await pool.query('SELECT user_id FROM upsight_discovery WHERE user_id=$1',[a])).rowCount,0);
    failProviderDeletion=true;
    assert.equal((await call(b,'/me','DELETE',{confirmation:'DELETE'})).status,503);
    assert.deepEqual((await findAccount(b)).profile,{});
    assert.equal((await call(b,'/me')).status,409);
    assert.equal((await call(b,'/saved/demo-1','PUT',{saved:true})).status,409);
    failProviderDeletion=false;
    assert.equal((await call(b,'/me','DELETE',{confirmation:'DELETE'})).status,200);
    assert.equal(await findAccount(b),undefined);
  } finally {
    await pool.query('DELETE FROM upsight_accounts WHERE user_id = ANY($1::text[])',[[a,b]]);
    await new Promise(resolve=>server.close(resolve));
    await pool.end();
  }
});
