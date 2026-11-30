import {z} from 'zod';
import {clothingSizes,shoeSizes,normalizeSizes} from './sizes.mjs';

export const profileDefaults = {
  firstName:'', displayName:'', country:'Canada', province:'', city:'', postalCode:'',
  latitude:null, longitude:null, locationId:'', radius:25,
  productTypes:[], fulfillment:[], budget:120, maxBudget:120,
  styles:[], categories:[], size:[], shoeSize:[], audiences:[], blockedBrands:[], preferredBrands:[],
  colors:[], secondhandConditions:[], watch:'', watchlist:[],
};
const text=(length=80)=>z.string().trim().max(length);
const list=(schema=text())=>z.array(schema).max(30).transform(v=>[...new Set(v)]);
const sizeList=allowed=>z.union([
  z.array(z.enum(allowed)).max(allowed.length),
  z.enum(['',...allowed]),
]).transform(value=>normalizeSizes(value,allowed));
export const profileSchema=z.object({
  firstName:text(), displayName:text(), country:z.literal('Canada'),
  province:text(), city:text(), postalCode:text(7).refine(v=>!v||/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i.test(v),'Enter a valid Canadian postal code.'),
  latitude:z.number().min(-90).max(90).nullable(), longitude:z.number().min(-180).max(180).nullable(),
  locationId:z.string().max(10).regex(/^$|^[A-Z]{5}$/),
  radius:z.union([z.literal(5),z.literal(10),z.literal(25),z.literal(50),z.literal(100)]),
  productTypes:list(z.enum(['new','secondhand'])),
  fulfillment:list(z.enum(['local-pickup','in-store','delivery'])),
  budget:z.number().finite().min(0).max(100000),maxBudget:z.number().finite().min(0).max(100000),
  styles:list(z.enum(['minimal','streetwear','classic','outdoor'])),
  categories:list(z.enum(['Jackets','Tops','Bottoms','Footwear','Accessories','Knitwear'])),
  audiences:z.array(z.enum(['mens','womens'])).max(30).transform(v=>[...new Set(v)]).refine(v=>v.length<=2).default([]),
  size:sizeList(clothingSizes),shoeSize:sizeList(shoeSizes),
  blockedBrands:list(),preferredBrands:list(),colors:list(),
  secondhandConditions:list(z.enum(['Like new','Good','Fair'])),watch:text(100),watchlist:list(text(100)),
}).strict();
export const profileUpdateSchema=z.object({
  profile:profileSchema,step:z.number().int().min(0).max(5),
  complete:z.boolean().optional(),consent:z.boolean().optional(),
}).strict();

export function assertComplete(profile,consent) {
  if(!profile.firstName||!profile.displayName)throw Object.assign(new Error('Enter your first name and display name before confirming.'),{status:400});
  if(!profile.locationId||!profile.city||!profile.province||profile.latitude===null||profile.longitude===null) {
    throw Object.assign(new Error('Select a verified Canadian city before confirming.'),{status:400});
  }
  if(!consent)throw Object.assign(new Error('Consent is required to store and personalize your shopping profile.'),{status:400});
}

export function recommendationProfile(profile,membership) {
  return {...profile,size:normalizeSizes(profile.size,clothingSizes),shoeSize:normalizeSizes(profile.shoeSize,shoeSizes),
    generalBudget:profile.budget,budget:profile.maxBudget,plan:membership};
}

export function accountView(row,identity) {
  const profile={...structuredClone(profileDefaults),...row.profile};
  return {
    profile:{...profile,size:normalizeSizes(profile.size,clothingSizes),shoeSize:normalizeSizes(profile.shoeSize,shoeSizes)},
    membership:row.membership,onboardingStep:row.onboarding_step,
    onboardingComplete:row.onboarding_complete,consentAt:row.consent_at,
    email:identity.email,imageUrl:identity.imageUrl,
    saved:row.saved,feedback:row.feedback,
  };
}
