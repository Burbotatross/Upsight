import test from 'node:test';import assert from 'node:assert/strict';import {catalog} from '../server/catalog.mjs';import {rank,defaults,normalizeProfile} from '../server/ranking.mjs';
test('catalog has 180 unique synthetic secondhand fixtures',()=>{assert.equal(catalog.length,180);assert.equal(new Set(catalog.map(x=>x.id)).size,180);assert.ok(catalog.every(x=>x.synthetic&&x.currency==='CAD'&&x.condition==='Secondhand'&&['mens','womens','unisex'].includes(x.audience)));});
test('Free has five, demo Premium unlocks up to 150 matching fixtures with deterministic ordering',()=>{
 assert.equal(rank(catalog,defaults).length,5);
 const premium=rank(catalog,{...defaults,budget:1000,plan:'Premium'});
 assert.equal(premium.length,150);assert.equal(new Set(premium.map(x=>x.id)).size,150);
 assert.ok(premium.every(x=>x.synthetic&&x.condition==='Secondhand'));
 const constrained=rank(catalog,{...defaults,budget:40,blockedBrands:['Northline'],plan:'Premium'});
 assert.ok(constrained.length>5&&constrained.length<150);
 assert.ok(constrained.every(x=>x.price<=40&&x.brand!=='Northline'));
 assert.deepEqual(rank(catalog,defaults),rank(catalog,defaults));
});
test('hard budget, blocked brands and known clothing sizes',()=>{const p={...defaults,budget:80,size:'M',shoeSize:'9',blockedBrands:['Northline'],plan:'Premium'};for(const x of rank(catalog,p)){assert.ok(x.price<=80);assert.notEqual(x.brand,'Northline');if(x.sizes&&x.category!=='Accessories')assert.ok(x.sizes.includes(x.category==='Footwear'?'9':'M'))}});
test('multiple sizes match any selected size in the appropriate category',()=>{
 const make=(id,category,sizes)=>({...catalog[0],id,title:id,category,sizes,price:10});
 const fixtures=[make('clothes-m','Tops',['M']),make('clothes-l','Tops',['L']),make('clothes-xs','Tops',['XS']),
  make('shoes-9','Footwear',['9']),make('shoes-10','Footwear',['10']),make('shoes-6','Footwear',['6']),
  make('unknown','Tops',null),make('accessory','Accessories',['One size'])];
 const prefs={...defaults,size:['M','L'],shoeSize:['9','10'],plan:'Premium'};
 const result=rank(fixtures,prefs);
 assert.deepEqual(new Set(result.map(x=>x.id)),new Set(['clothes-m','clothes-l','shoes-9','shoes-10','unknown','accessory']));
 assert.equal(result.find(x=>x.id==='clothes-l').sizeStatus,'Sample lists size L');
 assert.equal(rank(fixtures,{...prefs,size:[],shoeSize:[]}).length,8);
 assert.deepEqual(normalizeProfile({size:'M',shoeSize:'9'}).size,['M']);
});
test('audience selections filter explicitly tagged samples while retaining unisex finds',()=>{
 const womens=rank(catalog,{...defaults,audiences:['womens'],plan:'Premium'});
 const mens=rank(catalog,{...defaults,audiences:['mens'],plan:'Premium'});
 assert.ok(womens.length>0&&mens.length>0);
 assert.ok(womens.every(x=>x.audience==='womens'||x.audience==='unisex'));
 assert.ok(mens.every(x=>x.audience==='mens'||x.audience==='unisex'));
 assert.ok(rank(catalog,{...defaults,audiences:['mens','womens'],plan:'Premium'}).length>womens.length);
});
test('no filler',()=>assert.equal(rank(catalog,{...defaults,budget:0}).length,0));
test('unknown size explicitly labeled',()=>{const x=catalog.find(x=>!x.sizes&&x.category!=='Accessories'&&x.price<=120);assert.equal(rank([x],defaults)[0].sizeStatus,'Size unverified')});
test('negative feedback removes product and reduces similar score',()=>{const a={...catalog[0],price:10,style:'minimal',category:'Jackets'},b={...catalog[1],price:15,style:'minimal',category:'Jackets'};const p={...defaults,styles:['minimal'],categories:['Jackets']};const before=rank([a,b],p);const after=rank([a,b],p,{[a.id]:'hide'});assert.equal(after.length,1);assert.equal(after[0].id,b.id);assert.ok(after[0].score<before.find(x=>x.id===b.id).score)});
test('invalid budget rejected',()=>assert.throws(()=>normalizeProfile({budget:-1})));
test('unsupported currency excluded',()=>assert.equal(rank([{...catalog[0],currency:'USD'}],defaults).length,0));
