import assert from 'node:assert/strict';
import test from 'node:test';
import {createGroqGenerator,validateOutfits} from '../server/stylist-service.mjs';

const categories=['Tops','Bottoms','Tops','Bottoms','Knitwear','Bottoms'];
const products=Array.from({length:6},(_,index)=>({
  id:`find-${index+1}`,title:`Synthetic demo piece ${index+1}`,category:categories[index],
  color:index%2?'Cream':'Navy',style:'Casual',price:35+index,
  ...(index===0?{sourceUrl:'https://example.test/not-sent'}:{}),
}));
const preferences={styles:['Casual'],colors:['Navy'],categories:['Outerwear'],audiences:['womens'],maxBudget:150};
const generated={outfits:[
  {title:'Layered look',explanation:'A warm navy layer.',productIds:['find-1','find-2']},
  {title:'Soft contrast',explanation:'Cream and navy balance each other.',productIds:['find-3','find-4']},
  {title:'Casual variation',explanation:'A relaxed mix from the daily drop.',productIds:['find-5','find-6']},
]};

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

  const response=await generate(products,preferences);
  assert.deepEqual(response,generated);
  assert.deepEqual(validateOutfits(response,products),generated.outfits);
  assert.equal(generated.outfits.length,3);
  assert.equal(request.url,'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(request.options.headers.Authorization,'Bearer test-secret');
  const body=JSON.parse(request.options.body);
  assert.equal(body.model,'openai/gpt-oss-20b');
  assert.deepEqual(JSON.parse(body.messages[1].content),{
    preferences,
    products:products.map(({id,title,category,color,style,price})=>({id,title,category,color,style,price})),
  });
  assert.equal(body.response_format.type,'json_object');
  assert.match(body.messages[0].content,/at least one product categorized Tops or Knitwear and at least one categorized Bottoms/);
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
