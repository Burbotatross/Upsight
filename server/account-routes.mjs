import {Router} from 'express';
import {z} from 'zod';
import {catalog} from './catalog.mjs';
import {sellers} from './sellers.mjs';
import {rank,trialLimit} from './ranking.mjs';
import {profileDefaults,profileUpdateSchema,assertComplete,recommendationProfile,accountView} from './profile.mjs';
import {findLocations,nearbyLocations,validateLocation} from './locations.mjs';
import {createDiscoveryService} from './discovery-service.mjs';
import {accountTrialCatalog} from './trial-service.mjs';
import {createStylistService} from './stylist-service.mjs';

const productIds=new Set(catalog.map(x=>x.id));
const sellerIds=new Set(sellers.map(x=>x.id));
const sellerFavoriteKey=id=>`seller:${id}`;
const isSellerFavorite=value=>typeof value==='string'&&value.startsWith('seller:');
const feedbackSchema=z.record(z.string().max(80),z.enum(['like','hide','own']));
export const asyncRoute=handler=>(req,res,next)=>Promise.resolve(handler(req,res,next)).catch(next);

// Injected dependencies keep authorization and persistence testable without an auth bypass.
export function createAccountRouter({getAuth,clerkClient,pool,ensureAccount,findAccount,discovery=createDiscoveryService({pool}),stylist=createStylistService({pool})}) {
  const router=Router();
  router.use((req,res,next)=>{
    const auth=getAuth(req);
    if(!auth?.userId)return res.status(401).json({error:'Please sign in to continue.'});
    req.userId=auth.userId;
    res.set('Cache-Control','no-store');
    next();
  });
  router.use((req,res,next)=>{
    // Cookie-authenticated mutation endpoints only accept same-origin browser requests.
    if(['GET','HEAD','OPTIONS'].includes(req.method))return next();
    if(req.get('sec-fetch-site')==='cross-site')return res.status(403).json({error:'Cross-site request blocked.'});
    const origin=req.get('origin');
    if(origin) {
      const host=(req.get('x-forwarded-host')||req.get('host')||'').split(',')[0].trim();
      try {if(new URL(origin).host!==host)return res.status(403).json({error:'Cross-site request blocked.'});}
      catch {return res.status(403).json({error:'Invalid request origin.'});}
    }
    if(!req.is('application/json'))return res.status(415).json({error:'Send JSON requests.'});
    next();
  });
  const requireAccount=asyncRoute(async(req,res,next)=>{
    req.account=await findAccount(req.userId);
    if(!req.account)return res.status(403).json({error:'Open your profile to initialize your account.'});
    if(req.account.status!=='active')return res.status(409).json({error:'Account deletion is pending. Retry deleting your account.'});
    next();
  });
  async function identity(userId) {
    const user=await clerkClient.users.getUser(userId);
    const email=user.emailAddresses.find(e=>e.id===user.primaryEmailAddressId&&e.verification?.status==='verified');
    if(!email)throw Object.assign(new Error('Verify your email address before continuing.'),{status:403});
    return {email:email.emailAddress,imageUrl:user.imageUrl};
  }
  router.get('/me',asyncRoute(async(req,res)=>{
    const verified=await identity(req.userId);
    const row=await ensureAccount(req.userId);
    if(row.status!=='active')return res.status(409).json({error:'Account deletion is pending. Retry deleting your account.'});
    res.json(accountView(row,verified));
  }));
  router.put('/demo-membership',requireAccount,asyncRoute(async(req,res)=>{
    // An explicitly opted-in simulator, not a paid entitlement or billing integration.
    const {membership}=z.object({
      membership:z.enum(['Free','Premium']),demoConsent:z.literal(true),
    }).strict().parse(req.body);
    const verified=await identity(req.userId);
    const {rows}=await pool.query(`UPDATE upsight_accounts SET membership=$2,updated_at=now()
      WHERE user_id=$1 AND status='active' RETURNING *`,[req.userId,membership]);
    if(!rows[0])return res.status(409).json({error:'Account is no longer available.'});
    res.json(accountView(rows[0],verified));
  }));
  router.put('/me',requireAccount,asyncRoute(async(req,res)=>{
    const input=profileUpdateSchema.parse(req.body);
    let profile;
    try {profile=await validateLocation(input.profile);}
    catch(error){if(error.status)throw error;throw Object.assign(new Error('City verification is unavailable. Please retry; your changes have not been saved.'),{status:503});}
    const completed=req.account.onboarding_complete||input.complete===true;
    if(completed)assertComplete(profile,input.consent===true||!!req.account.consent_at);
    const {rows}=await pool.query(`UPDATE upsight_accounts SET profile=$2::jsonb,onboarding_step=$3,
      onboarding_complete=$4,consent_at=CASE WHEN $5 THEN COALESCE(consent_at,now()) ELSE consent_at END,
      consent_version=CASE WHEN $5 THEN 'shopping-profile-v1' ELSE consent_version END,
      updated_at=now() WHERE user_id=$1 AND status='active' RETURNING *`,
      [req.userId,JSON.stringify(profile),input.step,completed,input.complete===true&&input.consent===true]);
    if(!rows[0])return res.status(409).json({error:'Account is no longer available.'});
    res.json(accountView(rows[0],await identity(req.userId)));
  }));
  router.get('/locations',asyncRoute(async(req,res)=>{
    const query=z.string().trim().min(2).max(100).parse(req.query.q);
    try {res.json({locations:await findLocations(query)});}
    catch {res.status(503).json({error:'City search is unavailable. Please try again shortly.'});}
  }));
  router.post('/locations/nearby',asyncRoute(async(req,res)=>{
    const coords=z.object({latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180)}).strict().parse(req.body);
    try{res.json({locations:await nearbyLocations(coords.latitude,coords.longitude)});}
    catch{res.status(503).json({error:'Location lookup is unavailable. You can search for a city manually.'});}
  }));
  router.post('/recommendations',requireAccount,asyncRoute(async(req,res)=>{
    if(!req.account.onboarding_complete)return res.status(403).json({error:'Confirm your shopping profile first.'});
    const profile={...structuredClone(profileDefaults),...req.account.profile};
    res.json({items:rank(await accountTrialCatalog(pool,req.account),recommendationProfile(profile,req.account.membership),req.account.feedback),
      limit:trialLimit(req.account.membership),mode:'synthetic-demo',
      limitations:['Synthetic products have no verified pickup, shipping, local inventory, distance, or secondhand condition detail. These preferences are saved for future authorized sources; no local availability is claimed.']});
  }));
  router.get('/trial-catalog',requireAccount,asyncRoute(async(req,res)=>{
    res.json(await accountTrialCatalog(pool,req.account));
  }));
  router.put('/saved/:id',requireAccount,asyncRoute(async(req,res)=>{
    if(!productIds.has(req.params.id)&&!await discovery.knownProduct(req.userId,req.params.id))return res.status(404).json({error:'Product not found in your discoveries.'});
    const {saved}=z.object({saved:z.boolean()}).strict().parse(req.body);
    const itemCount=(req.account.saved||[]).filter(value=>!isSellerFavorite(value)).length;
    if(saved&&!req.account.saved.includes(req.params.id)&&itemCount>=200)return res.status(409).json({error:'Your shortlist is full. Unsave an item before saving another.'});
    if(saved&&productIds.has(req.params.id)) {
      const product=(await accountTrialCatalog(pool,req.account)).find(item=>item.id===req.params.id);
      await pool.query(`UPDATE upsight_trial_drops SET saved_postings=saved_postings || jsonb_build_object($2::text,$3::text)
        WHERE user_id=$1`,[req.userId,product.id,product.sourcePostedAt]);
    }
    const {rows}=await pool.query(`UPDATE upsight_accounts SET saved=
      CASE WHEN $3 THEN CASE WHEN saved ? $2 THEN saved ELSE saved || to_jsonb($2::text) END
      ELSE saved - $2 END, updated_at=now() WHERE user_id=$1 AND status='active' RETURNING saved`,
      [req.userId,req.params.id,saved]);
    if(!rows[0])return res.status(409).json({error:'Account is no longer available.'});
    res.json(rows[0]);
  }));
  router.put('/seller-favorites/:id',requireAccount,asyncRoute(async(req,res)=>{
    if(!sellerIds.has(req.params.id))return res.status(404).json({error:'Seller not found.'});
    const {favorite}=z.object({favorite:z.boolean()}).strict().parse(req.body);
    const key=sellerFavoriteKey(req.params.id);
    const favorites=(req.account.saved||[]).filter(isSellerFavorite);
    if(favorite&&!favorites.includes(key)&&favorites.length>=sellers.length)return res.status(409).json({error:'All demo sellers are already in your Favourites.'});
    const {rows}=await pool.query(`UPDATE upsight_accounts SET saved=
      CASE WHEN $3 THEN CASE WHEN saved ? $2 THEN saved ELSE saved || to_jsonb($2::text) END
      ELSE saved - $2 END, updated_at=now() WHERE user_id=$1 AND status='active' RETURNING saved`,
      [req.userId,key,favorite]);
    if(!rows[0])return res.status(409).json({error:'Account is no longer available.'});
    res.json(rows[0]);
  }));
  router.put('/feedback',requireAccount,asyncRoute(async(req,res)=>{
    const {feedback}=z.object({feedback:feedbackSchema}).strict().parse(req.body);
    if(Object.keys(feedback).length>500)return res.status(400).json({error:'Too many feedback entries.'});
    for(const id of Object.keys(feedback)) {
      if(!productIds.has(id)&&!Object.hasOwn(req.account.feedback,id)&&!await discovery.knownProduct(req.userId,id))return res.status(400).json({error:'Unknown product in feedback.'});
    }
    const {rows}=await pool.query(`UPDATE upsight_accounts SET feedback=$2::jsonb,updated_at=now()
      WHERE user_id=$1 AND status='active' RETURNING feedback`,[req.userId,JSON.stringify(feedback)]);
    if(!rows[0])return res.status(409).json({error:'Account is no longer available.'});
    res.json(rows[0]);
  }));
  const requireDiscovery=(req,res,next)=>{
    if(!req.account.onboarding_complete)return res.status(403).json({error:'Confirm your shopping profile first.'});
    next();
  };
  router.get('/discovery',requireAccount,requireDiscovery,asyncRoute(async(req,res)=>{
    res.json(await discovery.read(req.account));
  }));
  router.post('/discovery/search',requireAccount,requireDiscovery,asyncRoute(async(req,res)=>{
    z.object({}).strict().parse(req.body);
    res.json(await discovery.search(req.account));
  }));
  router.get('/stylist',requireAccount,requireDiscovery,asyncRoute(async(req,res)=>{
    res.json(await stylist.read(req.account));
  }));
  router.post('/stylist/generate',requireAccount,requireDiscovery,asyncRoute(async(req,res)=>{
    z.object({}).strict().parse(req.body);
    res.json(await stylist.generate(req.account));
  }));
  router.delete('/me',asyncRoute(async(req,res)=>{
    z.object({confirmation:z.literal('DELETE')}).strict().parse(req.body);
    // Erase local personal data first; retain only a retry marker if the provider is unavailable.
    await pool.query(`UPDATE upsight_accounts SET profile='{}'::jsonb,saved='[]'::jsonb,
      feedback='{}'::jsonb,consent_at=NULL,consent_version=NULL,onboarding_complete=false,
      onboarding_step=0,status='deletion_pending',updated_at=now() WHERE user_id=$1`,[req.userId]);
    await pool.query('DELETE FROM upsight_discovery WHERE user_id=$1',[req.userId]);
    await pool.query('DELETE FROM upsight_trial_drops WHERE user_id=$1',[req.userId]);
    await pool.query('DELETE FROM upsight_stylist WHERE user_id=$1',[req.userId]);
    try {await clerkClient.users.deleteUser(req.userId);}
    catch(error) {
      if(error.status!==404)return res.status(503).json({error:'Shopping data was removed, but authentication deletion could not finish. Please retry account deletion.'});
    }
    await pool.query('DELETE FROM upsight_accounts WHERE user_id=$1',[req.userId]);
    res.json({deleted:true});
  }));
  return router;
}
