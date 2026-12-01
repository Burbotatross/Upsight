import {catalog,withDemoPostingTimes} from './catalog.mjs';

const dayFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Edmonton',year:'numeric',month:'2-digit',day:'2-digit'});
export const trialDay=now=>dayFormatter.format(new Date(now));

export async function accountTrialCatalog(pool,account,now=Date.now()) {
  const {rows}=await pool.query(`INSERT INTO upsight_trial_drops(user_id,drop_day,drop_at)
    VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET
    drop_at=CASE WHEN upsight_trial_drops.drop_day=EXCLUDED.drop_day THEN upsight_trial_drops.drop_at ELSE EXCLUDED.drop_at END,
    drop_day=EXCLUDED.drop_day RETURNING drop_at,saved_postings`,
    [account.user_id,trialDay(now),new Date(now).toISOString()]);
  const state=rows[0];
  return withDemoPostingTimes(catalog,now,new Date(state.drop_at).getTime()).map(product=>({
    ...product,
    sourcePostedAt:(account.saved||[]).includes(product.id)&&state.saved_postings?.[product.id]
      ? state.saved_postings[product.id]:product.sourcePostedAt,
  }));
}
