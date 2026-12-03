import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../server/catalog.mjs';
import {profileDefaults} from '../server/profile.mjs';
import {createStylistService,readyMadeOutfitPool,selectReadyMadeOutfits,validateOutfits} from '../server/stylist-service.mjs';

function memoryPool() {
  let row=null,requests=0;
  const readRow=()=>row?structuredClone(row):null;
  const query=async(sql,params=[])=>{
    if(sql.startsWith('SELECT * FROM upsight_stylist'))return {rows:readRow()?[readRow()]:[]};
    if(sql.startsWith('SELECT requests FROM upsight_stylist_budget'))return {rows:[{requests}]};
    if(sql.startsWith('UPDATE upsight_stylist SET cache_key=')) {
      row={...row,cache_key:params[1],outfits:JSON.parse(params[2]),generated_at:params[3]};
      return {rows:[{generated_at:row.generated_at}]};
    }
    return {rows:[]};
  };
  const connect=async()=>({
    query:async(sql,params=[])=>{
      if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]};
      if(sql.includes('FROM upsight_accounts'))
        return {rows:[{status:'active',membership:'Premium',consent_at:'2026-12-02T00:00:00.000Z'}]};
      if(sql.startsWith('INSERT INTO upsight_stylist(user_id)')) {
        row??={user_id:'premium-demo',request_day:null,daily_requests:0,last_request_at:null,cache_key:null,outfits:[],generated_at:null};
        return {rows:[]};
      }
      if(sql.startsWith('SELECT * FROM upsight_stylist'))return {rows:readRow()?[readRow()]:[]};
      if(sql.startsWith('UPDATE upsight_stylist_budget'))return {rows:requests<50?[{requests:++requests}]:[]};
      if(sql.startsWith('UPDATE upsight_stylist SET request_day=')) {
        row={...row,request_day:params[1],daily_requests:params[2],last_request_at:params[3]};
        return {rows:[]};
      }
      return {rows:[]};
    },
    release(){},
  });
  return {query,connect};
}

const account={
  user_id:'premium-demo',membership:'Premium',onboarding_complete:true,consent_at:'2026-12-02T00:00:00.000Z',
  profile:{...profileDefaults,budget:1000,maxBudget:1000,styles:['classic'],categories:['Tops','Bottoms']},
  feedback:{},
};

test('compiled ready-made outfits cover the training catalog and prefer high-ranked top-bottom pairs',()=>{
  assert.ok(readyMadeOutfitPool.length>catalog.length);
  const covered=new Set(readyMadeOutfitPool.flatMap(outfit=>outfit.productIds));
  assert.ok(catalog.every(product=>covered.has(product.id)));

  const preferredTop=catalog.find(product=>product.category==='Tops');
  const preferredBottom=catalog.find(product=>product.category==='Bottoms');
  const products=catalog.map(product=>({...product,score:[preferredTop.id,preferredBottom.id].includes(product.id)?1000:1}));
  const outfits=selectReadyMadeOutfits(products);
  assert.equal(outfits.length,3);
  assert.equal(new Set(outfits.map(outfit=>{
    const items=outfit.productIds.map(id=>products.find(product=>product.id===id));
    return `${items.find(product=>['Tops','Knitwear'].includes(product.category)).id}|${items.find(product=>product.category==='Bottoms').id}`;
  })).size,3);
  assert.ok(outfits[0].productIds.includes(preferredTop.id));
  assert.ok(outfits[0].productIds.includes(preferredBottom.id));
  assert.deepEqual(validateOutfits({outfits},products),outfits);
});

test('missing or unavailable Groq returns profile-ranked ready-made outfits without an error',async()=>{
  for(const isConfigured of [false,true]) {
    const pool=memoryPool();
    let aiCalls=0;
    const service=createStylistService({
      pool,clock:()=>Date.parse('2026-12-02T19:00:00.000Z'),getCatalog:async()=>catalog,
      isConfigured:()=>isConfigured,generate:async()=>{aiCalls++;throw new Error('provider unavailable');},
    });
    const status=await service.read(account);
    assert.equal(status.canGenerate,true);
    const result=await service.generate(account);
    assert.equal(result.source,'ready-made');
    assert.equal(result.outfits.length,3);
    assert.equal(aiCalls,isConfigured?1:0);
    assert.ok(result.outfits.every(outfit=>{
      const products=outfit.productIds.map(id=>catalog.find(product=>product.id===id));
      return products.some(product=>['Tops','Knitwear'].includes(product.category))
        &&products.some(product=>product.category==='Bottoms');
    }));
    const reopened=await service.read(account);
    assert.equal(reopened.cached,true);
    assert.equal(reopened.source,'ready-made');
    assert.equal(reopened.outfits.length,3);
  }
});
