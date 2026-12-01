import assert from 'node:assert/strict';
import test from 'node:test';
import {createGeminiGenerator} from '../server/stylist-service.mjs';

const products=[{
  id:'find-1',title:'Navy wool coat',category:'Outerwear',color:'Navy',style:'Casual',price:80,
  sourceUrl:'https://example.test/not-sent',
}];
const preferences={styles:['Casual'],colors:['Navy'],categories:['Outerwear'],audiences:['womens'],maxBudget:150};
const generated={outfits:[{title:'Layered look',explanation:'A warm navy layer.',productIds:['find-1','find-2']}]};

test('Gemini Stylist sends only curated product and preference fields using a server-side key',async()=>{
  let request;
  const generate=createGeminiGenerator({
    apiKey:()=> 'test-secret',
    fetchImpl:async(url,options)=>{
      request={url,options};
      return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(generated)}]}}]}),{
        status:200,headers:{'Content-Type':'application/json'},
      });
    },
  });

  assert.deepEqual(await generate(products,preferences),generated);
  assert.match(request.url,/models\/gemini-3\.8-flash:generateContent$/);
  assert.equal(request.options.headers['x-goog-api-key'],'test-secret');
  const body=JSON.parse(request.options.body);
  assert.equal(body.generationConfig.responseMimeType,'application/json');
  assert.deepEqual(JSON.parse(body.contents[0].parts[0].text),{
    preferences,
    products:[{id:'find-1',title:'Navy wool coat',category:'Outerwear',color:'Navy',style:'Casual',price:80}],
  });
  assert.doesNotMatch(body.contents[0].parts[0].text,/sourceUrl|example\.test/);
});

test('Gemini Stylist fails explicitly when its secret is missing',async()=>{
  let requested=false;
  const generate=createGeminiGenerator({apiKey:()=>'',fetchImpl:async()=>{requested=true;}});

  await assert.rejects(generate(products,preferences),error=>error.status===503&&/API key/.test(error.message));
  assert.equal(requested,false);
});

test('Gemini free-tier limits produce a retryable status without exposing provider details',async()=>{
  const generate=createGeminiGenerator({
    apiKey:()=> 'test-secret',
    fetchImpl:async()=>new Response('provider details must stay private',{status:429}),
  });

  await assert.rejects(generate(products,preferences),error=>
    error.status===429&&/free-tier request limit/.test(error.message)&&!error.message.includes('provider details'));
});
