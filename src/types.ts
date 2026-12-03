export type ProductType = "new" | "secondhand";
export type Fulfillment = "local-pickup" | "in-store" | "delivery";
export type Condition = "Like new" | "Good" | "Fair";
export type FeedbackValue = "like" | "hide" | "own";

export type Profile = {
  firstName: string;
  displayName: string;
  country: "Canada";
  province: string;
  city: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
  locationId: string;
  radius: 5 | 10 | 25 | 50 | 100;
  productTypes: ProductType[];
  fulfillment: Fulfillment[];
  budget: number;
  maxBudget: number;
  styles: string[];
  categories: string[];
  audiences: ("mens" | "womens")[];
  size: string[];
  shoeSize: string[];
  blockedBrands: string[];
  preferredBrands: string[];
  colors: string[];
  secondhandConditions: Condition[];
  watch: string;
  watchlist: string[];
};

export type Account = {
  profile: Profile;
  onboardingStep: number;
  onboardingComplete: boolean;
  consentAt: string | null;
  membership: "Free" | "Premium";
  email: string;
  imageUrl: string;
  saved: string[];
  feedback: Record<string, FeedbackValue>;
};

export type Product = {
  id: string;
  title: string;
  brand: string;
  category: string;
  style: string;
  color: string;
  condition: string;
  price: number | null;
  source: string;
  updatedAt: string;
  evidence: string;
  sizes: string[] | null;
  audience?: "mens" | "womens" | "unisex" | null;
  explanation?: string;
  sizeStatus?: string;
  synthetic?: boolean;
  currency?: string | null;
  displayPrice?: string;
  imageUrl?: string | null;
  productUrl?: string | null;
  linkKind?: "retailer" | "google-shopping" | "unavailable";
  budgetVerified?: boolean;
  priceCheck?: {
    cadAmount: number | null;
    usdEquivalentCad: number | null;
    rate: number | null;
    rateDate: string | null;
    status: "within-budget" | "usd-may-exceed" | "over-budget" | "unavailable";
    currencyAssumed: boolean;
  };
  score?: number;
  sellerId?: string;
  sellerName?: string;
  sourcePostedAt?: string;
};

export type StylistOutfit = {
  title: string;
  explanation: string;
  productIds: string[];
};

export type StylistResponse = {
  outfits: StylistOutfit[];
  source?: "groq" | "ready-made" | null;
  generatedAt: string | null;
  cached: boolean;
  canGenerate: boolean;
  allowanceMessage?: string;
};

export type DiscoveryResponse = {
  trialItems: Product[];
  items: Product[];
  previews: Product[];
  catalog: Product[];
  limit: number;
  mode: "live-demonstrator";
  limitations: string[];
  fetchedAt: string | null;
  regenerationAt: string | null;
  regenerationStatus: "ready" | "cache" | "cooldown" | "daily-limit" | "global-limit";
  cached: boolean;
  stale: boolean;
};

export type LocationOption = {
  id: string;
  city: string;
  province: string;
  country: "Canada";
  latitude: number;
  longitude: number;
  label: string;
};

export const initialProfile: Profile = {
  firstName: "",
  displayName: "",
  country: "Canada",
  province: "",
  city: "",
  postalCode: "",
  latitude: null,
  longitude: null,
  locationId: "",
  radius: 25,
  productTypes: [],
  fulfillment: [],
  budget: 120,
  maxBudget: 120,
  styles: [],
  categories: [],
  audiences: [],
  size: [],
  shoeSize: [],
  blockedBrands: [],
  preferredBrands: [],
  colors: [],
  secondhandConditions: [],
  watch: "",
  watchlist: [],
};

export function apiErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "error" in payload) {
    const error = (payload as { error?: unknown }).error;
    if (typeof error === "string" && error.trim()) return error;
  }
  return fallback;
}
