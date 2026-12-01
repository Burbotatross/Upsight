import {sellerForIndex} from './sellers.mjs';

// Fictional products and prices, not retailer inventory. Stable deterministic fixtures.
const styles = ['minimal','streetwear','classic','outdoor'];
const brands = ['Northline','Studio Vale','Field & Form','Common Thread','Harbour Works','Cedar Lane'];
const types = [
 ['Jackets','Utility jacket',['XS','S','M','L','XL']],['Tops','Relaxed tee',['XS','S','M','L','XL']],['Bottoms','Straight-leg trousers',['XS','S','M','L','XL']],['Footwear','Everyday sneakers',['6','7','8','9','10','11','12']],['Accessories','Canvas tote',['One size']],['Knitwear','Crewneck sweater',['XS','S','M','L','XL']]
];
const colors=['Black','Stone','Olive','Navy','Cream','Rust'];
export const catalog = Array.from({length:180},(_,i)=>{
 const [category,name,sizes]=types[i%types.length]; const n=Math.floor(i/6); const discounted=(n+i)%3===0; const price=24+((i*17+category.length*3)%137); const color=colors[(n+i)%6];
 const seller=sellerForIndex(i);
 return {id:`demo-${i+1}`,title:`${color} ${name}`,brand:brands[(n*3+i)%6],category,style:styles[(i+n)%4],color,condition:'Secondhand',price:discounted?Math.round(price*.65):price,currency:'CAD',sizes:i%11===0?null:sizes.filter((_,j)=>(i+j)%5!==0),audience:i%3===0?'mens':i%3===1?'womens':'unisex',source:'Demo resale catalog',evidence:'Fictional secondhand trial item · no verifiable comparison',synthetic:true,sellerId:seller.id,sellerName:seller.name,updatedAt:'2026-11-28T00:00:00Z'};
});

const albertaDateTime=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Edmonton',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function albertaParts(epoch) {
 return Object.fromEntries(albertaDateTime.formatToParts(new Date(epoch)).filter(part=>part.type!=='literal').map(part=>[part.type,Number(part.value)]));
}
function albertaDayStart(epoch) {
 const p=albertaParts(epoch),target=Date.UTC(p.year,p.month-1,p.day);
 let candidate=target;
 for(let i=0;i<3;i++) {
  const local=albertaParts(candidate);
  const observed=Date.UTC(local.year,local.month-1,local.day,local.hour,local.minute,local.second);
  const correction=target-observed;
  if(!correction)break;
  candidate+=correction;
 }
 return candidate;
}
function hash(text) {
 let value=2166136261;
 for(const char of text)value=Math.imul(value^char.charCodeAt(0),16777619);
 return value>>>0;
}

// Synthetic source posting timestamps are stable for a given item and Alberta drop date.
export function withDemoPostingTimes(products,now=Date.now(),anchor=albertaDayStart(now)) {
 const p=albertaParts(now),day=`${p.year}-${p.month}-${p.day}`;
 const dropStart=anchor;
 return products.map(product=>({
  ...product,
  sourcePostedAt:new Date(dropStart-(hash(`${day}:${product.id}`)%1440)*60_000).toISOString(),
 }));
}
