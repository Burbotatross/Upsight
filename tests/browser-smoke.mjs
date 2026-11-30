// Opt-in development-only end-to-end checks. Creates isolated Clerk test users and removes them afterwards.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {chromium,expect as playwrightExpect} from '@playwright/test';
import {clerkSetup,setupClerkTestingToken,clerk} from '@clerk/testing/playwright';
import {clerkClient} from '@clerk/express';
import {pool} from '../server/db.mjs';

if(process.env.RUN_AUTH_TESTS!=='1')throw new Error('Set RUN_AUTH_TESTS=1 to run development auth tests.');
const base=`https://${process.env.REPLIT_DEV_DOMAIN}`;
const expect=playwrightExpect.configure({timeout:25000});
const suffix=Date.now();
const email=`upsight-e2e-${suffix}+clerk_test@example.com`;
const otherEmail=`upsight-other-${suffix}+clerk_test@example.com`;
const password=`Up-${randomBytes(18).toString('hex')}!`;
await mkdir('generated-artifacts',{recursive:true});
await clerkSetup();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/repl/tools/bin/chromium',headless:true,args:['--no-sandbox']});
const context=await browser.newContext();
const page=await context.newPage();
let activePage=page;
page.setDefaultTimeout(25000);
const created=[];
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const report=message=>console.log(`PASS: ${message}`);
try {
  await setupClerkTestingToken({page});
  await page.goto(base+'/dashboard');
  await expect(page.getByRole('link',{name:'Create your account',exact:true})).toBeVisible();
  await expect(page.getByText('A curation of new and secondhand fashion curated to your style. Brought to you daily by Upsight.',{exact:true})).toBeVisible();
  await expect(page.getByText('Upsight takes your fashion preferences and browses local classifieds, new releases, and weird places to connect you with your next big score.',{exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'A thoughtful edit starts with what matters to you.'})).toHaveCount(0);
  assert.equal((await page.request.get(base+'/api/me')).status(),401);
  report('public landing and protected dashboard/API');
  await page.goto(base+'/sign-up');
  await expect(page.getByText('CANADIAN FASHION DISCOVERY / CAD',{exact:true})).toHaveCount(0);
  await clerk.loaded({page});
  await page.getByLabel('Email address',{exact:true}).fill(email);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  try {await expect(page.getByRole('heading',{name:'Verify your email'})).toBeVisible({timeout:8000});}
  catch {
    // The prebuilt form may still be finishing asynchronous password validation on the first submit.
    await page.getByRole('button',{name:'Continue',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Verify your email'})).toBeVisible();
  }
  // Clerk development test addresses use the documented fixed test verification code.
  const codeInput=page.locator('input[autocomplete="one-time-code"]').first();
  if(await codeInput.count())await codeInput.fill('424242');
  else {
    const inputs=page.locator('input[data-input-otp]');
    if(await inputs.count())await inputs.first().fill('424242');
    else await page.getByLabel(/verification code/i).first().fill('424242');
  }
  const verify=page.getByRole('button',{name:/verify|continue/i});
  if(await verify.count())await verify.first().click();
  await expect(page).toHaveURL(/\/onboarding$/, {timeout:30000});
  const owner=await page.evaluate(()=>window.Clerk.user.id);created.push(owner);
  report('email/password registration and email-code verification');
  await page.getByLabel('First name',{exact:true}).fill('Test');
  await page.getByLabel('Display name',{exact:true}).fill('Daily Tester');
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();
  await page.reload();
  await expect(page.getByLabel('City',{exact:true})).toBeVisible();
  report('onboarding progress resumed after reload');
  await page.getByLabel('City',{exact:true}).fill('Toronto');
  await page.getByRole('option',{name:'Toronto, Ontario',exact:true}).first().click();
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();
  await page.getByRole('button',{name:'Secondhand',exact:true}).click();
  await page.getByRole('button',{name:'Delivery',exact:true}).click();
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();
  await page.getByRole('button',{name:'Black',exact:true}).click();
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();
  await page.getByLabel(/Maximum spend/).fill('80');
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'Confirm my profile',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Discover your next find.'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Generate Listings',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Browse catalog',exact:true})).toHaveCount(0);
  const trial=page.getByRole('region',{name:'Fictional secondhand daily trial'});
  await expect(trial.locator('article')).toHaveCount(5);
  let account=await (await page.request.get(base+'/api/me')).json();
  assert.equal(account.membership,'Free');assert.equal(account.profile.maxBudget,80);assert.ok(account.onboardingComplete);
  let result=await (await page.request.post(base+'/api/recommendations',{data:{profile:{plan:'Premium',budget:10000}}})).json();
  assert.equal(result.limit,5);assert.ok(result.items.every(p=>p.price<=80&&p.condition==='Secondhand'));
  report('onboarding confirmation, database-backed recommendations and server-owned Free limits');
  await trial.locator('article').first().getByRole('button',{name:'Not my style',exact:true}).click();
  await expect(page.getByRole('button',{name:'Undo last feedback'})).toBeVisible();
  await page.getByRole('button',{name:'Undo last feedback'}).click();
  await expect(trial.locator('article')).toHaveCount(5);
  const savedTrialId=(await (await page.request.get(base+'/api/discovery')).json()).trialItems[0].id;
  await trial.locator('article').first().locator('button.heart').click();
  await expect(trial.locator('article').first().locator('button.heart')).toHaveAttribute('aria-pressed','true');
  const dailySnapshot=await (await page.request.get(base+'/api/discovery')).json();
  await page.route('**/api/discovery',route=>route.fulfill({
    status:200,contentType:'application/json',
    body:JSON.stringify({...dailySnapshot,trialItems:dailySnapshot.trialItems.filter(product=>product.id!==savedTrialId)}),
  }));
  await page.goto(base+'/dashboard');
  await expect(trial.locator('article')).toHaveCount(4);
  await page.getByRole('button',{name:'Saved deals',exact:false}).click();
  await expect(page.locator('.products article')).toHaveCount(1);
  await page.reload();await expect(page.locator('.products article')).toHaveCount(1);
  const savedSnapshot=await (await page.request.get(base+'/api/me')).json();
  assert.equal(savedSnapshot.saved.length,1);
  assert.equal(savedSnapshot.saved[0],savedTrialId);
  report('saved trial finds persist when removed from the daily selection');
  await page.getByRole('button',{name:'My Profile',exact:true}).click();
  for(const [label,value] of [['Display name','Updated Tester'],['Postal code','M5V 2T6']]) {
    const field=label==='Postal code'?page.getByLabel(/Postal code/):page.getByLabel(label,{exact:true});
    await field.click();await field.fill(value);await page.waitForTimeout(500);
    assert.deepEqual(await field.evaluate(el=>({value:el.value,focused:document.activeElement===el})),{value,focused:true});
  }
  for(const [label,value] of [['Local search radius','50'],['Local search radius','25']]) {
    const field=page.getByLabel(label);
    await field.selectOption(value);await page.waitForTimeout(300);
    assert.equal(await field.inputValue(),value,`${label} retains its selected option`);
  }
  for(const [label,values] of [['Clothing sizes',['M','L']],['Footwear sizes · US',['9','10']]]) {
    const group=page.getByRole('group',{name:label});
    for(const value of values)await group.getByRole('button',{name:value,exact:true}).click();
    for(const value of values)await expect(group.getByRole('button',{name:value,exact:true})).toHaveAttribute('aria-pressed','true');
  }
  const audienceGroup=page.getByRole('group',{name:'Audience preferences'});
  await audienceGroup.getByRole('button',{name:'Menswear',exact:true}).click();
  await expect(audienceGroup.getByRole('button',{name:'Menswear',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Save profile changes'}).click();
  await expect(page.getByText('Profile changes saved.')).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'generated-artifacts/profile-mobile.png',fullPage:true});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  await page.setViewportSize({width:1280,height:800});
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page.getByRole('link',{name:'Create your account',exact:true})).toBeVisible();
  assert.equal((await page.request.get(base+'/api/me')).status(),401);
  await page.goto(base+'/sign-in');await page.getByLabel('Email address',{exact:true}).fill(email);
  const continueButton=page.getByRole('button',{name:'Continue',exact:true});
  if(await page.getByLabel('Password',{exact:true}).isVisible())await page.getByLabel('Password',{exact:true}).fill(password);
  await continueButton.click();
  await expect(page.getByRole('heading',{name:'Discover your next find.'})).toBeVisible();
  account=await (await page.request.get(base+'/api/me')).json();
  assert.equal(account.profile.displayName,'Updated Tester');assert.equal(account.profile.postalCode,'M5V 2T6');assert.deepEqual(account.profile.size,['M','L']);assert.deepEqual(account.profile.shoeSize,['9','10']);assert.deepEqual(account.profile.audiences,['mens']);assert.equal(account.profile.radius,25);assert.equal(account.saved.length,1);
  report('profile editing, responsive profile, sign-out/sign-in persistence');
  const userB=await clerkClient.users.createUser({emailAddress:[otherEmail],password});created.push(userB.id);
  const contextB=await browser.newContext();const pageB=await contextB.newPage();
  activePage=pageB;
  await setupClerkTestingToken({page:pageB});await pageB.goto(base+'/sign-in');
  await pageB.getByLabel('Email address',{exact:true}).fill(otherEmail);
  await pageB.getByRole('button',{name:'Continue',exact:true}).click();
  await pageB.getByRole('link',{name:'Forgot password?',exact:true}).click();
  await pageB.getByRole('button',{name:'Reset your password',exact:true}).click();
  await expect(pageB.getByRole('heading',{name:'Reset password',exact:true})).toBeVisible();
  const resetCode=pageB.locator('input[autocomplete="one-time-code"]').first();
  await resetCode.pressSequentially('424242',{delay:150});
  await expect(pageB.getByLabel('New password',{exact:true})).toBeVisible();
  await pageB.getByLabel('New password',{exact:true}).fill(password);
  await pageB.getByLabel('Confirm password',{exact:true}).fill(password);
  await pageB.getByRole('button',{name:'Reset Password',exact:true}).click();
  await expect(pageB).toHaveURL(/\/onboarding$/);
  report('forgotten-password email-code recovery');
  await pageB.goto(base+'/onboarding');
  await expect(pageB.getByLabel('First name',{exact:true})).toBeVisible();
  const other=await (await pageB.request.get(base+'/api/me')).json();
  assert.equal(other.profile.displayName,'');assert.equal(other.saved.length,0);assert.equal(other.onboardingComplete,false);
  const injected=await pageB.request.put(base+'/api/me',{data:{profile:account.profile,step:0,userId:owner}});
  assert.equal(injected.status(),400);
  assert.equal((await (await page.request.get(base+'/api/me')).json()).profile.displayName,'Updated Tester');
  report('two genuine Clerk accounts cannot access or overwrite each other');
  // A fresh browser signs in independently to demonstrate cross-device database persistence.
  const contextC=await browser.newContext();const pageC=await contextC.newPage();
  activePage=pageC;
  await setupClerkTestingToken({page:pageC});await pageC.goto(base+'/sign-in');
  await clerk.signIn({page:pageC,emailAddress:email});await pageC.goto(base+'/dashboard');
  await expect(pageC.getByRole('heading',{name:'Discover your next find.'})).toBeVisible();
  const fresh=await (await pageC.request.get(base+'/api/me')).json();assert.equal(fresh.profile.displayName,'Updated Tester');assert.equal(fresh.saved.length,1);
  await pageC.screenshot({path:'generated-artifacts/dashboard-desktop.png',fullPage:true});
  report('independent browser session restores the same account data');
  await pageC.getByRole('button',{name:'My Profile',exact:true}).click();
  await pageC.getByRole('button',{name:'Delete account',exact:true}).click();
  await pageC.getByRole('dialog').getByRole('textbox').fill('DELETE');
  await pageC.getByRole('dialog').getByRole('button',{name:/delete/i}).click();
  await expect(pageC.getByRole('link',{name:'Create your account',exact:true})).toBeVisible();
  const rows=await pool.query('SELECT user_id FROM upsight_accounts WHERE user_id=$1',[owner]);assert.equal(rows.rowCount,0);
  await assert.rejects(()=>clerkClient.users.getUser(owner));
  report('confirmed account deletion removes PostgreSQL data and Clerk identity');
  assert.deepEqual(errors,[]);
} catch(error) {
  await activePage.screenshot({path:'generated-artifacts/browser-failure.png',fullPage:true}).catch(()=>{});
  console.error('BROWSER FAILURE:',error.message.replaceAll(password,'[generated test password]'));
  console.log('VISIBLE STATE:',(await activePage.locator('body').innerText()).slice(-3500).replaceAll(email,'[test email]').replaceAll(otherEmail,'[test email]'));
  process.exitCode=1;
} finally {
  // Discover a signup that failed after user creation but before the test captured its ID.
  for(const address of [email,otherEmail]) {
    const users=await clerkClient.users.getUserList({emailAddress:[address]}).catch(()=>({data:[]}));
    for(const user of users.data)if(!created.includes(user.id))created.push(user.id);
  }
  for(const id of created) {
    await clerkClient.users.deleteUser(id).catch(()=>{});
    await pool.query('DELETE FROM upsight_accounts WHERE user_id=$1',[id]);
  }
  await browser.close();await pool.end();
}
