import assert from 'node:assert/strict';
import test from 'node:test';
import {createGroqGenerator} from '../server/stylist-service.mjs';

const products=[{
  id:'find-1',title:'Navy wool coat',category:'Outerwear',color:'Navy',style:'Casual',price:80,
  sourceUrl:'https://example.test/not-sent',
}];
const preferences={styles:['Casual'],colors:['Navy'],categories:['Outerwear'],audiences:['womens'],maxBudget:150};
const generated={outfits:[{title:'Layered look',explanation:'A warm navy layer.',productIds:['find-1','find-2']}]};

test('Groq Stylist sends only curated product and preference fields using a server-side key',async()=>{
  let request;
  const generate=createGroqGenerator({
    apiKey:()=> 'test-secret',
    fetchImpl:async(url,options)=>{
      request={url,options};
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(generated)}}]}),{
        status:200,headers:{'Content-Type':'application/json'},
      });
    },
  });

  assert.deepEqual(await generate(products,preferences),generated);
  assert.equal(request.url,'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(request.options.headers.Authorization,'Bearer test-secret');
  const body=JSON.parse(request.options.body);
  assert.equal(body.model,'openai/gpt-oss-20b');
  assert.deepEqual(JSON.parse(body.messages[1].content),{
    preferences,
    products:[{id:'find-1',title:'Navy wool coat',category:'Outerwear',color:'Navy',style:'Casual',price:80}],
  });
  assert.equal(body.response_format.type,'json_object');
  assert.doesNotMatch(body.messages[1].content,/sourceUrl|example\.test|test-secret/);
});

test('Groq Stylist fails explicitly when its secret is missing',async()=>{
  let requested=false;
  const generate=createGroqGenerator({apiKey:()=>'',fetchImpl:async()=>{requested=true;}});

  await assert.rejects(generate(products,preferences),error=>error.status===503&&/API key/.test(error.message));
  assert.equal(requested,false);
});

test('Groq free-tier limits produce a retryable status without exposing provider details',async()=>{
  const generate=createGroqGenerator({
    apiKey:()=> 'test-secret',
    fetchImpl:async()=>new Response('provider details must stay private',{status:429}),
  });

  await assert.rejects(generate(products,preferences),error=>
    error.status===429&&/free-tier request limit/.test(error.message)&&!error.message.includes('provider details'));
});
