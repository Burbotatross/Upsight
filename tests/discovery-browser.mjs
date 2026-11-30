// Opt-in real provider/browser smoke test: one uncached Serper search, never purchases credits.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {chromium,expect} from '@playwright/test';
import {clerkSetup,setupClerkTestingToken,clerk} from '@clerk/testing/playwright';
import {clerkClient} from '@clerk/express';
import {pool,ensureAccount} from '../server/db.mjs';
import {profileDefaults} from '../server/profile.mjs';
import {normalizeProducts,searchKey} from '../server/discovery-products.mjs';
const cachedOnly=process.env.RUN_CACHED_DISCOVERY_TEST==='1';
if(!cachedOnly&&process.env.RUN_LIVE_DISCOVERY_TEST!=='1')throw Error('Opt in with RUN_CACHED_DISCOVERY_TEST=1 (no provider calls) or RUN_LIVE_DISCOVERY_TEST=1.');
const base=`https://${process.env.REPLIT_DEV_DOMAIN}`,created=[];
await mkdir('generated-artifacts',{recursive:true});
await clerkSetup();
const browser=await chromium.launch({executablePath:'/repl/tools/bin/chromium',headless:true,args:['--no-sandbox']});
let page;
const errors=[];
try {
  const email=`upsight-discovery-${Date.now()}+clerk_test@example.com`;
  const user=await clerkClient.users.createUser({emailAddress:[email],password:`Up-${randomBytes(18).toString('hex')}!`});
  created.push(user.id);
  await ensureAccount(user.id);
  const profile={...profileDefaults,firstName:'Test',displayName:'Discovery tester',locationId:'FEUZB',city:'Toronto',province:'Ontario',
    latitude:43.7,longitude:-79.4,preferredBrands:['Uniqlo'],categories:['Tops'],maxBudget:100,budget:50,productTypes:['new']};
  await pool.query("UPDATE upsight_accounts SET profile=$2::jsonb,onboarding_complete=true,consent_at=now() WHERE user_id=$1",[user.id,JSON.stringify(profile)]);
  if(cachedOnly) {
    const samples=normalizeProducts(['$19.90','$90','USD 20','CAD 21','CAD 22'].map((price,i)=>({
      title:`UNIQLO browser-test cotton shirt ${i}`,source:'Private browser-test fixture',price,
      link:`https://www.google.com/search?ibp=oshop&q=browser-test-${i}`,
    })));
    await pool.query('INSERT INTO upsight_discovery(user_id,cache_key,cached_items,products,fetched_at) VALUES($1,$2,$3::jsonb,$3::jsonb,now())',
      [user.id,searchKey(profile),JSON.stringify(samples)]);
  }
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  page=await context.newPage();page.setDefaultTimeout(25000);
  page.on('pageerror',e=>errors.push(e.message));
  let searchRequests=0;
  page.on('request',r=>{if(r.url().endsWith('/api/discovery/search'))searchRequests++;});
  await setupClerkTestingToken({page});
  await page.goto(base+'/sign-in');await clerk.signIn({page,emailAddress:email});await page.goto(base+'/dashboard');
  await expect(page.getByRole('heading',{name:'Discover your next find.'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Browse catalog',exact:true})).toHaveCount(0);
  await page.goto(base+'/browse');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('button',{name:'Browse catalog',exact:true})).toHaveCount(0);
  const trial=page.getByRole('region',{name:'Fictional secondhand daily trial'});
  const live=page.getByRole('region',{name:'Live online-market results'});
  await expect(page.getByText("A curation of new finds in unique places. Cultured to your taste.")).toBeVisible();
  await expect(page.getByRole('heading',{name:"Today's Curated Finds"})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Online market results'})).toBeVisible();
  await expect(page.getByText('Online listings that match your profile.')).toBeVisible();
  if(cachedOnly) {
    await expect(page.getByText('5 results · up to 5',{exact:true})).toBeVisible();
    await expect(page.locator('.online-regeneration')).toContainText('Fresh results in');
    await expect(page.locator('.online-regeneration time')).toBeVisible();
  }
  await expect(page.getByText('Time Until Next Drop')).toBeVisible();
  assert.match(await page.locator('.live-status .drop-timer time').getAttribute('datetime'),/^\d{2}:\d{2}:\d{2}$/);
  const demoNotice=page.locator('.notice');
  await expect(demoNotice.locator('strong')).toHaveText('About this demo');
  await expect(demoNotice.locator('li')).toHaveCount(3);
  await expect(demoNotice).toContainText('Online listings are pulled using Serper. Google Shopping links included.');
  await expect(demoNotice).toContainText('Currently classifieds websites like Kijiji and Facebook Marketplace are inaccessible to automation. A final version of this site would require permission or ability to use this data.');
  await expect(demoNotice).not.toContainText('Ambiguous dollar prices');
  await expect(demoNotice).not.toContainText('Canada is the search market');
  const timerBox=await page.locator('.live-status').boundingBox();
  const mainBox=await page.locator('main').boundingBox();
  assert.ok(timerBox.x+timerBox.width<=mainBox.x+mainBox.width+1,'Drop timer box stays within the right edge of the page');
  assert.ok(timerBox.width<mainBox.width/2,'Drop timer box is confined to the right portion of the page');
  await expect(page.getByText('Include items with unknown condition')).toHaveCount(0);
  await expect(page.locator('.unknown-toggle')).toHaveCount(0);
  await expect(page.getByText('YOUR DAILY SECONDHAND EDIT')).toHaveCount(0);
  await expect(page.getByText('SEPARATE LIVE MARKET COMPARISON')).toHaveCount(0);
  await expect(trial.locator('article')).toHaveCount(5);
  assert.ok((await trial.locator('.condition').allTextContents()).every(x=>x==='Secondhand'));
  assert.ok((await trial.locator('.product-content > small').allTextContents()).every(x=>x.endsWith('· Casual')));
  await expect(trial.getByText(/Within your CAD .* budget/)).toHaveCount(0);
  if(cachedOnly) {
    await expect(live.locator('article')).toHaveCount(5);
    await expect(live.locator('.price-check-warning')).toHaveCount(1);
    await expect(live.locator('.price-check-warning')).toContainText('Unverified price');
    await expect(live.locator('.product-content > small')).toHaveCount(5);
    assert.ok((await live.locator('.product-content > small').allTextContents()).every(x=>x.endsWith('· Casual')));
    await expect(live.getByText(/CAD interpretation|Within CAD/)).toHaveCount(0);
    await expect(live.locator('.verification')).toHaveCount(0);
    assert.ok(await live.locator('.match').evaluateAll(nodes=>nodes.every(node=>getComputedStyle(node).backgroundColor==='rgba(0, 0, 0, 0)')));
    assert.ok((await trial.boundingBox()).y<(await live.boundingBox()).y);
  }
  assert.equal(searchRequests,0,'Initial load must not search');
  await expect(page.getByRole('button',{name:/Search live products|Retry live search/i})).toHaveCount(0);
  const generate=page.getByRole('button',{name:'Generate Listings',exact:true});
  await expect(generate).toHaveCount(1);
  const subtitleBox=await page.getByText('Online listings that match your profile.',{exact:true}).boundingBox();
  const generateBox=await generate.boundingBox();
  assert.ok(generateBox.y>=subtitleBox.y+subtitleBox.height,'Generate button sits below the online listings subtitle');
  const generated=page.waitForResponse(r=>r.url().endsWith('/api/discovery/search')&&r.request().method()==='POST');
  // Even two immediate clicks should start just one request.
  await generate.evaluate(button=>{button.click();button.click();});
  const response=await generated;
  assert.equal(response.status(),200);
  assert.equal(searchRequests,1,'Only clicking Generate Listings starts a search');
  const first=await response.json();
  assert.equal(first.cached,cachedOnly);assert.equal(first.mode,'live-demonstrator');
  assert.equal(first.trialItems.length,5);
  assert.ok(first.items.length+first.previews.length>0,'Real provider must return demonstrable matches');
  assert.ok(first.items.length+first.previews.length<=5);
  assert.ok(first.previews.every(x=>x.currency===null&&!x.budgetVerified));
  await expect(page.locator('.products article').first()).toBeVisible();
  await expect(page.getByRole('link',{name:'Open Google Shopping'}).first()).toBeVisible();
  if(!cachedOnly)assert.ok((await page.locator('.live-product-image').first().getAttribute('src')).startsWith('https://'));
  const firstId=[...first.items,...first.previews][0].id;
  await live.locator('.heart').first().click();
  await expect(live.locator('.heart').first()).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Saved deals',exact:false}).click();
  await expect(page.locator('.products article')).toHaveCount(1);
  await page.reload();await expect(page.locator('.products article')).toHaveCount(1);
  assert.equal(searchRequests,1,'Save/navigation/reload must not search');
  await page.getByRole('button',{name:'Discover',exact:true}).click();
  await expect(page.locator('.products article').first()).toBeVisible();
  await page.getByRole('button',{name:'Not my style',exact:true}).first().click();
  await expect(page.getByRole('button',{name:'Undo last feedback'})).toBeVisible();
  await page.getByRole('button',{name:'Undo last feedback'}).click();
  await expect(page.getByRole('button',{name:'Undo last feedback'})).toHaveCount(0);
  assert.equal(searchRequests,1,'Feedback and undo must not search');
  const cachedResult=page.waitForResponse(r=>r.url().endsWith('/api/discovery/search'));
  await generate.click();
  assert.equal((await (await cachedResult).json()).cached,true);
  assert.equal(searchRequests,2);
  await trial.locator('.heart').first().click();
  await expect(trial.locator('.heart').first()).toHaveAttribute('aria-pressed','true');
  if(cachedOnly) {
    const state=(await pool.query('SELECT daily_requests FROM upsight_discovery WHERE user_id=$1',[user.id])).rows[0];
    assert.equal(state.daily_requests,0,'Cached tests must not call Serper');
    await expect(page.getByRole('button',{name:/Search live products|Retry live search/i})).toHaveCount(0);
  }
  const saved=await (await page.request.get(base+'/api/me')).json();
  const trialId=first.trialItems[0].id;
  assert.ok(saved.saved.includes(firstId));assert.ok(saved.saved.includes(trialId));
  await page.screenshot({path:'generated-artifacts/discovery-desktop.jpg',fullPage:true});
  await page.locator('.preview-section').screenshot({path:'generated-artifacts/generate-listings-desktop.jpg'});
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Mobile must not overflow');
  const mobileTimerBox=await page.locator('.live-status').boundingBox();
  const mobileMainBox=await page.locator('main').boundingBox();
  assert.ok(mobileTimerBox.x+mobileTimerBox.width<=mobileMainBox.x+mobileMainBox.width+1,'Mobile timer stays inside the page');
  assert.ok(mobileTimerBox.width<mobileMainBox.width/2,`Mobile timer box stays narrower than half the page (${JSON.stringify({mobileTimerBox,mobileMainBox})})`);
  assert.ok(Math.abs((mobileMainBox.x+mobileMainBox.width)-(mobileTimerBox.x+mobileTimerBox.width)-16)<=2,'Mobile timer box aligns with the main content right padding');
  await page.screenshot({path:'generated-artifacts/discovery-mobile.jpg',fullPage:true});
  await page.locator('.preview-section').screenshot({path:'generated-artifacts/generate-listings-mobile.jpg'});
  if(cachedOnly) {
    await page.route('**/api/discovery/search',route=>route.fulfill({
      status:503,contentType:'application/json',body:JSON.stringify({error:'Test generation unavailable'}),
    }));
    await generate.click();
    await expect(page.getByRole('alert')).toContainText('Test generation unavailable');
    await expect(generate).toBeEnabled();
    await expect(live.locator('article')).toHaveCount(5);
    await expect(trial.locator('article')).toHaveCount(5);
    await page.unroute('**/api/discovery/search');
  }
  const freshContext=await browser.newContext();const fresh=await freshContext.newPage();
  await setupClerkTestingToken({page:fresh});await fresh.goto(base+'/sign-in');
  await clerk.signIn({page:fresh,emailAddress:email});await fresh.goto(base+'/saved');
  await expect(fresh.locator('.products article')).toHaveCount(2);
  const dailySnapshot=await (await page.request.get(base+'/api/discovery')).json();
  assert.ok(Array.isArray(dailySnapshot.trialItems));
  await page.route('**/api/discovery',route=>route.fulfill({
    status:200,contentType:'application/json',
    body:JSON.stringify({...dailySnapshot,trialItems:dailySnapshot.trialItems.filter(product=>product.id!==trialId)}),
  }));
  await page.goto(base+'/dashboard');
  await expect(page.getByRole('region',{name:'Fictional secondhand daily trial'}).locator('article')).toHaveCount(4);
  await page.getByRole('button',{name:'Saved deals',exact:false}).click();
  await expect(page.locator('.products article')).toHaveCount(2);
  await expect(page.getByRole('button',{name:/refresh demo cat/i})).toHaveCount(0);
  await page.getByRole('button',{name:'Saved deals',exact:false}).click();
  await expect(page.locator('.heart').first()).toHaveAttribute('aria-pressed','true');
  await page.locator('.heart').first().click();
  await expect(page.locator('.products article')).toHaveCount(1);
  await page.unroute('**/api/discovery');
  const membershipSearchCount=searchRequests;
  // Widen only this private test profile to verify the full 150-entry ceiling.
  await pool.query('UPDATE upsight_accounts SET profile=$2::jsonb WHERE user_id=$1',
    [user.id,JSON.stringify({...profile,maxBudget:1000,categories:[],preferredBrands:[],styles:[],size:'',shoeSize:''})]);
  await page.setViewportSize({width:1280,height:900});
  await page.goto(base+'/dashboard');
  await expect(trial.locator('article')).toHaveCount(5);
  await page.locator('aside').getByRole('button',{name:'Upgrade to Premium',exact:true}).click();
  const membershipDialog=page.getByRole('dialog');
  await expect(membershipDialog).toContainText('CAD $9.99 per month');
  await expect(membershipDialog).toContainText('150 secondhand finds each day');
  await expect(membershipDialog).toContainText('No payment will be taken');
  await page.screenshot({path:'generated-artifacts/premium-upgrade-desktop.jpg'});
  await page.setViewportSize({width:390,height:844});
  await expect(membershipDialog.getByText('CAD $9.99 per month',{exact:true})).toBeVisible();
  await expect(membershipDialog.getByText('150 secondhand finds each day',{exact:true})).toBeVisible();
  await page.screenshot({path:'generated-artifacts/premium-upgrade-mobile.jpg'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await membershipDialog.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal((await (await page.request.get(base+'/api/me')).json()).membership,'Free');
  await page.locator('aside').getByRole('button',{name:'Upgrade to Premium',exact:true}).click();
  await membershipDialog.getByRole('button',{name:'Confirm Premium demo',exact:true}).click();
  await expect(trial.locator('article')).toHaveCount(150);
  await page.reload();await expect(trial.locator('article')).toHaveCount(150);
  assert.equal((await (await page.request.get(base+'/api/me')).json()).membership,'Premium');
  await trial.locator('.heart').nth(149).click();
  await expect(trial.locator('.heart').nth(149)).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'My Profile',exact:true}).click();
  const profileMembership=page.getByRole('region',{name:'Membership',exact:true});
  await expect(profileMembership).toContainText('Premium demo is active');
  await page.getByLabel('Display name',{exact:true}).fill('Unsaved membership test edit');
  await profileMembership.getByRole('button',{name:'Switch back to Free demo',exact:true}).click();
  await membershipDialog.getByRole('button',{name:'Confirm Free demo',exact:true}).click();
  await expect(profileMembership.getByRole('button',{name:'Upgrade to Premium',exact:true})).toBeVisible();
  await expect(page.getByLabel('Display name',{exact:true})).toHaveValue('Unsaved membership test edit');
  await profileMembership.getByRole('button',{name:'Upgrade to Premium',exact:true}).click();
  await expect(membershipDialog).toContainText('No payment will be taken');
  await page.keyboard.press('Escape');
  await expect(membershipDialog).toHaveCount(0);
  await page.getByRole('button',{name:'Discover',exact:true}).click();
  await expect(trial.locator('article')).toHaveCount(5);
  await page.getByRole('button',{name:'Saved deals',exact:false}).click();
  await expect(page.locator('.products article')).toHaveCount(2);
  await expect(page.getByRole('button',{name:/refresh demo cat/i})).toHaveCount(0);
  assert.equal(searchRequests,membershipSearchCount,'Plan changes must not trigger Serper searches');
  await page.reload();await expect(page.locator('.products article')).toHaveCount(2);
  assert.equal((await (await page.request.get(base+'/api/me')).json()).membership,'Free');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({status:'PASS',mode:cachedOnly?'private cached fixtures; zero Serper calls':'real provider',trialItems:first.trialItems.length,liveResults:first.items.length+first.previews.length,checks:['daily secondhand section first','CAD and USD comparison labels','explicit click only','saved reload/fresh session','trial/live saving','feedback and undo','cached repeat search','unsave','mobile layout','demo upgrade confirmation and cancel','150 Premium entries and reload persistence','profile downgrade and unsaved-edit preservation','saved finds survive downgrade','no refresh demo button']}));
} catch(e) {
  if(page)await page.screenshot({path:'generated-artifacts/discovery-browser-failure.jpg',fullPage:true}).catch(()=>{});
  console.error('Live discovery browser check failed:',e.message);process.exitCode=1;
} finally {
  for(const id of created){await clerkClient.users.deleteUser(id).catch(()=>{});await pool.query('DELETE FROM upsight_accounts WHERE user_id=$1',[id]);}
  await browser.close();await pool.end();
}
