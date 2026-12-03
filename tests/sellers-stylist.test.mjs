import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {ZodError} from 'zod';
import {catalog,withDemoPostingTimes} from '../server/catalog.mjs';
import {sellers,findSeller} from '../server/sellers.mjs';
import {accountTrialCatalog} from '../server/trial-service.mjs';
import {createStylistService,validateOutfits} from '../server/stylist-service.mjs';
import {createAccountRouter} from '../server/account-routes.mjs';
import {profileDefaults} from '../server/profile.mjs';

test('all trial products have stable recurring fictional sellers',()=>{
  assert.equal(sellers.length,24);
  const counts=new Map();
  for(const product of catalog) {
    assert.equal(product.synthetic,true);
    const seller=findSeller(product.sellerId);
    assert.ok(seller);
    assert.equal(seller.name,product.sellerName);
    counts.set(seller.id,(counts.get(seller.id)||0)+1);
  }
  assert.equal(counts.size,24);
  assert.ok([...counts.values()].every(count=>count>=7&&count<=8));
  assert.equal(findSeller('unknown'),null);
});

test('synthetic source posting times span 0–24h and remain stable within the drop',()=>{
  const now=Date.parse('2026-12-01T19:13:00Z');
  const first=withDemoPostingTimes(catalog,now,now);
  const later=withDemoPostingTimes(catalog,now+3_600_000,now);
  assert.deepEqual(first.map(p=>p.sourcePostedAt),later.map(p=>p.sourcePostedAt));
  assert.ok(first.every(p=>now-Date.parse(p.sourcePostedAt)>=0&&now-Date.parse(p.sourcePostedAt)<86_400_000));
  assert.ok(new Set(first.map(p=>p.sourcePostedAt)).size>100);
});

test('AI output must contain three distinct outfits using only valid item references',()=>{
  const tops=catalog.filter(product=>['Tops','Knitwear'].includes(product.category));
  const bottoms=catalog.filter(product=>product.category==='Bottoms');
  const valid={outfits:Array.from({length:3},(_,index)=>({
    title:`Look ${index+1}`,explanation:'A coordinated look from the daily drop.',
    productIds:[tops[index].id,bottoms[index].id],
  }))};
  assert.equal(validateOutfits(valid,catalog).length,3);
  assert.throws(()=>validateOutfits({outfits:valid.outfits.map((outfit,index)=>index===0
    ?{...outfit,productIds:[tops[0].id,catalog.find(product=>product.category==='Jackets').id]}
    :outfit)},catalog),/top and a bottom/);
  const knitwearLook={...valid,outfits:valid.outfits.map((outfit,index)=>index===2
    ?{...outfit,productIds:[catalog.find(product=>product.category==='Knitwear').id,bottoms[2].id]}
    :outfit)};
  assert.equal(validateOutfits(knitwearLook,catalog).length,3,'Knitwear counts as a top layer');
  assert.throws(()=>validateOutfits({outfits:valid.outfits.slice(0,2)},catalog));
  assert.throws(()=>validateOutfits({outfits:[...valid.outfits,valid.outfits[0]]},catalog));
  assert.throws(()=>validateOutfits({outfits:[valid.outfits[0],valid.outfits[0],valid.outfits[2]]},catalog),/duplicate outfits/);
  const repeatedPair={...valid,outfits:[valid.outfits[0],{
    ...valid.outfits[1],productIds:[tops[0].id,bottoms[0].id,catalog.find(product=>product.category==='Jackets').id],
  },valid.outfits[2]]};
  assert.throws(()=>validateOutfits(repeatedPair,catalog),/duplicate outfits/);
  for(const ids of [[catalog[0].id,'fake'],[catalog[0].id,catalog[0].id],[catalog[0].id]])
    assert.throws(()=>validateOutfits({outfits:valid.outfits.map((outfit,index)=>index===0?{...outfit,productIds:ids}:outfit)},catalog));
});

test('Stylist rejects Free accounts before accessing storage or AI',async()=>{
  let touched=false;
  const service=createStylistService({pool:{query:async()=>{touched=true;}},generate:async()=>{touched=true;}});
  for(const method of ['read','generate'])await assert.rejects(service[method]({user_id:'free',membership:'Free'}),error=>error.status===403);
  assert.equal(touched,false);
});

test('new private endpoints reject unauthenticated requests',async()=>{
  const app=express();app.use(express.json());
  app.use('/api',createAccountRouter({getAuth:()=>({userId:null})}));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  try {
    for(const [path,method] of [['/trial-catalog','GET'],['/seller-favorites/seller-01','PUT'],['/stylist','GET'],['/stylist/generate','POST']]) {
      const result=await fetch(`http://127.0.0.1:${server.address().port}/api${path}`,{method,headers:{'Content-Type':'application/json'},...(method==='GET'?{}:{body:'{}'})});
      assert.equal(result.status,401);
    }
  } finally {await new Promise(resolve=>server.close(resolve));}
});

test('development seller favourites, posting snapshots, and Premium AI remain private and persistent',{skip:!process.env.RUN_DB_TESTS},async()=>{
  const {pool,ensureAccount,findAccount}=await import('../server/db.mjs');
  const a=`upsight-feature-${crypto.randomUUID()}`,b=`upsight-feature-${crypto.randomUUID()}`;
  let now=Date.parse('2026-12-01T19:13:00Z'),generations=0,budgetUsed=0;
  const safeQuery=(client)=>(sql,params)=>{
    // Isolate the demo-wide AI allowance; these tests never contact a model or consume its allowance.
    if(sql.includes('upsight_stylist_budget')) {
      if(sql.startsWith('UPDATE'))return Promise.resolve({rows:budgetUsed<50?[{requests:++budgetUsed}]:[]});
      return Promise.resolve({rows:sql.startsWith('SELECT')?[{requests:budgetUsed}]:[]});
    }
    return client.query(sql,params);
  };
  const testPool={query:safeQuery(pool),connect:async()=>{
    const client=await pool.connect();
    return {query:safeQuery(client),release:()=>client.release()};
  }};
  let configured=true,invalidOutput=false;
  const stylist=createStylistService({pool:testPool,clock:()=>now,isConfigured:()=>configured,generate:async products=>{
    generations++;
    const tops=products.filter(product=>['Tops','Knitwear'].includes(product.category));
    const bottoms=products.filter(product=>product.category==='Bottoms');
    return {outfits:Array.from({length:3},(_,index)=>({
      title:`Daily outfit ${index+1}`,explanation:'A coordinated demo look.',
      productIds:invalidOutput&&index===0?['fake',bottoms[index].id]:[tops[index%tops.length].id,bottoms[index%bottoms.length].id],
    }))};
  }});
  const clerkClient={users:{getUser:async()=>({primaryEmailAddressId:'email',emailAddresses:[{id:'email',emailAddress:'test@example.test',verification:{status:'verified'}}]}),deleteUser:async()=>{}}};
  const app=express();app.use(express.json());
  app.use('/api',createAccountRouter({getAuth:req=>({userId:req.get('x-test-identity')}),clerkClient,pool:testPool,ensureAccount,findAccount,stylist}));
  app.use((error,_req,res,_next)=>res.status(error instanceof ZodError?400:error.status||500).json({error:error.message}));
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const call=async(user,path,method='GET',body)=>{
    const response=await fetch(`http://127.0.0.1:${server.address().port}/api${path}`,{method,headers:{'x-test-identity':user,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
    return {status:response.status,data:await response.json()};
  };
  try {
    await ensureAccount(a);await ensureAccount(b);
    assert.equal((await call(a,'/saved/demo-1','PUT',{saved:true})).status,200);
    const [fav1,fav2]=await Promise.all(['seller-01','seller-02'].map(id=>call(a,`/seller-favorites/${id}`,'PUT',{favorite:true})));
    assert.equal(fav1.status,200);assert.equal(fav2.status,200);
    const saved=(await findAccount(a)).saved;
    assert.ok(saved.includes('demo-1')&&saved.includes('seller:seller-01')&&saved.includes('seller:seller-02'));
    assert.deepEqual((await findAccount(b)).saved,[]);
    assert.equal((await call(a,'/seller-favorites/seller-99','PUT',{favorite:true})).status,404);
    assert.equal((await call(a,'/seller-favorites/seller-01','PUT',{favorite:'yes'})).status,400);
    assert.equal((await call(a,'/seller-favorites/seller-01','PUT',{favorite:false})).status,200);
    assert.ok((await findAccount(a)).saved.includes('demo-1'));
    await call(a,'/seller-favorites/seller-02','PUT',{favorite:true});
    assert.equal((await findAccount(a)).saved.filter(id=>id==='seller:seller-02').length,1);

    let account=await findAccount(a);
    const first=await accountTrialCatalog(pool,account,now);
    const second=await accountTrialCatalog(pool,account,now+3_600_000);
    assert.deepEqual(first,second);
    const savedTime=first.find(p=>p.id==='demo-1').sourcePostedAt;
    await pool.query('UPDATE upsight_trial_drops SET saved_postings=$2::jsonb WHERE user_id=$1',[a,JSON.stringify({'demo-1':savedTime})]);
    const tomorrow=await accountTrialCatalog(pool,account,now+86_400_000);
    assert.equal(tomorrow[0].sourcePostedAt,savedTime);
    assert.notEqual(tomorrow[1].sourcePostedAt,first[1].sourcePostedAt);
    assert.equal((await call(a,'/stylist')).status,403);
    await pool.query(`UPDATE upsight_accounts SET membership='Premium',onboarding_complete=true,consent_at=now(),profile=$2::jsonb WHERE user_id=$1`,
      [a,JSON.stringify({...profileDefaults,maxBudget:150})]);
    account=await findAccount(a);
    configured=false;
    const unconfigured=await stylist.read(account);assert.equal(unconfigured.canGenerate,true);
    assert.match(unconfigured.allowanceMessage,/ready-made/);
    const offline=await stylist.generate(account);
    assert.equal(offline.source,'ready-made');assert.equal(offline.outfits.length,3);
    assert.equal(generations,0);
    configured=true;
    account.profile={...account.profile,colors:['Navy']};now+=61_000;
    const [one,two]=await Promise.all([stylist.generate(account),stylist.generate(account)]);
    assert.deepEqual(one.outfits,two.outfits);assert.equal(one.outfits.length,3);assert.equal(one.source,'groq');assert.equal(generations,1);
    assert.equal((await stylist.read(account)).cached,true);
    await stylist.generate(account);assert.equal(generations,1);
    // Preference change invalidates cached outfits, but cannot bypass cooldown or daily cap.
    account.profile={...account.profile,colors:['Black']};
    await assert.rejects(stylist.generate(account),error=>error.status===429);
    now+=61_000;
    invalidOutput=true;
    const invalidFallback=await stylist.generate(account);
    assert.equal(invalidFallback.source,'ready-made');assert.equal(invalidFallback.outfits.length,3);assert.equal(generations,2);
    account.profile={...account.profile,colors:['Cream']};now+=61_000;
    await assert.rejects(stylist.generate(account),error=>error.status===429&&error.message==='Today’s 3 outfit generations have been used. Your next 3 will be available at midnight.');
    assert.equal((await stylist.read(account)).canGenerate,false);
    assert.equal((await stylist.read(account)).allowanceMessage,'Today’s 3 outfit generations have been used. Your next 3 will be available at midnight.');
    await pool.query(`UPDATE upsight_accounts SET membership='Free' WHERE user_id=$1`,[a]);
    assert.equal((await call(a,'/stylist')).status,403);
    assert.equal((await call(a,'/stylist/generate','POST',{})).status,403);
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM upsight_stylist WHERE user_id=$1',[b])).rows[0].n,0);
    const before=(await findAccount(a)).saved;
    assert.ok(before.includes('demo-1')&&before.includes('seller:seller-02'));
    assert.equal((await call(a,'/me','DELETE',{confirmation:'DELETE'})).status,200);
    for(const table of ['upsight_stylist','upsight_trial_drops']) {
      assert.equal((await pool.query(`SELECT count(*)::int AS n FROM ${table} WHERE user_id=$1`,[a])).rows[0].n,0);
    }
  } finally {
    await pool.query('DELETE FROM upsight_accounts WHERE user_id=ANY($1::text[])',[[a,b]]);
    await new Promise(resolve=>server.close(resolve));
    await pool.end();
  }
});
