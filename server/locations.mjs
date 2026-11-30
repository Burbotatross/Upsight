// Natural Resources Canada's official Canadian Geographical Names Database.
const base='https://geogratis.gc.ca/services/geoname/en';
const provinces={
  10:'Newfoundland and Labrador',11:'Prince Edward Island',12:'Nova Scotia',13:'New Brunswick',
  24:'Quebec',35:'Ontario',46:'Manitoba',47:'Saskatchewan',48:'Alberta',59:'British Columbia',
  60:'Yukon',61:'Northwest Territories',62:'Nunavut',
};
// Include municipalities as well as cities, towns and unincorporated communities.
const populated=new Set(['CITY','TOWN','VILG','HAM','UNP','IR','LTM','STM','UTM','MUN1','MUN2']);
const cache=new Map();
function present(item) {
  if(!item||!populated.has(item.concise?.code)||item.category!=='O'||!provinces[item.province?.code]||
    !Number.isFinite(item.latitude)||!Number.isFinite(item.longitude))return null;
  return {id:item.id,city:item.name,province:provinces[item.province.code],country:'Canada',
    latitude:item.latitude,longitude:item.longitude,label:`${item.name}, ${provinces[item.province.code]}`};
}
async function get(path) {
  const response=await fetch(`${base}/${path}`,{signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('Geographical service unavailable');
  return response.json();
}
function remember(location) {
  if(cache.size>500)cache.delete(cache.keys().next().value);
  cache.set(location.id,{location,expires:Date.now()+3600000});
  return location;
}
export async function findLocations(query) {
  // NRCan's q is a whole-word search unless a wildcard is supplied.
  // Treat input as place-name text, not as a provider query expression.
  const text=query.normalize('NFC').replace(/[^\p{L}\p{N}\s.'’\-]/gu,' ').replace(/\s+/g,' ').trim();
  if(text.length<2)return [];
  const params=new URLSearchParams({q:`${text}*`,concise:[...populated].join(','),category:'O',num:'100'});
  const data=await get(`geonames.json?${params}`);
  const normalized=text.toLocaleLowerCase('en-CA');
  const score=location=>location.city.toLocaleLowerCase('en-CA')===normalized?0:
    location.city.toLocaleLowerCase('en-CA').startsWith(normalized)?1:2;
  const seen=new Set();
  return (data.items||[]).map(present).filter(Boolean)
    .sort((a,b)=>score(a)-score(b)||a.city.localeCompare(b.city,'en-CA')||a.province.localeCompare(b.province,'en-CA'))
    .filter(location=>{
      const key=location.label.toLocaleLowerCase('en-CA');
      if(seen.has(key))return false;
      seen.add(key);return true;
    }).map(remember);
}
export async function nearbyLocations(latitude,longitude) {
  const params=new URLSearchParams({lat:String(latitude),lon:String(longitude),radius:'100',
    concise:[...populated].join(','),category:'O',num:'30'});
  const data=await get(`geonames.json?${params}`);
  return (data.items||[]).sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity))
    .map(present).filter(Boolean).slice(0,10).map(remember);
}
export async function validateLocation(profile) {
  if(!profile.locationId) {
    if(profile.latitude!==null||profile.longitude!==null)throw Object.assign(new Error('Select a verified city to set coordinates.'),{status:400});
    return profile;
  }
  let location=cache.get(profile.locationId);
  if(!location||location.expires<Date.now()) {
    const result=present(await get(`geonames/${profile.locationId}.json`));
    if(!result)throw Object.assign(new Error('Choose an official Canadian city or community.'),{status:400});
    remember(result); location=cache.get(profile.locationId);
  }
  // Never trust browser-supplied coordinates, city names or provinces.
  return {...profile,city:location.location.city,province:location.location.province,
    latitude:location.location.latitude,longitude:location.location.longitude};
}
