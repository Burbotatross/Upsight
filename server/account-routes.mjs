import {Router} from 'express';
import {z} from 'zod';
import {catalog} from './catalog.mjs';
import {rank,trialLimit} from './ranking.mjs';
import {profileDefaults,profileUpdateSchema,assertComplete,recommendationProfile,accountView} from './profile.mjs';
import {findLocations,nearbyLocations,validateLocation} from './locations.mjs';
import {createDiscoveryService} from './discovery-service.mjs';

const productIds=new Set(catalog.map(x=>x.id));
const feedbackSchema=z.record(z.string().max(80),z.enum(['like','hide','own']));
export const asyncRoute=handler=>(req,res,next)=>Promise.resolve(handler(req,res,next)).catch(next);

// Injected dependencies keep authorization and persistence testable without an auth bypass.
export function createAccountRouter({getAuth,clerkClient,pool,ensureAccount,findAccount,discovery=createDiscoveryService({pool})}) {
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
    res.json({items:rank(catalog,recommendationProfile(profile,req.account.membership),req.account.feedback),
      limit:trialLimit(req.account.membership),mode:'synthetic-demo',
      limitations:['Synthetic products have no verified pickup, shipping, local inventory, distance, or secondhand condition detail. These preferences are saved for future authorized sources; no local availability is claimed.']});
  }));
  router.put('/saved/:id',requireAccount,asyncRoute(async(req,res)=>{
    const {saved}=z.object({saved:z.boolean()}).strict().parse(req.body);
    const client=await pool.connect();
    try {
      await client.query('BEGIN');
      // Share the search-store lock so a new result set cannot prune a snapshot
      // between ownership validation and saving it.
      const current=(await client.query('SELECT * FROM upsight_accounts WHERE user_id=$1 FOR UPDATE',[req.userId])).rows[0];
      if(current?.status!=='active')throw Object.assign(new Error('Account is no longer available.'),{status:409});
      if(!productIds.has(req.params.id)&&!await discovery.knownProduct(req.userId,req.params.id,client))throw Object.assign(new Error('Product not found in your discoveries.'),{status:404});
      if(saved&&!current.saved.includes(req.params.id)&&current.saved.length>=200)throw Object.assign(new Error('Your shortlist is full. Unsave an item before saving another.'),{status:409});
      const {rows}=await client.query(`UPDATE upsight_accounts SET saved=
        CASE WHEN $3 THEN CASE WHEN saved ? $2 THEN saved ELSE saved || to_jsonb($2::text) END
        ELSE saved - $2 END, updated_at=now() WHERE user_id=$1 AND status='active' RETURNING saved`,
        [req.userId,req.params.id,saved]);
      await client.query('COMMIT');
      res.json(rows[0]);
    } catch(error) {await client.query('ROLLBACK');throw error;}
    finally {client.release();}
  }));
  router.put('/feedback',requireAccount,asyncRoute(async(req,res)=>{
    const {feedback}=z.object({feedback:feedbackSchema}).strict().parse(req.body);
    if(Object.keys(feedback).length>500)return res.status(400).json({error:'Too many feedback entries.'});
    for(const id of Object.keys(feedback)) {
      if(!productIds.has(id)&&!Object.hasOwn(req.account.feedback,id)&&!await discovery.knownProduct(req.userId,id))return res.status(400).json({error:'Unknown product in feedback.'});
    }
    const {rows}=await pool.query(`UPDATE upsight_accounts SET feedback_undo=feedback,feedback=$2::jsonb,updated_at=now()
      WHERE user_id=$1 AND status='active' RETURNING feedback`,[req.userId,JSON.stringify(feedback)]);
    if(!rows[0])return res.status(409).json({error:'Account is no longer available.'});
    res.json({...rows[0],canUndoFeedback:true});
  }));
  router.post('/feedback/undo',requireAccount,asyncRoute(async(req,res)=>{
    z.object({}).strict().parse(req.body);
    const {rows}=await pool.query(`UPDATE upsight_accounts SET feedback=feedback_undo,feedback_undo=NULL,updated_at=now()
      WHERE user_id=$1 AND status='active' AND feedback_undo IS NOT NULL RETURNING feedback`,[req.userId]);
    if(!rows[0])return res.status(409).json({error:'No feedback is available to undo.'});
    res.json({...rows[0],canUndoFeedback:false});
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
  router.delete('/me',asyncRoute(async(req,res)=>{
    z.object({confirmation:z.literal('DELETE')}).strict().parse(req.body);
    // Erase local personal data first; retain only a retry marker if the provider is unavailable.
    await pool.query(`UPDATE upsight_accounts SET profile='{}'::jsonb,saved='[]'::jsonb,
      feedback='{}'::jsonb,feedback_undo=NULL,consent_at=NULL,consent_version=NULL,onboarding_complete=false,
      onboarding_step=0,status='deletion_pending',updated_at=now() WHERE user_id=$1`,[req.userId]);
    await pool.query('DELETE FROM upsight_discovery WHERE user_id=$1',[req.userId]);
    try {await clerkClient.users.deleteUser(req.userId);}
    catch(error) {
      if(error.status!==404)return res.status(503).json({error:'Shopping data was removed, but authentication deletion could not finish. Please retry account deletion.'});
    }
    await pool.query('DELETE FROM upsight_accounts WHERE user_id=$1',[req.userId]);
    res.json({deleted:true});
  }));
  return router;
}
