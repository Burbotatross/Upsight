import {createHash} from 'node:crypto';
import {normalizeProfile} from './ranking.mjs';
import {checkPrice} from './exchange-rate.mjs';
import {clothingSizes,shoeSizes,normalizeSizes} from './sizes.mjs';

const clean=(s,n=200)=>typeof s==='string'?s.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n):'';
const hash=s=>createHash('sha256').update(s).digest('hex');
const words=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const contains=(text,term)=>!!words(term)&&` ${words(text)} `.includes(` ${words(term)} `);
const categoryWords={Jackets:['jacket','coat','parka','blazer'],Tops:['shirt','tee','top','blouse','t-shirt'],Bottoms:['pants','jeans','trousers','shorts','skirt','leggings'],Footwear:['shoes','sneakers','boots','sandals','running shoe'],Accessories:['bag','belt','hat','scarf','sunglasses'],Knitwear:['sweater','cardigan','knit','pullover']};
export const discoveryLimit=()=>5;
export const discoveryLimitations=[
  'Online listings are pulled using Serper. Google Shopping links included.',
  'The daily selection contains fictional secondhand trial items. Online-market products appear separately and do not use those slots.',
  'Currently classifieds websites like Kijiji and Facebook Marketplace are inaccessible to automation. A final version of this site would require permission or ability to use this data.',
];

export function safeProductLink(value,image=false) {
  try {
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
    const host=u.hostname.toLowerCase();
    if(host==='localhost'||!host.includes('.')||host.endsWith('.local')||/^[\d.]+$/.test(host)||host.includes(':'))return null;
    if(!image&&(/(^|\.)facebook\.com$/.test(host)||/(^|\.)kijiji\.ca$/.test(host)))return null;
    return u.href;
  } catch {return null;}
}

export function buildSearch(profile) {
  // Identity, exact location, postal code, and coordinates never enter the provider query.
  const category=profile.categories?.[0]||'clothing';
  const sizes=category==='Footwear'?normalizeSizes(profile.shoeSize,shoeSizes):normalizeSizes(profile.size,clothingSizes);
  const sizeTerms=sizes.map(size=>`size ${size}`);
  const sizeQuery=sizeTerms.length>1?`(${sizeTerms.join(' OR ')})`:sizeTerms[0];
  const audiences=[...new Set((Array.isArray(profile.audiences)?profile.audiences:[]).filter(audience=>['mens','womens'].includes(audience)))];
  const audienceQuery=audiences.length===2?"(men's OR women's)":audiences[0]==='mens'?"men's":audiences[0]==='womens'?"women's":'';
  const terms=[...(profile.preferredBrands||[]).slice(0,2),category,...(profile.styles||[]).slice(0,1),
    ...(profile.colors||[]).slice(0,1),audienceQuery,sizeQuery,
    profile.watch,...(profile.watchlist||[]).slice(0,1),`under ${profile.maxBudget??120} CAD`,
    ...(profile.blockedBrands||[]).slice(0,5).map(b=>`-${b}`)];
  const q=terms.filter(Boolean).map(s=>clean(s,80)).join(' ').slice(0,390);
  return {q,gl:'ca',hl:'en',location:'Canada'};
}
export function searchKey(profile) {return hash(JSON.stringify(buildSearch(profile)));}

export function parsePrice(value) {
  const text=clean(value,80);
  // Do not interpret ranges, instalments, or foreign dollar symbols as a single CAD price.
  const match=text.match(/^(?:(CAD|CA\s*\$|C\s*\$|USD|US\s*\$|\$)\s*)?(\d+(?:,\d{3})*(?:\.\d{1,2})?)(?:\s*(CAD|USD))?$/i);
  if(!match)return {price:null,currency:null,displayPrice:text||'Price unknown'};
  const marker=`${match[1]||''} ${match[3]||''}`;
  const currency=/USD|US\s*\$/i.test(marker)?'USD':/CAD|CA\s*\$|C\s*\$/i.test(marker)?'CAD':null;
  return {price:Number(match[2].replaceAll(',','')),currency,displayPrice:text};
}

export function normalizeProducts(rows,now=new Date().toISOString()) {
  if(!Array.isArray(rows))throw Object.assign(new Error('The search provider returned an invalid product response. Please retry.'),{status:503});
  const seen=new Set();
  return rows.slice(0,100).flatMap(row=>{
    if(!row||typeof row!=='object')return [];
    const title=clean(row.title),source=clean(row.source,100);
    if(!title||!source||/facebook|kijiji/i.test(source))return [];
    const productUrl=safeProductLink(row.link);
    if(!productUrl)return [];
    const u=new URL(productUrl),isGoogle=/(^|\.)google\.[a-z.]+$/.test(u.hostname);
    // Only known shopping/search paths are accepted as the expressly approved demonstrator exception.
    if(isGoogle&&!['/search','/shopping/product'].some(p=>u.pathname===p||u.pathname.startsWith(`${p}/`)))return [];
    const key=`${words(title)}|${words(source)}|${row.price}`;
    if(seen.has(key))return [];
    seen.add(key);
    const category=Object.entries(categoryWords).find(([,list])=>list.some(w=>contains(title,w)))?.[0]||'Unverified';
    const titleAudience=/\b(?:women|womens|women's|ladies|female)\b/i.test(title)?'womens':
      /\b(?:men|mens|men's|male)\b/i.test(title)?'mens':null;
    return [{id:`live-${hash(key).slice(0,24)}`,title,source,...parsePrice(row.price),currencyEvidence:'source-price-text',
      imageUrl:safeProductLink(row.imageUrl,true),productUrl,linkKind:isGoogle?'google-shopping':'retailer',
      brand:'Brand unverified',category,style:'Style unverified',color:'Colour unverified',condition:'Unverified',audience:titleAudience,
      sizes:null,updatedAt:now,synthetic:false,evidence:'Reported by Serper · availability unverified',sizeStatus:'Size and fit unverified'}];
  });
}

export function rankDiscovery(products,raw,feedback={},membership='Free',fx=null) {
  const p=normalizeProfile(raw),ranked=[];
  for(const original of products) {
    const x={...original},text=`${x.title} ${x.source}`;
    if(['hide','own'].includes(feedback[x.id]))continue;
    if(p.audiences.length===1&&x.audience&&!p.audiences.includes(x.audience))continue;
    if(p.blockedBrands.some(b=>contains(text,b)))continue;
    const brand=[...p.preferredBrands,...p.blockedBrands].find(b=>contains(x.title,b));
    if(p.blockedBrands.length&&!brand)continue; // Never promise exclusion where brand identity is unresolved.
    x.brand=brand||'Brand unverified';
    if(x.currency&&!['CAD','USD'].includes(x.currency))continue;
    if(typeof x.price!=='number'||!Number.isFinite(x.price)||x.price<0)continue;
    x.priceCheck=checkPrice(x,p.budget,fx);
    if(x.currency==='USD') {
      if(x.priceCheck.usdEquivalentCad!==null&&x.priceCheck.usdEquivalentCad>p.budget)continue;
    } else if(x.price>p.budget)continue;
    const secondhand=/\b(used|preowned|pre-owned|secondhand|refurbished)\b/i.test(x.title);
    if(p.productTypes.length===1&&p.productTypes[0]==='new'&&secondhand)continue;
    if(p.productTypes.length===1&&p.productTypes[0]==='secondhand'&&!secondhand)continue;
    x.condition=secondhand?'Secondhand':'Unverified';
    const matchedStyle=p.styles.find(s=>contains(x.title,s));
    const matchedColor=p.colors.find(c=>contains(x.title,c));
    const preferred=!!brand&&p.preferredBrands.includes(brand);
    const category=p.categories.includes(x.category);
    x.style=matchedStyle||'Style unverified';x.color=matchedColor||'Colour unverified';
    x.budgetVerified=x.currency==='CAD'&&x.price!==null;
    x.score=25+(matchedStyle?40:0)+(preferred?20:0)+(category?20:0)+(matchedColor?8:0)+(feedback[x.id]==='like'?8:0);
    const reasons=[];
    if(preferred)reasons.push(`Title mentions your preferred brand ${brand}`);
    if(category)reasons.push(`Title matches your ${x.category.toLowerCase()} interest`);
    if(matchedStyle)reasons.push(`Title mentions ${matchedStyle}`);
    if(matchedColor)reasons.push(`Title mentions ${matchedColor}`);
    if(p.watch&&words(p.watch).split(' ').every(t=>contains(text,t))) {x.score+=15;reasons.push('Matches your watch phrase');}
    if(p.watchlist.some(w=>words(w).split(' ').every(t=>contains(text,t)))){x.score+=15;reasons.push('Matches your watchlist');}
    reasons.push(x.budgetVerified?`Reported price within CAD ${p.budget}; excludes shipping and tax`:
      x.priceCheck.status==='within-budget'?`Within CAD ${p.budget} under ${x.currency==='USD'?'the USD conversion':'both CAD and USD interpretations'}; excludes shipping and tax`:
      x.priceCheck.status==='usd-may-exceed'?'USD interpretation exceeds your CAD maximum':'Budget check unavailable — exchange rate unavailable');
    x.explanation=reasons.join(' · ');ranked.push(x);
  }
  ranked.sort((a,b)=>Number(b.budgetVerified)-Number(a.budgetVerified)||b.score-a.score||(a.price??Infinity)-(b.price??Infinity)||a.id.localeCompare(b.id));
  const limited=ranked.slice(0,discoveryLimit(membership));
  return {items:limited.filter(x=>x.priceCheck.status==='within-budget'),previews:limited.filter(x=>x.priceCheck.status!=='within-budget')};
}
