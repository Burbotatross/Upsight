import {clothingSizes,shoeSizes,normalizeSizes} from './sizes.mjs';
export const defaults={budget:120,styles:[],categories:[],size:[],shoeSize:[],audiences:[],blockedBrands:[],preferredBrands:[],watch:'',plan:'Free'};
export const trialLimit=membership=>membership==='Premium'?150:5;
const categories=['Jackets','Tops','Bottoms','Footwear','Accessories','Knitwear'];
const styles=['minimal','streetwear','classic','outdoor'];
export function normalizeProfile(p={}){
 if(!p||typeof p!=='object'||Array.isArray(p)) throw Error('Invalid profile');
 const list=(v,allowed)=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&x.length<=80&&(!allowed||allowed.includes(x))))].slice(0,30):[];
 const budget=Number(p.budget??120); if(!Number.isFinite(budget)||budget<0||budget>100000)throw Error('Invalid budget');
 return {budget,generalBudget:Number.isFinite(p.generalBudget)?p.generalBudget:null,colors:list(p.colors),productTypes:list(p.productTypes,['new','secondhand']),watchlist:list(p.watchlist),styles:list(p.styles,styles),categories:list(p.categories,categories),size:normalizeSizes(p.size,clothingSizes),shoeSize:normalizeSizes(p.shoeSize,shoeSizes),audiences:list(p.audiences,['mens','womens']),blockedBrands:list(p.blockedBrands),preferredBrands:list(p.preferredBrands),watch:typeof p.watch==='string'?p.watch.trim().slice(0,100):'',plan:p.plan==='Premium'?'Premium':'Free'};
}
export function rank(products,raw={},feedback={}){
 const p=normalizeProfile(raw);const ranked=[];
 for(const x of products){
  if(x.currency!=='CAD'||!Number.isFinite(x.price)||x.price<0||x.price>p.budget||p.blockedBrands.some(b=>b.toLowerCase()===x.brand.toLowerCase()))continue;
  if(p.productTypes.length&&!p.productTypes.includes(x.condition==='New'?'new':'secondhand'))continue;
  if(p.audiences.length&&x.audience&&x.audience!=='unisex'&&!p.audiences.includes(x.audience))continue;
  const sizes=x.category==='Footwear'?p.shoeSize:x.category==='Accessories'?[]:p.size;
  const matchingSizes=x.sizes?sizes.filter(size=>x.sizes.includes(size)):[];
  if(sizes.length&&x.sizes&&!matchingSizes.length)continue;
  if(['hide','own'].includes(feedback[x.id]))continue;
  const styleMatch=p.styles.includes(x.style),categoryMatch=p.categories.includes(x.category),brandMatch=p.preferredBrands.some(b=>b.toLowerCase()===x.brand.toLowerCase());
  const watchTerms=p.watch.toLowerCase().split(/\s+/).filter(Boolean);
  const watchMatch=watchTerms.length>0&&watchTerms.every(t=>`${x.title} ${x.brand} ${x.category} ${x.style}`.toLowerCase().includes(t));
  const colorMatch=p.colors.some(c=>c.toLowerCase()===x.color.toLowerCase());
  const specificMatch=p.watchlist.some(w=>w.toLowerCase().split(/\s+/).filter(Boolean).every(t=>`${x.title} ${x.brand} ${x.category} ${x.style}`.toLowerCase().includes(t)));
  const scoreParts={style:p.styles.length?(styleMatch?40:0):25,interest:categoryMatch||brandMatch?20:p.categories.length||p.preferredBrands.length?0:10,color:colorMatch?8:0,budget:p.generalBudget!==null&&x.price<=p.generalBudget?4:0,value:0,discovery:10,watch:watchMatch||specificMatch?15:0,feedback:0};
  for(const y of products){if(y.id!==x.id&&y.style===x.style&&y.category===x.category){if(feedback[y.id]==='like')scoreParts.feedback+=4;if(feedback[y.id]==='hide'||feedback[y.id]==='own')scoreParts.feedback-=8;}}
  scoreParts.feedback=Math.max(-24,Math.min(12,scoreParts.feedback));
  if(feedback[x.id]==='like')scoreParts.feedback+=8;
  const score=Object.values(scoreParts).reduce((a,b)=>a+b,0);if(score<35)continue;
  const reasons=[`Within your CAD ${p.budget} budget`];if(styleMatch)reasons.push(`Matches your ${x.style} style`);if(categoryMatch)reasons.push(`Preferred category: ${x.category}`);if(brandMatch)reasons.push('Preferred brand');if(watchMatch)reasons.push('Matches your watch phrase');if(scoreParts.feedback>0)reasons.push('Boosted by positive feedback');
  ranked.push({...x,score,scoreParts,explanation:reasons.join(' · '),sizeStatus:x.category==='Accessories'?'One size / check fit':!sizes.length||!x.sizes?'Size unverified':`Sample lists ${matchingSizes.length===1?'size':'sizes'} ${matchingSizes.join(', ')}`});
 }
 ranked.sort((a,b)=>b.score-a.score||a.price-b.price||a.id.localeCompare(b.id));
 const seen=new Set(),brandCounts={};return ranked.filter(x=>{
  // Premium demo entries may share a title/brand but have distinct sample sizes and prices.
  const key=p.plan==='Premium'?x.id:`${x.title}|${x.brand}|${x.condition}`;
  if(seen.has(key)||(p.plan!=='Premium'&&(brandCounts[x.brand]||0)>=5))return false;
  seen.add(key);brandCounts[x.brand]=(brandCounts[x.brand]||0)+1;return true;
 }).slice(0,trialLimit(p.plan));
}
