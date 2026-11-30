import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createAccountRouter} from '../server/account-routes.mjs';
import {buildSearch,searchKey,parsePrice,normalizeProducts,rankDiscovery,safeProductLink} from '../server/discovery-products.mjs';
import {createDiscoveryService} from '../server/discovery-service.mjs';
import {profileDefaults,recommendationProfile} from '../server/profile.mjs';
import {catalog} from '../server/catalog.mjs';

const profile={...profileDefaults,preferredBrands:['Uniqlo'],categories:['Tops'],maxBudget:100};
const row=(n=1,extra={})=>({title:`UNIQLO cotton shirt ${n}`,source:'Uniqlo Canada',price:'$19.90',
  link:`https://www.google.com/search?ibp=oshop&q=shirt&prds=catalogid:${n}`,imageUrl:'https://images.example.com/shirt.jpg',...extra});
const products=(count=10)=>normalizeProducts(Array.from({length:count},(_,i)=>row(i)));
const prefs=recommendationProfile(profile,'Free');

test('queries use shopping preferences, not identity or precise Canadian location',()=>{
  const query=buildSearch({...profile,firstName:'PRIVATE_NAME',postalCode:'PRIVATE_CODE',city:'PRIVATE_CITY',latitude:45,longitude:-79,size:'M',styles:['minimal'],colors:['Black'],blockedBrands:['Nike'],watch:'cotton',watchlist:['linen']});
  assert.equal(query.gl,'ca');assert.equal(query.location,'Canada');
  assert.match(query.q,/Uniqlo Tops minimal Black size M cotton linen under 100 CAD -Nike/);
  assert.doesNotMatch(JSON.stringify(query),/PRIVATE|latitude|longitude/);
  assert.equal(searchKey(profile),searchKey({...profile,firstName:'another'}));
  assert.notEqual(searchKey(profile),searchKey({...profile,maxBudget:25}));
});

test('price parsing never infers CAD from a dollar sign or Canadian targeting',()=>{
  assert.deepEqual(parsePrice('$19.90'),{price:19.9,currency:null,displayPrice:'$19.90'});
  for(const value of ['CA$ 19.90','C$19.90','CAD 19.90','19.90 CAD'])assert.equal(parsePrice(value).currency,'CAD');
  assert.equal(parsePrice('US$19.90').currency,'USD');
  for(const value of ['$10–$20','$10 / month','From $10','€10','not a price',''])assert.equal(parsePrice(value).price,null);
  assert.equal(parsePrice('CAD 1,299.99').price,1299.99);
});

test('normalization rejects unsafe and excluded sources, deduplicates and preserves provenance',()=>{
  const normalized=normalizeProducts([row(),row(),row(2,{link:'javascript:alert(1)'}),row(3,{source:'Kijiji'}),row(4,{link:'https://facebook.com/marketplace/item/1'}),row(5,{title:''})]);
  assert.equal(normalized.length,1);assert.equal(normalized[0].synthetic,false);
  assert.equal(normalized[0].linkKind,'google-shopping');assert.equal(normalized[0].currency,null);
  assert.equal(normalized[0].sizes,null);assert.equal(normalized[0].condition,'Unverified');
  assert.equal(normalizeProducts([row(4,{link:'https://www.uniqlo.com/ca/en/products/123'})])[0].linkKind,'retailer');
  for(const url of ['http://example.com','https://127.0.0.1/x','https://user:secret@example.com','https://localhost/x','https://example.com:5000','https://[::1]/x'])assert.equal(safeProductLink(url),null);
  assert.throws(()=>normalizeProducts({wrong:'shape'}),/invalid product/);
});

test('only explicit CAD is verified; unknown and USD remain previews under a shared numeric ceiling and cap',()=>{
  const all=products(30);
  all[0]={...all[0],currency:'CAD'};
  all[1]={...all[1],currency:'USD'};
  all[2]={...all[2],price:101};
  all[3]={...all[3],price:null};
  const free=rankDiscovery(all,prefs,{},'Free');
  assert.equal(free.items.length,1);assert.equal(free.previews.length,4);
  assert.ok(free.previews.some(x=>!x.currency&&!x.budgetVerified));
  assert.ok(free.items.every(x=>x.currency==='CAD'&&x.budgetVerified));
  assert.ok(![...free.items,...free.previews].some(x=>x.price>100));
  const premium=rankDiscovery(all,prefs,{},'Premium');
  assert.equal(premium.items.length+premium.previews.length,25);
  const cases=normalizeProducts([row(80,{price:'$80'}),row(81,{price:'USD 80'}),row(82,{price:'USD 50'}),row(83,{price:'CAD 99'}),row(84,{price:'$101'}),row(85,{price:'unknown'})]);
  const result=rankDiscovery(cases,prefs,{},'Premium');
  assert.equal(result.items.length,1);assert.equal(result.previews.length,3);
  assert.ok(result.previews.some(x=>x.currency==='USD'&&x.price===80));
  assert.ok(result.previews.every(x=>!x.budgetVerified&&!x.priceCheck));
  assert.ok(![...result.items,...result.previews].some(x=>x.price>100||x.price===null));
  assert.ok(result.previews.every(x=>!/Within CAD/.test(x.explanation)));
});

test('brand exclusions, unresolved brand identity and own/hide feedback are hard exclusions',()=>{
  const all=products();
  all.push(...normalizeProducts([row(99,{title:'Nike running shirt'}),row(100,{title:'Mystery cotton shirt'})]));
  const result=rankDiscovery(all,{...prefs,blockedBrands:['Nike']},{[all[0].id]:'hide',[all[1].id]:'own'},'Premium');
  assert.ok(result.previews.length);
  assert.ok(result.previews.every(x=>x.brand==='Uniqlo'));
  assert.ok(!result.previews.some(x=>[all[0].id,all[1].id].includes(x.id)));
});

// Minimal persistent repository double: no provider credits or development allowance are consumed.
function harness({fetcher,now=Date.now(),budget=0,key='test-key'}={}) {
  let state,requests=budget,account={user_id:'test-user',status:'active',profile,membership:'Free',feedback:{},saved:[]};
  let calls=0;
  const pool={connect:async()=>({...pool,release(){}}),query:async(sql,params=[])=>{
    if(/^(BEGIN|COMMIT|ROLLBACK)/.test(sql))return {rows:[]};
    if(sql.includes('SELECT status FROM upsight_accounts'))return {rows:[{status:account.status}]};
    if(sql.includes('SELECT * FROM upsight_accounts'))return {rows:[account]};
    if(sql.startsWith('INSERT INTO upsight_discovery(')){state??={user_id:account.user_id,products:[],cached_items:[],daily_requests:0};return {rows:[]};}
    if(sql.startsWith('INSERT INTO upsight_discovery_budget'))return {rows:[]};
    if(sql.startsWith('UPDATE upsight_discovery_budget')){if(requests>=50)return {rows:[]};requests++;return {rows:[{requests}]};}
    if(sql.includes('SELECT products FROM upsight_discovery'))return {rows:state?[{products:state.products}]:[]};
    if(sql.includes('SELECT * FROM upsight_discovery'))return {rows:state?[state]:[]};
    if(sql.includes('SET last_request_at')){Object.assign(state,{last_request_at:params[1],request_day:params[2],daily_requests:params[3]});return {rows:[]};}
    if(sql.includes('SET cache_key=')){Object.assign(state,{cache_key:params[1],cached_items:JSON.parse(params[2]),products:JSON.parse(params[3]),fetched_at:params[4]});return {rows:[]};}
    if(sql.includes('SET products=(')){state.products=[...new Map([...state.products,...JSON.parse(params[1])].map(x=>[x.id,x])).values()];return {rows:[]};}
    throw Error(`Unexpected SQL in test: ${sql}`);
  }};
  const options={pool,apiKey:()=>key,clock:()=>now,fetcher:async(...args)=>{calls++;return fetcher?fetcher(...args):{ok:true,json:async()=>({shopping:Array.from({length:12},(_,i)=>row(i))})};}};
  const service=createDiscoveryService(options);
  return {service,account,pool,restart:()=>createDiscoveryService(options),get state(){return state;},get calls(){return calls;},get requests(){return requests;},advance:ms=>{now+=ms;}};
}

test('read-only loads never search; click searches, concurrent clicks deduplicate and cached clicks are free',async()=>{
  const h=harness();
  const initial=await h.service.read(h.account);
  assert.equal(initial.fetchedAt,null);assert.equal(h.calls,0);
  assert.equal(initial.trialItems.length,5);assert.ok(catalog.every(x=>x.condition==='Secondhand'));
  assert.ok(initial.trialItems.every(x=>x.condition==='Secondhand'&&x.synthetic));
  h.account.profile={...profile,productTypes:['new']};
  assert.equal((await h.service.read(h.account)).trialItems.length,5);
  h.account.profile=profile;
  const results=await Promise.all([h.service.search(h.account),h.service.search(h.account)]);
  assert.equal(h.calls,1);assert.equal(h.requests,1);assert.equal(results[0].previews.length,5);
  assert.equal(results[0].trialItems.length,5);
  assert.equal((await h.service.search(h.account)).cached,true);assert.equal(h.calls,1);
  assert.equal((await h.restart().search(h.account)).cached,true);assert.equal(h.calls,1,'Cache survives a new service instance');
  const old=h.state.products[0];
  h.account.feedback[old.id]='hide';
  const updated=await h.service.read(h.account);
  assert.equal(h.calls,1);assert.ok(!updated.previews.some(x=>x.id===old.id));
  assert.ok(await h.service.knownProduct(h.account.user_id,updated.previews[4].id));
  h.account.saved=[updated.previews[0].id];
  h.advance(31*60*1000);
  assert.equal((await h.service.read(h.account)).stale,true);assert.equal(h.calls,1);
  assert.ok((await h.service.search(h.account)).catalog.some(x=>x.id===h.account.saved[0]));
  assert.equal(h.calls,2);
});

test('demo Premium unlocks 150 eligible trial finds without increasing provider requests or losing saved IDs',async()=>{
  const h=harness();
  h.account.profile={...profile,maxBudget:1000,preferredBrands:[],categories:[]};
  h.account.membership='Premium';h.account.saved=['demo-179'];
  const premium=await h.service.read(h.account);
  assert.equal(premium.trialItems.length,150);
  assert.equal(premium.limit,25,'Online-market allowance remains separate from trial membership');
  assert.ok(premium.trialItems.every(x=>x.synthetic&&x.condition==='Secondhand'));
  h.account.membership='Free';
  assert.equal((await h.service.read(h.account)).trialItems.length,5);
  assert.deepEqual(h.account.saved,['demo-179']);
  assert.equal(h.calls,0);assert.equal(h.requests,0);
});

test('explanations use title evidence and never invent condition, size, delivery or inventory',()=>{
  const result=rankDiscovery(normalizeProducts([row(1,{title:'Uniqlo used black minimal shirt',price:'CAD 50'})]),
    {...prefs,colors:['Black'],styles:['minimal']});
  const item=result.items[0];
  assert.equal(item.condition,'Unverified');assert.equal(item.sizes,null);
  assert.match(item.explanation,/Title mentions Black/);
  assert.match(item.explanation,/condition unverified/);
  assert.doesNotMatch(item.explanation,/in stock|available nearby|ships to|size M available/i);
});

test('key, provider and response failures are explicit without replacing old results',async()=>{
  const missing=harness({key:''});
  await assert.rejects(missing.service.search(missing.account),/not configured/);assert.equal(missing.calls,0);
  for(const [status,expected] of [[401,/credentials/],[429,/allowance/],[500,/unavailable/]]) {
    const h=harness({fetcher:async()=>({ok:false,status})});
    await assert.rejects(h.service.search(h.account),expected);
    assert.equal(h.state.fetched_at,undefined);
  }
  const invalid=harness({fetcher:async()=>({ok:true,json:async()=>({shopping:{}})})});
  await assert.rejects(invalid.service.search(invalid.account),/invalid product/);
  const empty=harness({fetcher:async()=>({ok:true,json:async()=>({shopping:[]})})});
  assert.equal((await empty.service.search(empty.account)).previews.length,0);
  let offline=false;
  const retained=harness({fetcher:async()=>{if(offline)throw Error('offline');return {ok:true,json:async()=>({shopping:[row()]})};}});
  await retained.service.search(retained.account);retained.advance(31*60*1000);offline=true;
  await assert.rejects(retained.service.search(retained.account),/previous finds are unchanged/);
  const previous=await retained.service.read(retained.account);
  assert.equal(previous.stale,true);assert.equal(previous.previews.length,1);
});

test('persistent global and daily limits and profile changes prevent excess requests',async()=>{
  const capped=harness({budget:50});
  await assert.rejects(capped.service.search(capped.account),/allowance/);assert.equal(capped.calls,0);
  const h=harness();
  await h.service.search(h.account);
  h.account.profile={...profile,watch:'different'};
  await assert.rejects(h.service.search(h.account),/30 seconds/);
  assert.equal((await h.service.read(h.account)).stale,true);
  assert.equal((await h.service.read(h.account)).previews.length,5,'Previous response stays visible under current hard constraints');
  h.advance(31000);
  for(let i=0;i<4;i++){h.account.profile={...profile,watch:`query ${i}`};await h.service.search(h.account);h.advance(31000);}
  h.account.profile={...profile,watch:'sixth'};
  await assert.rejects(h.service.search(h.account),/5 live searches/);assert.equal(h.calls,5);
  h.advance(86400000);
  await h.restart().search(h.account);assert.equal(h.calls,6,'Daily limit resets on a new UTC day');
});

test('discovery API rejects anonymous and unconfirmed accounts and cross-origin/search-body injection',async()=>{
  const app=express();app.use(express.json());
  const account={user_id:'u',status:'active',onboarding_complete:false};
  let searches=0;
  app.use('/api',createAccountRouter({getAuth:req=>({userId:req.get('x-test-user')}),findAccount:async()=>account,
    discovery:{read:async()=>({items:[]}),search:async()=>{searches++;return {items:[]};}}}));
  app.use((e,_req,res,_next)=>res.status(400).json({error:e.message}));
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const base=`http://127.0.0.1:${server.address().port}/api`;
  try {
    assert.equal((await fetch(`${base}/discovery`)).status,401);
    assert.equal((await fetch(`${base}/discovery`,{headers:{'x-test-user':'u'}})).status,403);
    account.onboarding_complete=true;
    const post=(body,origin)=>fetch(`${base}/discovery/search`,{method:'POST',headers:{'x-test-user':'u','Content-Type':'application/json',...(origin?{origin}:{} )},body:JSON.stringify(body)});
    assert.equal((await post({plan:'Premium'})).status,400);
    assert.equal((await post({},'https://attacker.example')).status,403);
    assert.equal((await post({})).status,200);assert.equal(searches,1);
  } finally {await new Promise(r=>server.close(r));}
});
