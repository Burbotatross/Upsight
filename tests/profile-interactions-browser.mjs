// Opt-in, isolated development account; never sends a provider search.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {chromium,expect as playwrightExpect} from '@playwright/test';
import {clerkSetup,setupClerkTestingToken,clerk} from '@clerk/testing/playwright';
import {clerkClient} from '@clerk/express';
import {pool,ensureAccount} from '../server/db.mjs';
import {profileDefaults} from '../server/profile.mjs';

if(process.env.RUN_PROFILE_TESTS!=='1')throw Error('Opt in with RUN_PROFILE_TESTS=1.');
const base=`https://${process.env.REPLIT_DEV_DOMAIN}`;
const expect=playwrightExpect.configure({timeout:25000});
await mkdir('generated-artifacts',{recursive:true});
await clerkSetup();
const browser=await chromium.launch({executablePath:'/repl/tools/bin/chromium',headless:true,args:['--no-sandbox']});
let user,page;
const errors=[];
try {
  const email=`upsight-profile-${Date.now()}+clerk_test@example.com`;
  user=await clerkClient.users.createUser({emailAddress:[email],password:`Up-${randomBytes(18).toString('hex')}!`});
  await ensureAccount(user.id);
  await pool.query(`UPDATE upsight_accounts SET profile=$2::jsonb,onboarding_complete=true,consent_at=now() WHERE user_id=$1`,
    [user.id,JSON.stringify({...profileDefaults,firstName:'Test',displayName:'Profile tester',locationId:'IAKID',
      city:'Calgary',province:'Alberta',latitude:51.0458333,longitude:-114.0574999,maxBudget:1000,size:'S',shoeSize:'8'})]);
  page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(25000);
  page.on('pageerror',error=>errors.push(error.message));
  let searches=0;
  page.on('request',request=>{if(request.url().endsWith('/api/discovery/search'))searches++;});
  await setupClerkTestingToken({page});
  await page.goto(base+'/sign-in');
  await clerk.signIn({page,emailAddress:email});
  await page.goto(base+'/profile');
  const display=page.getByLabel('Display name',{exact:true});
  await expect(display).toHaveValue('Profile tester');
  await display.fill('');
  await display.pressSequentially('Persistent profile edit',{delay:80});
  await page.waitForTimeout(1800);
  await expect(display).toHaveValue('Persistent profile edit');
  await expect(display).toBeFocused();
  await expect(page.locator('aside .side-bottom > strong')).toHaveText('Free Membership');
  await expect(page.getByText('Your daily discovery, in a considered preview.')).toHaveCount(0);
  for(const [label,value] of [['Local search radius','50']]) {
    const field=page.getByLabel(label);
    await field.focus();
    await page.waitForTimeout(1200);
    await expect(field).toBeFocused();
    await field.selectOption(value);
    await page.waitForTimeout(1200);
    await expect(field).toHaveValue(value);
  }
  const clothing=page.getByRole('group',{name:'Clothing sizes'});
  const footwear=page.getByRole('group',{name:'Footwear sizes · US'});
  const audiences=page.getByRole('group',{name:'Audience preferences'});
  await expect(clothing.getByRole('button',{name:'S',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(footwear.getByRole('button',{name:'8',exact:true})).toHaveAttribute('aria-pressed','true');
  await clothing.getByRole('button',{name:'S',exact:true}).click();
  await footwear.getByRole('button',{name:'8',exact:true}).click();
  for(const [group,values] of [[clothing,['M','L']],[footwear,['9','10']]]) {
    for(const value of values)await group.getByRole('button',{name:value,exact:true}).click();
    await page.waitForTimeout(1200);
    for(const value of values)await expect(group.getByRole('button',{name:value,exact:true})).toHaveAttribute('aria-pressed','true');
  }
  await audiences.getByRole('button',{name:'Menswear',exact:true}).click();
  await audiences.getByRole('button',{name:'Womenswear',exact:true}).click();
  await expect(audiences.getByRole('button',{name:'Menswear',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(audiences.getByRole('button',{name:'Womenswear',exact:true})).toHaveAttribute('aria-pressed','true');
  const classic=page.getByRole('group',{name:'Styles and aesthetics'}).getByRole('button',{name:'classic',exact:true});
  await classic.click();
  await page.waitForTimeout(1500);
  await expect(classic).toHaveAttribute('aria-pressed','true');
  const city=page.getByLabel('City',{exact:true});
  for(const [query,label] of [['Calg','Calgary, Alberta'],['Kamlo','Kamloops, British Columbia']]) {
    await city.fill('');
    await city.pressSequentially(query,{delay:90});
    await expect(city).toBeFocused();
    await page.getByRole('option',{name:label,exact:true}).click();
    await page.waitForTimeout(1200);
    await expect(city).toHaveValue(label.split(',')[0]);
    await expect(page.getByText(`Verified location selected · ${label}`)).toBeVisible();
  }
  // Province changes invalidate verification, but should leave city results searchable.
  await page.getByLabel('Province / territory').selectOption('Alberta');
  await page.getByRole('option',{name:'Kamloops, British Columbia',exact:true}).click();
  await expect(city).toHaveValue('Kamloops');
  // A delayed save response must not roll back newer typing or selections.
  let releaseSave;
  const saveGate=new Promise(resolve=>{releaseSave=resolve;});
  await page.route('**/api/me',async route=>{
    if(route.request().method()!=='PUT')return route.continue();
    await saveGate;
    await route.continue();
  });
  await page.getByRole('button',{name:'Save profile changes',exact:true}).click();
  await expect(page.getByRole('button',{name:'Saving…',exact:true})).toBeVisible();
  await display.fill('Edited while saving');
  const rust=page.getByRole('group',{name:'Colours you gravitate toward'}).getByRole('button',{name:'Rust',exact:true});
  await rust.click();
  releaseSave();
  await expect(page.getByText('Profile changes saved.',{exact:true})).toBeVisible();
  await expect(display).toHaveValue('Edited while saving');
  await expect(rust).toHaveAttribute('aria-pressed','true');
  await page.unroute('**/api/me');
  await page.getByRole('button',{name:'Save profile changes',exact:true}).click();
  await expect(page.getByText('Profile changes saved.',{exact:true})).toBeVisible();
  await page.reload();
  await expect(display).toHaveValue('Edited while saving');
  await expect(city).toHaveValue('Kamloops');
  for(const [group,values] of [[clothing,['M','L']],[footwear,['9','10']]]) {
    for(const value of values)await expect(group.getByRole('button',{name:value,exact:true})).toHaveAttribute('aria-pressed','true');
  }
  const stored=await (await page.request.get(base+'/api/me')).json();
  assert.deepEqual(stored.profile.size,['M','L']);
  assert.deepEqual(stored.profile.shoeSize,['9','10']);
  assert.deepEqual(stored.profile.audiences,['mens','womens']);
  await clothing.locator('..').screenshot({path:'generated-artifacts/multiple-sizes-desktop.jpg'});
  await expect(classic).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Discover',exact:true}).click();
  await expect(page.getByRole('button',{name:/Search live products|Retry live search/i})).toHaveCount(0);
  const heart=page.getByRole('region',{name:'Fictional secondhand daily trial'}).locator('.heart').first();
  await expect(heart).toBeVisible();
  const unsavedColor=await heart.evaluate(el=>getComputedStyle(el).backgroundColor);
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed','true');
  assert.notEqual(await heart.evaluate(el=>getComputedStyle(el).backgroundColor),unsavedColor);
  assert.notEqual(await heart.locator('svg').evaluate(el=>getComputedStyle(el).fill),'none');
  await page.getByRole('button',{name:/Saved deals/}).click();
  const search=page.getByRole('textbox',{name:'Search products',exact:true});
  await search.pressSequentially('cotton',{delay:100});
  await page.waitForTimeout(1800);
  await expect(search).toHaveValue('cotton');
  await expect(search).toBeFocused();
  await search.fill('');
  const category=page.getByRole('combobox',{name:'Category',exact:true});
  await category.selectOption('Tops');
  await page.waitForTimeout(1500);
  await expect(category).toHaveValue('Tops');
  await page.getByRole('button',{name:/Saved deals/}).click();
  await expect(category).toHaveValue('Tops');
  await category.selectOption('All');
  const secondhand=page.getByRole('button',{name:'Secondhand',exact:true});
  await secondhand.click();
  await page.waitForTimeout(1500);
  await expect(secondhand).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.heart').first()).toHaveAttribute('aria-pressed','true');
  await page.screenshot({path:'generated-artifacts/saved-interactions-desktop.jpg'});
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'My Profile',exact:true}).click();
  await city.fill('Calg');
  await page.getByRole('option',{name:'Calgary, Alberta',exact:true}).click();
  await expect(city).toHaveValue('Calgary');
  await page.screenshot({path:'generated-artifacts/profile-interactions-mobile.jpg'});
  await clothing.getByRole('button',{name:'M',exact:true}).click();
  await expect(clothing.getByRole('button',{name:'M',exact:true})).toHaveAttribute('aria-pressed','false');
  await expect(clothing.getByRole('button',{name:'L',exact:true})).toHaveAttribute('aria-pressed','true');
  await clothing.getByRole('button',{name:'M',exact:true}).click();
  await clothing.locator('..').screenshot({path:'generated-artifacts/multiple-sizes-mobile.jpg'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // The same controls also support multiple sizes in resumed onboarding and its review.
  await pool.query('UPDATE upsight_accounts SET onboarding_complete=false,onboarding_step=3 WHERE user_id=$1',[user.id]);
  await page.goto(base+'/onboarding');
  await expect(clothing.getByRole('button',{name:'M',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(clothing.getByRole('button',{name:'L',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(audiences.getByRole('button',{name:'Menswear',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(audiences.getByRole('button',{name:'Womenswear',exact:true})).toHaveAttribute('aria-pressed','true');
  await footwear.getByRole('button',{name:'11',exact:true}).click();
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();
  await expect(page.locator('.review-grid')).toContainText('Clothing sizes: M, L');
  await expect(page.locator('.review-grid')).toContainText('Footwear sizes (US): 9, 10, 11');
  await expect(page.locator('.review-grid')).toContainText('Audience preferences');
  await page.getByRole('button',{name:'Confirm my profile',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Discover your next find.'})).toBeVisible();
  assert.equal(searches,0,'UI interaction must never trigger Serper');
  assert.deepEqual(errors,[]);
  console.log('PASS: profile typing, dropdowns, chips, Calgary/Kamloops autocomplete, save/reload, colored hearts, Saved filters, mobile, zero provider searches.');
} catch(error) {
  if(page)await page.screenshot({path:'generated-artifacts/profile-interactions-failure.jpg'}).catch(()=>{});
  console.error(error);
  process.exitCode=1;
} finally {
  if(user) {
    await clerkClient.users.deleteUser(user.id).catch(()=>{});
    await pool.query('DELETE FROM upsight_accounts WHERE user_id=$1',[user.id]);
  }
  await browser.close();
  await pool.end();
}
