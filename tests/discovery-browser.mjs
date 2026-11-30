// One genuine uncached Serper call when explicitly opted in. No credit purchases.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {chromium,expect as playwrightExpect} from '@playwright/test';
import {clerkSetup,setupClerkTestingToken,clerk} from '@clerk/testing/playwright';
import {clerkClient} from '@clerk/express';
import {pool,ensureAccount} from '../server/db.mjs';
import {profileDefaults} from '../server/profile.mjs';
import {normalizeProducts,searchKey} from '../server/discovery-products.mjs';

const cachedOnly=process.env.RUN_CACHED_DISCOVERY_TEST==='1';
if(!cachedOnly&&process.env.RUN_LIVE_DISCOVERY_TEST!=='1')throw Error('Explicitly opt in with RUN_CACHED_DISCOVERY_TEST=1 or RUN_LIVE_DISCOVERY_TEST=1.');
const base=`https://${process.env.REPLIT_DEV_DOMAIN}`;
const expect=playwrightExpect.configure({timeout:25000});
await mkdir('generated-artifacts',{recursive:true});
await clerkSetup();
const browser=await chromium.launch({executablePath:'/repl/tools/bin/chromium',headless:true,args:['--no-sandbox']});
let user,page;
const errors=[];
try {
  const email=`upsight-discovery-${Date.now()}+clerk_test@example.com`;
  user=await clerkClient.users.createUser({emailAddress:[email],password:`Up-${randomBytes(18).toString('hex')}!`});
  await ensureAccount(user.id);
  const profile={...profileDefaults,firstName:'Test',displayName:'Discovery tester',locationId:'FEUZB',city:'Toronto',province:'Ontario',
    latitude:43.7,longitude:-79.4,preferredBrands:['Uniqlo'],categories:['Tops'],maxBudget:100,budget:50};
  await pool.query("UPDATE upsight_accounts SET profile=$2::jsonb,onboarding_complete=true,consent_at=now() WHERE user_id=$1",[user.id,JSON.stringify(profile)]);
  if(cachedOnly) {
    const samples=normalizeProducts(['CAD 19.90','$90','USD 20'].map((price,i)=>({
      title:`UNIQLO browser-test cotton shirt ${i}`,source:'Private browser-test fixture',price,
      link:`https://www.google.com/search?ibp=oshop&q=browser-test-${i}`,
    })));
    await pool.query('INSERT INTO upsight_discovery(user_id,cache_key,cached_items,products,fetched_at) VALUES($1,$2,$3::jsonb,$3::jsonb,now())',
      [user.id,searchKey(profile),JSON.stringify(samples)]);
  }
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  page=await context.newPage();page.setDefaultTimeout(25000);
  page.on('pageerror',error=>errors.push(error.message));
  let searchRequests=0;
  page.on('request',r=>{if(r.url().endsWith('/api/discovery/search'))searchRequests++;});
  await setupClerkTestingToken({page});
  await page.goto(base+'/sign-in');await clerk.signIn({page,emailAddress:email});await page.goto(base+'/dashboard');
  await expect(page.getByRole('heading',{name:'Discover your next find.'})).toBeVisible();
  const trial=page.getByRole('region',{name:'Fictional secondhand daily trial'});
  await expect(trial.locator('article')).toHaveCount(5);
  assert.equal(searchRequests,0,'Opening pages never searches');
  const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/discovery/search'));
  await page.getByRole('button',{name:'Search live products',exact:true}).click();
  const response=await responsePromise;
  assert.equal(response.status(),200);
  const first=await response.json();
  assert.equal(first.cached,cachedOnly);
  assert.ok(first.items.length+first.previews.length>0,'Provider must return demonstrable matches');
  assert.ok(first.items.length+first.previews.length<=5);
  assert.ok(first.items.every(x=>x.currency==='CAD'&&x.budgetVerified&&x.price<=100));
  assert.ok(first.previews.every(x=>x.currency!=='CAD'&&!x.budgetVerified&&x.price<=100));
  assert.ok([...first.items,...first.previews].every(x=>!x.synthetic&&!x.priceCheck));
  const verified=page.getByRole('region',{name:'CAD-budget-verified results',exact:true});
  const previews=page.getByRole('region',{name:'Unverified previews',exact:true});
  if(first.items.length)await expect(verified.locator('article')).toHaveCount(first.items.length);
  if(first.previews.length) {
    await expect(previews.locator('article')).toHaveCount(first.previews.length);
    await expect(previews.locator('.price-check-warning').first()).toContainText('not CAD-budget-verified');
  }
  await expect(page.getByRole('link',{name:'Open Google Shopping'}).first()).toBeVisible();
  if(!cachedOnly)assert.ok((await page.locator('.live-product-image').first().getAttribute('src')).startsWith('https://'));
  await expect(page.getByRole('status').filter({hasText:'fetched'})).toContainText(cachedOnly?'Cached results':'Fresh search');
  const group=first.items.length?verified:previews;
  const liveId=[...first.items,...first.previews][0].id;
  await group.locator('.heart').first().click();
  await expect(group.locator('.heart').first()).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Saved deals',exact:false}).click();
  await expect(page.getByRole('region',{name:'Saved finds'}).locator('article')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('region',{name:'Saved finds'}).locator('article')).toHaveCount(1);
  const countBefore=searchRequests;
  await page.getByRole('button',{name:'Discover',exact:true}).click();
  await group.getByRole('button',{name:'Not my style',exact:true}).first().click();
  await expect(page.getByRole('button',{name:'Undo last feedback'})).toBeVisible();
  await expect.poll(async()=>(await (await page.request.get(base+'/api/me')).json()).feedback[liveId]).toBe('hide');
  await page.reload();
  await expect(page.getByRole('button',{name:'Undo last feedback'})).toBeVisible();
  await page.getByRole('button',{name:'Undo last feedback'}).click();
  await expect(page.getByRole('button',{name:'Undo last feedback'})).toHaveCount(0);
  await expect.poll(async()=>(await (await page.request.get(base+'/api/me')).json()).feedback[liveId]).toBeUndefined();
  assert.equal(searchRequests,countBefore,'Feedback, undo and navigation never search');
  // A second explicit click uses the cache and must not consume another request.
  const cachedPromise=page.waitForResponse(r=>r.url().endsWith('/api/discovery/search'));
  await page.getByRole('button',{name:'Search live products',exact:true}).click();
  assert.equal((await (await cachedPromise).json()).cached,true);
  const state=(await pool.query('SELECT daily_requests FROM upsight_discovery WHERE user_id=$1',[user.id])).rows[0];
  assert.equal(state.daily_requests,cachedOnly?0:1,'At most one genuine provider request');
  const postSearchCount=searchRequests;
  // Simulate a failed search without another provider call; retain prior products.
  await page.route('**/api/discovery/search',route=>route.fulfill({
    status:503,contentType:'application/json',body:JSON.stringify({error:'Provider unavailable. Your previous finds are unchanged.'}),
  }));
  const previousCount=await page.locator('.is-live').count();
  await page.getByRole('button',{name:'Search live products',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('previous finds are unchanged');
  await expect(page.locator('.is-live')).toHaveCount(previousCount);
  await expect(page.getByRole('status').filter({hasText:'fetched'})).toContainText('Stale / previous results');
  await page.unroute('**/api/discovery/search');
  await page.screenshot({path:'generated-artifacts/discovery-desktop.jpg',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No mobile overflow');
  await page.screenshot({path:'generated-artifacts/discovery-mobile.jpg',fullPage:true});
  await page.getByRole('button',{name:'Browse catalog',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Explore fashion finds.'})).toBeVisible();
  await page.getByRole('button',{name:'View fictional demo catalog',exact:true}).click();
  await expect(page.getByRole('region',{name:'Fictional demo catalog'}).locator('article')).toHaveCount(180);
  await page.getByRole('button',{name:'Saved deals',exact:false}).click();
  const saved=page.getByRole('region',{name:'Saved finds'});
  await saved.locator('.heart').first().click();
  await expect(page.getByText('No finds saved yet.')).toBeVisible();
  await page.reload();await expect(page.getByText('No finds saved yet.')).toBeVisible();
  assert.equal(searchRequests,postSearchCount+1,'Browse, save and reload never search');
  const freshContext=await browser.newContext();
  const fresh=await freshContext.newPage();
  await setupClerkTestingToken({page:fresh});await fresh.goto(base+'/sign-in');
  await clerk.signIn({page:fresh,emailAddress:email});await fresh.goto(base+'/saved');
  await expect(fresh.getByText('No finds saved yet.')).toBeVisible();
  await freshContext.close();
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({status:'PASS',mode:cachedOnly?'cached fixtures; zero provider calls':'one genuine Serper request',
    verified:first.items.length,previews:first.previews.length,
    checks:['explicit dashboard click','honest source links','separate previews','save and unsave across reloads','feedback undo across reload',
      'cache consumes no allowance','failure retains previous results','synthetic Browse preserved','mobile layout','fresh signed-in session']}));
} catch(error) {
  if(page)await page.screenshot({path:'generated-artifacts/discovery-browser-failure.jpg',fullPage:true}).catch(()=>{});
  console.error('Discovery browser verification failed:',error.message);
  process.exitCode=1;
} finally {
  if(user){await clerkClient.users.deleteUser(user.id).catch(()=>{});await pool.query('DELETE FROM upsight_accounts WHERE user_id=$1',[user.id]);}
  await browser.close();await pool.end();
}
