import {buildSearch,searchKey,normalizeProducts,rankDiscovery,discoveryLimit,discoveryLimitations} from './discovery-products.mjs';
import {profileDefaults,recommendationProfile} from './profile.mjs';
import {accountTrialCatalog} from './trial-service.mjs';
import {rank} from './ranking.mjs';
import {getExchangeRate as defaultExchangeRate,checkPrice} from './exchange-rate.mjs';

const TTL=30*60*1000;
const albertaDateTime=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Edmonton',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const failure=(message,status=503)=>Object.assign(new Error(message),{status});
function albertaParts(epoch) {
  return Object.fromEntries(albertaDateTime.formatToParts(new Date(epoch)).filter(part=>part.type!=='literal').map(part=>[part.type,Number(part.value)]));
}
function albertaDate(epoch) {
  const p=albertaParts(epoch);
  return `${p.year}-${String(p.month).padStart(2,'0')}-${String(p.day).padStart(2,'0')}`;
}
function nextAlbertaMidnight(epoch) {
  const p=albertaParts(epoch);
  const target=Date.UTC(p.year,p.month-1,p.day+1);
  let candidate=target-(Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-Math.floor(epoch/1000)*1000);
  for(let i=0;i<3;i++) {
    const local=albertaParts(candidate);
    const observed=Date.UTC(local.year,local.month-1,local.day,local.hour,local.minute,local.second);
    const correction=target-observed;
    if(!correction)break;
    candidate+=correction;
  }
  return candidate;
}
export function createDiscoveryService({pool,fetcher=fetch,apiKey=()=>process.env.SERPER_API_KEY,clock=()=>Date.now(),getExchangeRate=defaultExchangeRate}) {
  const pending=new Map();
  const profileFor=account=>({...structuredClone(profileDefaults),...account.profile});
  const getState=async userId=>(await pool.query('SELECT * FROM upsight_discovery WHERE user_id=$1',[userId])).rows[0];
  async function view(account,state,cached=true) {
    const now=clock(),profile=profileFor(account),key=searchKey(profile);
    const stale=!!state?.fetched_at&&(state.cache_key!==key||clock()-new Date(state.fetched_at).getTime()>=TTL);
    const dailyKey=albertaDate(now);
    const searchesToday=state?.request_day===dailyKey?Number(state.daily_requests)||0:0;
    const dailyResetAt=nextAlbertaMidnight(now);
    const budget=(await pool.query('SELECT requests FROM upsight_discovery_budget WHERE id=true')).rows[0];
    const globalAllowanceUsed=Number(budget?.requests)||0;
    let regenerationStatus='ready',regenerationAt=null;
    if(globalAllowanceUsed>=50)regenerationStatus='global-limit';
    else if(searchesToday>=5){regenerationStatus='daily-limit';regenerationAt=new Date(dailyResetAt).toISOString();}
    else if(state?.cache_key===key&&state.fetched_at&&now-new Date(state.fetched_at).getTime()<TTL) {
      regenerationStatus='cache';regenerationAt=new Date(new Date(state.fetched_at).getTime()+TTL).toISOString();
    } else if(state?.last_request_at&&now-new Date(state.last_request_at).getTime()<30000) {
      regenerationStatus='cooldown';regenerationAt=new Date(new Date(state.last_request_at).getTime()+30000).toISOString();
    }
    const poolItems=state?.cache_key===key?state.cached_items||[]:[];
    const fx=poolItems.length||(state?.products||[]).length?await getExchangeRate():null;
    const selected=rankDiscovery(poolItems,recommendationProfile(profile,account.membership),account.feedback,account.membership,fx);
    const trialItems=rank(await accountTrialCatalog(pool,account,now),{...recommendationProfile(profile,account.membership),productTypes:['secondhand']},account.feedback);
    // Only account-owned, previously displayed snapshots are returned for Saved.
    const savedSet=new Set(account.saved||[]);
    const catalog=(state?.products||[]).filter(x=>savedSet.has(x.id)).map(x=>({
      ...x,budgetVerified:x.currency==='CAD'&&x.price!==null&&x.price<=profile.maxBudget,
      priceCheck:checkPrice(x,profile.maxBudget,fx),
      explanation:'Saved from a previous search. Price, availability and preference matches may have changed.',
    }));
    const combined=[...selected.items,...selected.previews];
    for(const x of combined)if(!catalog.some(y=>y.id===x.id))catalog.push(x);
    return {...selected,trialItems,catalog,limit:discoveryLimit(account.membership),mode:'live-demonstrator',
      limitations:discoveryLimitations,fetchedAt:state?.fetched_at?new Date(state.fetched_at).toISOString():null,
      regenerationAt,regenerationStatus,cached,stale};
  }
  async function read(account) {
    const state=await getState(account.user_id);
    const result=await view(account,state);
    const selected=[...result.items,...result.previews];
    if(state&&selected.some(x=>!(state.products||[]).some(y=>y.id===x.id))) {
      await pool.query(`UPDATE upsight_discovery SET products=(
        SELECT COALESCE(jsonb_agg(value),'[]'::jsonb) FROM (
          SELECT DISTINCT ON(value->>'id') value
          FROM jsonb_array_elements(products || $2::jsonb) value
        ) deduped) WHERE user_id=$1`,[account.user_id,JSON.stringify(selected)]);
    }
    return result;
  }
  async function knownProduct(userId,id) {
    const state=await getState(userId);
    return (state?.products||[]).some(p=>p.id===id);
  }
  async function reserve(userId) {
    const client=await pool.connect();
    try {
      await client.query('BEGIN');
      const account=(await client.query("SELECT status FROM upsight_accounts WHERE user_id=$1 FOR UPDATE",[userId])).rows[0];
      if(account?.status!=='active')throw failure('Account is no longer available.',409);
      await client.query('INSERT INTO upsight_discovery(user_id) VALUES($1) ON CONFLICT DO NOTHING',[userId]);
      const row=(await client.query('SELECT * FROM upsight_discovery WHERE user_id=$1 FOR UPDATE',[userId])).rows[0];
      if(row.last_request_at&&clock()-new Date(row.last_request_at).getTime()<30000)throw failure('Please wait 30 seconds between new live searches. Cached results are still available.',429);
      const day=albertaDate(clock());
      const used=row.request_day===day?row.daily_requests:0;
      if(used>=5)throw failure('Your 5 live searches for today have been used. You can still view cached and saved finds.',429);
      await client.query('INSERT INTO upsight_discovery_budget(id,requests) VALUES(true,0) ON CONFLICT DO NOTHING');
      const budget=await client.query('UPDATE upsight_discovery_budget SET requests=requests+1 WHERE id=true AND requests<50 RETURNING requests');
      if(!budget.rows[0])throw failure('The demonstrator request allowance has been reached. No automatic purchase or top-up will occur.',429);
      await client.query('UPDATE upsight_discovery SET last_request_at=$2,request_day=$3,daily_requests=$4 WHERE user_id=$1',
        [userId,new Date(clock()).toISOString(),day,used+1]);
      await client.query('COMMIT');
    } catch(e) {await client.query('ROLLBACK');throw e;}
    finally {client.release();}
  }
  async function store(account,key,items) {
    const fx=items.length?await getExchangeRate():null;
    const client=await pool.connect();
    try {
      await client.query('BEGIN');
      const current=(await client.query("SELECT * FROM upsight_accounts WHERE user_id=$1 FOR UPDATE",[account.user_id])).rows[0];
      if(current?.status!=='active')throw failure('Account is no longer available.',409);
      const previous=(await client.query('SELECT products FROM upsight_discovery WHERE user_id=$1 FOR UPDATE',[account.user_id])).rows[0];
      const profile=profileFor(current);
      const selected=rankDiscovery(items,recommendationProfile(profile,current.membership),current.feedback,current.membership,fx);
      const saved=new Set(current.saved||[]);
      const products=new Map((previous?.products||[]).filter(p=>saved.has(p.id)).map(p=>[p.id,p]));
      for(const p of [...selected.items,...selected.previews])products.set(p.id,p);
      const stamp=new Date(clock()).toISOString();
      await client.query('UPDATE upsight_discovery SET cache_key=$2,cached_items=$3::jsonb,products=$4::jsonb,fetched_at=$5 WHERE user_id=$1',
        [account.user_id,key,JSON.stringify(items),JSON.stringify([...products.values()]),stamp]);
      await client.query('COMMIT');
      return current;
    } catch(e) {await client.query('ROLLBACK');throw e;}
    finally {client.release();}
  }
  async function perform(account) {
    const profile=profileFor(account),key=searchKey(profile);
    const state=await getState(account.user_id);
    if(state?.cache_key===key&&state.fetched_at&&clock()-new Date(state.fetched_at).getTime()<TTL)return view(account,state);
    const secret=apiKey();
    if(!secret)throw failure('Live search is not configured. Add the server-side Serper key; no demo products have been substituted.');
    await reserve(account.user_id);
    let response,data;
    try {
      response=await fetcher('https://google.serper.dev/shopping',{method:'POST',
        headers:{'X-API-KEY':secret,'Content-Type':'application/json'},body:JSON.stringify(buildSearch(profile)),
        signal:AbortSignal.timeout(20000)});
      if(!response.ok) {
        if(response.status===401||response.status===403)throw failure('Serper rejected the server credentials. Live search needs its key checked.');
        if(response.status===429||response.status===402)throw failure('Serper’s request or credit allowance is unavailable. No credits will be purchased automatically.',429);
        throw failure('Serper is temporarily unavailable. Your previous finds are unchanged.');
      }
      data=await response.json();
    } catch(e) {
      if(e.status)throw e;
      throw failure('Live search timed out or could not reach Serper. Your previous finds are unchanged; please retry later.');
    }
    const products=normalizeProducts(data.shopping,new Date(clock()).toISOString());
    const current=await store(account,key,products);
    return view(current,await getState(account.user_id),false);
  }
  async function search(account) {
    const key=account.user_id;
    if(pending.has(key))return pending.get(key);
    const task=perform(account).finally(()=>pending.delete(key));
    pending.set(key,task);return task;
  }
  return {read,search,knownProduct};
}
