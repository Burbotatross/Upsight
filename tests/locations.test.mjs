import test from 'node:test';
import assert from 'node:assert/strict';
import {findLocations,validateLocation} from '../server/locations.mjs';

const community=(id,name,code='CITY',province='48')=>({
  id,name,category:'O',concise:{code},province:{code:province},latitude:51.0458333,longitude:-114.0574999,
});

test('Canadian autocomplete searches partial names and retains official communities and municipalities',async()=>{
  const original=globalThis.fetch;
  let requested;
  globalThis.fetch=async url=>{
    requested=new URL(url);
    return {ok:true,json:async()=>({items:[
      community('lookup-north','North Calgary'),
      community('lookup-calgary','Calgary'),
      community('lookup-duplicate','Calgary'),
      community('lookup-village','Calgary Village','VILG'),
      community('lookup-municipality','Calgary Municipality','STM'),
      community('lookup-lake','Calgary Lake','LAKE'),
      {...community('lookup-historical','Calgary Historic'),category:'H'},
      {...community('lookup-invalid','Calgary Bad'),latitude:null},
    ]})};
  };
  try {
    const results=await findLocations('Calg');
    assert.equal(requested.searchParams.get('q'),'Calg*');
    assert.equal(requested.searchParams.get('category'),'O');
    assert.equal(requested.searchParams.get('num'),'100');
    assert.ok(requested.searchParams.get('concise').includes('STM'));
    assert.equal(results[0].city,'Calgary');
    assert.deepEqual(new Set(results.map(item=>item.city)),new Set(['Calgary','North Calgary','Calgary Village','Calgary Municipality']));
    assert.ok(results.every(item=>item.province==='Alberta'&&Number.isFinite(item.latitude)));
    const verified=await validateLocation({locationId:'lookup-calgary',city:'Forged city',province:'Ontario',latitude:0,longitude:0});
    assert.equal(verified.city,'Calgary');
    assert.equal(verified.province,'Alberta');
    assert.equal(verified.latitude,51.0458333);
  } finally {globalThis.fetch=original;}
});

test('autocomplete preserves accents, rejects empty query expressions, and reports provider failures',async()=>{
  const original=globalThis.fetch;
  let requested;
  globalThis.fetch=async url=>{
    requested=new URL(url);
    return {ok:true,json:async()=>({items:[community('lookup-quebec','Québec','CITY','24')]})};
  };
  try {
    assert.equal((await findLocations('Québ'))[0].province,'Quebec');
    assert.equal(requested.searchParams.get('q'),'Québ*');
    assert.deepEqual(await findLocations('***'),[]);
    globalThis.fetch=async()=>({ok:false});
    await assert.rejects(findLocations('Kamlo'),/unavailable/);
  } finally {globalThis.fetch=original;}
});
