import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider, SignIn, SignUp, useClerk, useUser } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Redirect, Route, Router as WouterRouter, Switch, useLocation } from "wouter";
import { api } from "./api";
import DemoMembershipControl from "./DemoMembershipControl";
import ProductArt from "./ProductArt";
import StylistPage from "./StylistPage";
import { DemoPostingAge, SellerAvatar, SellerByline, SellerFavoriteCard } from "./SellerComponents";
import "./sellers.css";
import type { Account, FeedbackValue, LocationOption, Product, Profile } from "./types";
import { initialProfile } from "./types";
import "./style.css";

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || "/" : path;
}

if (!clerkPubKey) throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");

const clerkAppearance = {
  theme: shadcn,
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "#18382e",
    colorForeground: "#283b32",
    colorMutedForeground: "#65756b",
    colorDanger: "#a14e3f",
    colorBackground: "#fffefa",
    colorInput: "#fffefa",
    colorInputForeground: "#283b32",
    colorNeutral: "#283b32",
    fontFamily: "Inter, system-ui, sans-serif",
    borderRadius: "0.65rem",
  },
  elements: {
    rootBox: { width: "100%", minWidth: 0, display: "flex", justifyContent: "center" },
    cardBox: { background: "#fffefa", borderRadius: "18px", width: "440px", minWidth: 0, maxWidth: "100%", overflow: "hidden", boxShadow: "0 18px 54px rgba(24,56,46,.11)", border: "1px solid #dfe5db" },
    card: { boxShadow: "none", border: "0", background: "transparent", width: "100%", minWidth: 0, padding: "24px" },
    footer: { boxShadow: "none", border: "0", background: "transparent" },
    headerTitle: { color: "#283b32", fontFamily: "Georgia, serif", fontWeight: 500, fontSize: "27px" },
    headerSubtitle: { color: "#65756b" },
    socialButtonsBlockButtonText: { color: "#283b32", fontWeight: 600 },
    formFieldLabel: { color: "#283b32", fontWeight: 600 },
    footerActionLink: { color: "#315b41", fontWeight: 700 },
    footerActionText: { color: "#65756b" },
    dividerText: { color: "#65756b" },
    identityPreviewEditButton: { color: "#315b41" },
    formFieldSuccessText: { color: "#315b41" },
    alertText: { color: "#8d4235" },
    logoBox: { marginBottom: "8px" },
    logoImage: { maxHeight: "44px" },
    socialButtonsBlockButton: { border: "1px solid #dfe5db", background: "#fffefa", borderRadius: "8px" },
    formButtonPrimary: { background: "#18382e", color: "#ffffff", borderRadius: "8px", boxShadow: "none" },
    formFieldInput: { background: "#fffefa", color: "#283b32", border: "1px solid #cbd1c8", borderRadius: "8px" },
    footerAction: { color: "#65756b" },
    dividerLine: { background: "#dfe5db" },
    alert: { background: "#fff0eb", border: "1px solid #e5c2b7", borderRadius: "8px" },
    otpCodeFieldInput: { background: "#fffefa", color: "#283b32", borderColor: "#cbd1c8" },
    formFieldRow: { marginTop: "12px" },
    main: { padding: "24px" },
  },
};

const categories = ["Jackets", "Tops", "Bottoms", "Footwear", "Accessories", "Knitwear"];
const styles = ["minimal", "streetwear", "classic", "outdoor"];
const colors = ["Black", "White", "Cream", "Navy", "Olive", "Rust", "Blue", "Grey"];
const provinceOptions = ["Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador", "Nova Scotia", "Ontario", "Prince Edward Island", "Quebec", "Saskatchewan", "Northwest Territories", "Nunavut", "Yukon"];
const conditions = ["Like new", "Good", "Fair"] as const;
const sources = [{ value: "new", label: "New retail" }, { value: "secondhand", label: "Secondhand" }];
const fulfillmentOptions = [{ value: "local-pickup", label: "Local pickup" }, { value: "in-store", label: "In store" }, { value: "delivery", label: "Delivery" }];

function normalizeProfile(profile: Profile): Profile {
  const clean = (items: string[]) => items.map(item => item.trim()).filter(Boolean);
  return {
    ...profile,
    blockedBrands: clean(profile.blockedBrands),
    preferredBrands: clean(profile.preferredBrands),
    watchlist: clean(profile.watchlist),
    audiences: (profile.audiences || []).filter((item): item is Profile["audiences"][number] => item === "mens" || item === "womens"),
  };
}

function Brand({ dark = false }: { dark?: boolean }) {
  return <a className="logo" href={basePath || "/"} aria-label="Upsight home">
    <img src={`${basePath}/upsight-logo.png`} alt="" />
    <span style={dark ? { color: "#18382e" } : undefined}>Upsight</span>
  </a>;
}

function Icon({ name }: { name: "spark" | "grid" | "heart" | "person" }) {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  if (name === "spark") return <svg {...common}><path d="m12 2 1.6 7.1L20 12l-6.4 2.9L12 22l-1.6-7.1L4 12l6.4-2.9L12 2Z" /></svg>;
  if (name === "grid") return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>;
  if (name === "heart") return <svg {...common}><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.7 4.7 0 0 1 8.8-2.1 4.7 4.7 0 0 1 8.8 2.1Z" /></svg>;
  return <svg {...common}><circle cx="12" cy="8" r="4" /><path d="M4 21c.7-4 3.4-6 8-6s7.3 2 8 6" /></svg>;
}

function LoadingPage({ message = "Getting your daily catch ready." }: { message?: string }) {
  return <div className="loading-shell" role="status" aria-live="polite"><div><div className="skeleton" /><p>{message}</p></div></div>;
}

function errorStatus(error: unknown): number | undefined {
  return error && typeof error === "object" && "status" in error ? Number((error as { status: unknown }).status) : undefined;
}

function albertaMidnight(now: number): number {
  const zone = "America/Edmonton";
  const dateFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
  const parts = Object.fromEntries(dateFormatter.formatToParts(now).map(part => [part.type, part.value]));
  const tomorrow = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + 1));
  const targetUtc = Date.UTC(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth(), tomorrow.getUTCDate());
  const clockFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const localAtUtc = Object.fromEntries(clockFormatter.formatToParts(targetUtc).map(part => [part.type, part.value]));
  const localAsUtc = Date.UTC(
    Number(localAtUtc.year), Number(localAtUtc.month) - 1, Number(localAtUtc.day),
    Number(localAtUtc.hour), Number(localAtUtc.minute), Number(localAtUtc.second),
  );
  return targetUtc - (localAsUtc - targetUtc);
}

function AlbertaDropTimer() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  const seconds = Math.max(0, Math.ceil((albertaMidnight(now) - now) / 1000));
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
  return <div className="drop-timer"><span>Time Until Next Drop</span><time aria-label={`${time} until next drop in Alberta`} dateTime={time}>{time}</time></div>;
}

type RegenerationStatus = "ready" | "cache" | "cooldown" | "daily-limit" | "global-limit";

function OnlineRegenerationTimer({ regenerationAt, regenerationStatus }: { regenerationAt: string | null; regenerationStatus: RegenerationStatus }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  if (regenerationStatus === "global-limit") {
    return <div className="drop-timer online-regeneration"><span>Demo search allowance used</span></div>;
  }
  const target = regenerationAt ? Date.parse(regenerationAt) : NaN;
  const remaining = Number.isFinite(target) ? Math.ceil((target - now) / 1000) : 0;
  if (regenerationStatus === "ready" || remaining <= 0) {
    return <div className="drop-timer online-regeneration"><span>Ready to regenerate</span></div>;
  }
  const days = Math.floor(remaining / 86400);
  const hours = Math.floor(remaining / 3600) % 24;
  const minutes = Math.floor(remaining / 60) % 60;
  const seconds = remaining % 60;
  const clock = [hours, minutes, seconds].map(value => String(value).padStart(2, "0")).join(":");
  const time = days ? `${days}d ${clock}` : clock;
  const label = regenerationStatus === "cache"
    ? "Fresh results in"
    : regenerationStatus === "cooldown"
      ? "Regeneration available in"
      : "Daily allowance resets in";
  return <div className="drop-timer online-regeneration">
    <span>{label}</span>
    <time aria-label={`${label} ${time}`} dateTime={new Date(target).toISOString()}>{time}</time>
  </div>;
}

function Landing() {
  const { isLoaded, isSignedIn } = useUser();
  const [, setLocation] = useLocation();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    if (!isLoaded || !isSignedIn) return;
    setChecking(true);
    api.me().then(account => {
      if (active) setLocation(account.onboardingComplete ? "/dashboard" : "/onboarding", { replace: true });
    }).catch(reason => {
      if (active) {
        setChecking(false);
        setError(reason instanceof Error ? reason.message : "We couldn’t load your account.");
      }
    });
    return () => { active = false; };
  }, [isLoaded, isSignedIn, setLocation]);
  if (!isLoaded || (isSignedIn && checking)) return <LoadingPage message="One moment while we find your place." />;
  if (isSignedIn && error) return <div className="loading-shell"><div><p className="error-box" role="alert">{error}</p><button className="primary" onClick={() => window.location.reload()}>Try again</button></div></div>;
  return <div className="landing">
    <div className="landing-nav">
      <div className="landing-brand"><Brand dark /><span className="demo-badge">Demo</span></div>
      <div className="landing-links"><a className="text-link" href={`${basePath}/sign-in`}>Sign in</a><a className="primary" href={`${basePath}/sign-up`}>Create your account</a></div>
    </div>
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow">A little more you. A little less scrolling.</span>
        <h1>YOUR DAILY<br /><em>CATCH.</em></h1>
        <p>A curation of new and secondhand fashion curated to your style. Brought to you daily by Upsight.</p>
        <div className="hero-actions"><a className="primary" href={`${basePath}/sign-up`}>Find your daily catch</a><a className="text-link" href={`${basePath}/sign-in`}>Already have an account?</a></div>
      </div>
      <div className="hero-art" aria-label="Illustrated fashion discovery preview">
        <div className="look-card">
          <svg viewBox="0 0 260 280" role="img" aria-label="Illustration of a curated outfit"><rect width="260" height="280" fill="#d9dfd4" /><circle cx="208" cy="55" r="28" fill="#c4d0c1" /><path d="M73 78 106 61h48l33 17 36 54-28 22-19-30v105H83V124l-19 30-28-22Z" fill="#536b5a" /><path d="m106 61 24 34 24-34M130 96v138" fill="none" stroke="#e5e7dc" strokeWidth="4" /><path d="M94 175h26M141 175h26" stroke="#e5e7dc" strokeWidth="3" /></svg>
          <div className="look-card-caption"><span>THE DAILY EDIT</span><span>01 / 05</span></div>
        </div>
      </div>
    </section>
    <section className="landing-band"><h2>Good finds, found your way.</h2><p>Upsight takes your fashion preferences and browses local classifieds, new releases, and weird places to connect you with your next big score.</p></section>
  </div>;
}

function AuthFrame({ kind }: { kind: "sign-in" | "sign-up" }) {
  return <div className="auth-shell">
    <aside className="auth-aside"><Brand /><div className="auth-aside-copy"><small>YOUR DAILY CATCH</small><h1>{kind === "sign-in" ? "A familiar place to find something new." : "Make room for a better kind of find."}</h1><p>Your Upsight account keeps your style profile, saved finds and shopping preferences together — ready whenever you are.</p></div></aside>
    <div className="auth-main"><div style={{ width: "100%", maxWidth: 460 }}>
      {kind === "sign-in" ? <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /> : <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />}
      <p className="auth-footnote">Your account and shopping profile are private to you.</p>
    </div></div>
  </div>;
}

function LocationPicker({ profile, onChange, error, onError }: { profile: Profile; onChange: (next: Profile) => void; error: string; onError: (value: string) => void }) {
  const [query, setQuery] = useState(profile.city || "");
  const [options, setOptions] = useState<LocationOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [permissionNote, setPermissionNote] = useState("");
  const [completedQuery, setCompletedQuery] = useState("");
  useEffect(() => {
    let active = true;
    const search = query.trim();
    if (profile.locationId || search.length < 2) { setOptions(current => current.length ? [] : current); setSearching(false); return; }
    setSearching(true);
    setOptions([]);
    const timer = window.setTimeout(() => {
      api.locations(search).then(result => { if (active) setOptions(result.locations); })
        .catch(reason => { if (active) onError(reason instanceof Error ? reason.message : "Location search is temporarily unavailable."); })
        .finally(() => { if (active) { setSearching(false); setCompletedQuery(search); } });
    }, 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, profile.locationId, onError]);

  const selectLocation = (location: LocationOption) => {
    onChange({ ...profile, country: "Canada", city: location.city, province: location.province, locationId: location.id, latitude: location.latitude, longitude: location.longitude });
    setQuery(location.city);
    setOptions([]);
    onError("");
  };
  const updateManual = (key: "city" | "province" | "postalCode", value: string) => {
    onChange({ ...profile, [key]: value, ...(key === "city" || key === "province" ? { locationId: "", latitude: null, longitude: null } : {}) });
    onError("");
    if (key === "city") setQuery(value);
  };
  const detectNearby = () => {
    onError("");
    setPermissionNote("");
    if (!navigator.geolocation) { setPermissionNote("Location detection is not available in this browser. You can choose a city manually."); return; }
    setNearbyLoading(true);
    navigator.geolocation.getCurrentPosition(position => {
      api.nearby(position.coords.latitude, position.coords.longitude).then(result => {
        if (!result.locations.length) setPermissionNote("No validated nearby location was returned. Choose your city manually.");
        setOptions(result.locations);
      }).catch(reason => onError(reason instanceof Error ? reason.message : "Nearby locations are temporarily unavailable."))
        .finally(() => setNearbyLoading(false));
    }, reason => {
      setNearbyLoading(false);
      setPermissionNote(reason.code === reason.PERMISSION_DENIED ? "Location access was declined. You can choose your city manually." : "We couldn’t detect your location. You can choose your city manually.");
    }, { enableHighAccuracy: false, timeout: 12000 });
  };
  return <div className="preferences" style={{ padding: 0, border: 0, boxShadow: "none" }}>
    <div className="form-row">
      <label>Country<select value="Canada" disabled><option>Canada</option></select></label>
      <label>Province / territory<select value={profile.province} onChange={e => updateManual("province", e.target.value)}><option value="">Choose province</option>{provinceOptions.map(value => <option key={value}>{value}</option>)}</select></label>
    </div>
    <label>City<input autoComplete="address-level2" value={profile.city} onChange={e => updateManual("city", e.target.value)} onFocus={() => { if (!profile.locationId) setQuery(profile.city); }} placeholder="Start typing a Canadian city" aria-describedby="location-help" /></label>
    <p id="location-help" style={{ fontSize: 12, color: "#65756b", margin: "-4px 0 0" }}>Choose a validated result so local discovery uses a real location. No street address needed.</p>
    {searching && <p role="status" className="success-note">Searching Canadian locations…</p>}
    {options.length > 0 && <div role="listbox" aria-label="Location results" style={{ display: "grid", gap: 6 }}>
      {options.map(location => <button key={location.id} type="button" className="secondary" role="option" aria-selected={profile.locationId === location.id} onClick={() => selectLocation(location)} style={{ textAlign: "left" }}>{location.label}</button>)}
    </div>}
    {!searching && completedQuery === query.trim() && query.trim().length >= 2 && options.length === 0 && !profile.locationId && !error && <p className="success-note" role="status">No validated locations found. Try another spelling or choose your current area.</p>}
    {options.length >= 100 && <p className="success-note">Type more of the city or community name to narrow these results.</p>}
    {profile.locationId && <p className="success-note" role="status">Verified location selected · {profile.city}, {profile.province}</p>}
    <div className="form-row">
      <label>Postal code <span style={{ fontWeight: 400, color: "#65756b" }}>optional</span><input autoComplete="postal-code" value={profile.postalCode} maxLength={12} onChange={e => updateManual("postalCode", e.target.value)} placeholder="e.g. M5V 2T6" /></label>
      <label>Local search radius<select value={profile.radius} onChange={e => onChange({ ...profile, radius: Number(e.target.value) as Profile["radius"] })}>{[5, 10, 25, 50, 100].map(radius => <option key={radius} value={radius}>{radius} km</option>)}</select></label>
    </div>
    <div><button type="button" className="secondary" onClick={detectNearby} disabled={nearbyLoading}>{nearbyLoading ? "Finding validated locations…" : "Use my current area"}</button><p style={{ fontSize: 12, color: "#65756b", lineHeight: 1.5 }}>Only asks for browser location after you choose this. We use the returned validated city, not a fabricated distance.</p></div>
    {permissionNote && <p className="success-note" role="status">{permissionNote}</p>}
    {error && <p className="error-box" role="alert">{error}</p>}
  </div>;
}

function ChipGroup({ title, values, selected, onToggle, optional = false }: { title: string; values: string[]; selected: string[]; onToggle: (value: string) => void; optional?: boolean }) {
  return <fieldset><legend>{title}{optional && <span style={{ fontWeight: 400, color: "#65756b" }}> · optional</span>}</legend><div className="chips">{values.map(value => <button type="button" key={value} aria-pressed={selected.includes(value)} className={selected.includes(value) ? "selected" : ""} onClick={() => onToggle(value)}>{value}</button>)}</div></fieldset>;
}

function ProfileControl({ profile, onChange, name }: { profile: Profile; onChange: (next: Profile) => void; name: keyof Profile }) {
  const stringValue = typeof profile[name] === "string" ? profile[name] as string : "";
  const toggle = (key: "productTypes" | "fulfillment" | "styles" | "categories" | "colors" | "secondhandConditions" | "audiences", value: string) => {
    const current = (profile[key] || []) as string[];
    onChange({ ...profile, [key]: current.includes(value) ? current.filter(item => item !== value) : [...current, value] });
  };
  const brandList = (key: "blockedBrands" | "preferredBrands" | "watchlist", label: string, help?: string) => <label key={key}>{label}{help && <small style={{ fontWeight: 400, color: "#65756b" }}>{help}</small>}<input value={(profile[key] as string[]).join(", ")} onChange={e => onChange({ ...profile, [key]: e.target.value.split(",").map(item => item.trim()) })} placeholder="Separate entries with commas" /></label>;
  switch (name) {
    case "firstName": return <label>First name<input autoComplete="given-name" value={stringValue} onChange={e => onChange({ ...profile, firstName: e.target.value })} required /></label>;
    case "displayName": return <label>Display name<input value={stringValue} onChange={e => onChange({ ...profile, displayName: e.target.value })} required /></label>;
    case "productTypes": return <ChipGroup title="What would you like to discover?" values={sources.map(item => item.label)} selected={profile.productTypes.map(value => sources.find(item => item.value === value)?.label || "")} onToggle={value => toggle("productTypes", sources.find(item => item.label === value)?.value || value)} optional />;
    case "fulfillment": return <ChipGroup title="How do you like to shop?" values={fulfillmentOptions.map(item => item.label)} selected={profile.fulfillment.map(value => fulfillmentOptions.find(item => item.value === value)?.label || "")} onToggle={value => toggle("fulfillment", fulfillmentOptions.find(item => item.label === value)?.value || value)} optional />;
    case "styles": return <ChipGroup title="Styles and aesthetics" values={styles} selected={profile.styles} onToggle={value => toggle("styles", value)} optional />;
    case "categories": return <ChipGroup title="Categories to include" values={categories} selected={profile.categories} onToggle={value => toggle("categories", value)} optional />;
    case "colors": return <ChipGroup title="Colours you gravitate toward" values={colors} selected={profile.colors} onToggle={value => toggle("colors", value)} optional />;
    case "audiences": return <ChipGroup title="Audience preferences" values={["Menswear", "Womenswear"]} selected={(profile.audiences || []).map(value => value === "mens" ? "Menswear" : "Womenswear")} onToggle={value => toggle("audiences", value === "Menswear" ? "mens" : "womens")} optional />;
    case "secondhandConditions": return <ChipGroup title="Secondhand condition" values={[...conditions]} selected={profile.secondhandConditions} onToggle={value => toggle("secondhandConditions", value)} optional />;
    case "budget": return <label>General shopping budget (CAD)<input type="number" min="0" max="100000" value={profile.budget} onChange={e => onChange({ ...profile, budget: Number(e.target.value) })} /><small style={{ fontWeight: 400, color: "#65756b" }}>A flexible guide for your edit.</small></label>;
    case "maxBudget": return <label>Maximum spend per item (CAD)<input type="number" min="0" max="100000" value={profile.maxBudget} onChange={e => onChange({ ...profile, maxBudget: Number(e.target.value) })} /><small style={{ fontWeight: 400, color: "#65756b" }}>A hard ceiling. Items above this amount are outside your limit.</small></label>;
    case "size": return <ChipGroup title="Clothing sizes" values={["XS", "S", "M", "L", "XL"]} selected={profile.size} onToggle={value => onChange({ ...profile, size: profile.size.includes(value) ? profile.size.filter(item => item !== value) : [...profile.size, value] })} />;
    case "shoeSize": return <ChipGroup title="Footwear sizes · US" values={["6", "7", "8", "9", "10", "11", "12"]} selected={profile.shoeSize} onToggle={value => onChange({ ...profile, shoeSize: profile.shoeSize.includes(value) ? profile.shoeSize.filter(item => item !== value) : [...profile.shoeSize, value] })} />;
    case "watch": return <label>One thing you’re looking for<input maxLength={100} value={stringValue} onChange={e => onChange({ ...profile, watch: e.target.value })} placeholder="e.g. a navy wool coat" /></label>;
    case "blockedBrands": return brandList("blockedBrands", "Brands to leave out", "Hard constraint · comma separated");
    case "preferredBrands": return brandList("preferredBrands", "Brands you return to", "Optional · comma separated");
    case "watchlist": return brandList("watchlist", "Specific product interests", "Comma separated");
    default: return null;
  }
}

function stepTitle(step: number) {
  return ["A little about you.", "Where do you like to look?", "Choose your sources.", "Your fit, your feel.", "A few good-to-knows.", "Take a look, then make it yours."][step] || "Your profile";
}

function Onboarding({ account, setAccount, profile, setProfile, email, imageUrl, imageError, onImageUpload, imageBusy, isProfile = false, onMembershipChange }: {
  account: Account; setAccount: React.Dispatch<React.SetStateAction<Account | null>>; profile: Profile; setProfile: React.Dispatch<React.SetStateAction<Profile>>; email: string; imageUrl: string; imageError: string; onImageUpload: (file: File) => void; imageBusy: boolean; isProfile?: boolean; onMembershipChange?: (membership: Account["membership"]) => Promise<boolean>;
}) {
  const [, setLocation] = useLocation();
  const { user } = useUser();
  const userIdRef = useRef(user?.id);
  userIdRef.current = user?.id;
  const [step, setStep] = useState(isProfile ? 0 : Math.min(5, account.onboardingStep));
  const [consent, setConsent] = useState(Boolean(account.consentAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [locationError, setLocationError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const toggle = (key: "styles" | "categories", value: string) => setProfile(current => ({ ...current, [key]: current[key].includes(value) ? current[key].filter(item => item !== value) : [...current[key], value] }));

  const persist = async (nextStep: number, complete = false): Promise<boolean> => {
    const ownerId = user?.id;
    setBusy(true); setError(""); setSavedMessage("");
    try {
      const submittedProfile = profile;
      const saved = await api.saveProfile(normalizeProfile(submittedProfile), nextStep, complete ? { complete: true, consent } : undefined);
      if (userIdRef.current !== ownerId) return false;
      setAccount(saved);
      // A delayed save must not erase selections or typing made while it was in flight.
      setProfile(current => current === submittedProfile ? saved.profile : current);
      if (complete) setLocation("/dashboard", { replace: true });
      else setSavedMessage(isProfile ? "Profile changes saved." : "Progress saved to your account.");
      return true;
    } catch (reason) {
      if (userIdRef.current !== ownerId) return false;
      setError(reason instanceof Error ? reason.message : "Your changes couldn’t be saved.");
      return false;
    } finally { setBusy(false); }
  };

  const continueStep = async () => {
    if (step === 0 && (!profile.firstName.trim() || !profile.displayName.trim())) { setError("Add your first name and display name to continue."); return; }
    if (step === 1 && (!profile.locationId || profile.latitude === null || profile.longitude === null)) { setError("Choose a validated Canadian city result before continuing."); return; }
    if (step === 5) {
      if (!consent) { setError("Please confirm consent before completing your profile."); return; }
      if (!profile.firstName.trim() || !profile.displayName.trim()) { setError("Your first and display names are required."); return; }
      if (!profile.locationId || profile.latitude === null || profile.longitude === null) { setError("Choose a validated Canadian location in the location step before completing."); return; }
      await persist(5, true);
    } else {
      const nextStep = Math.min(5, step + 1);
      if (await persist(nextStep)) setStep(nextStep);
    }
  };
  const back = async () => {
    if (step === 0) { setLocation(isProfile ? "/dashboard" : "/profile"); return; }
    const prior = step - 1;
    if (await persist(prior)) setStep(prior);
  };
  const saveProgress = () => persist(step);
  const saveProfileChanges = () => {
    if ((profile.city || profile.province) && (!profile.locationId || profile.latitude === null || profile.longitude === null)) {
      setError("Choose a validated city result before saving these location changes.");
      return;
    }
    void persist(account.onboardingStep);
  };
  const stepContent = () => {
    if (isProfile) return <>
      <div className="account-row" style={{ marginBottom: 20 }}>
        {imageUrl ? <img className="account-avatar" src={imageUrl} alt={`${profile.displayName || profile.firstName} profile`} /> : <div className="account-avatar" aria-hidden="true">{(profile.displayName || profile.firstName || "U").slice(0, 1).toUpperCase()}</div>}
        <div><label className="secondary" style={{ display: "inline-flex", alignItems: "center", cursor: imageBusy ? "wait" : "pointer" }}> {imageBusy ? "Uploading…" : "Change profile picture"}<input type="file" accept="image/*" hidden disabled={imageBusy} onChange={e => { const file = e.currentTarget.files?.[0]; if (file) onImageUpload(file); e.currentTarget.value = ""; }} /></label><p style={{ margin: "7px 0 0", fontSize: 12, color: "#65756b" }}>Optional. Your verified account email is read-only.</p></div>
      </div>
      <label>Email address<input value={email} readOnly /></label>
      <div className="form-row"><ProfileControl profile={profile} onChange={setProfile} name="firstName" /><ProfileControl profile={profile} onChange={setProfile} name="displayName" /></div>
      <LocationPicker profile={profile} onChange={setProfile} error={locationError} onError={setLocationError} />
      <ChipGroup title="Shopping sources" values={sources.map(item => item.label)} selected={profile.productTypes.map(value => sources.find(item => item.value === value)?.label || "")} onToggle={value => { const key = sources.find(item => item.label === value)?.value as Profile["productTypes"][number]; setProfile(current => ({ ...current, productTypes: current.productTypes.includes(key) ? current.productTypes.filter(item => item !== key) : [...current.productTypes, key] })); }} optional />
      <ChipGroup title="Fulfillment preferences" values={fulfillmentOptions.map(item => item.label)} selected={profile.fulfillment.map(value => fulfillmentOptions.find(item => item.value === value)?.label || "")} onToggle={value => { const key = fulfillmentOptions.find(item => item.label === value)?.value as Profile["fulfillment"][number]; setProfile(current => ({ ...current, fulfillment: current.fulfillment.includes(key) ? current.fulfillment.filter(item => item !== key) : [...current.fulfillment, key] })); }} optional />
      <ProfileControl profile={profile} onChange={setProfile} name="styles" /><ProfileControl profile={profile} onChange={setProfile} name="categories" /><ProfileControl profile={profile} onChange={setProfile} name="colors" /><ProfileControl profile={profile} onChange={setProfile} name="audiences" />
      <div className="form-row"><ProfileControl profile={profile} onChange={setProfile} name="size" /><ProfileControl profile={profile} onChange={setProfile} name="shoeSize" /></div>
      <div className="form-row"><ProfileControl profile={profile} onChange={setProfile} name="budget" /><ProfileControl profile={profile} onChange={setProfile} name="maxBudget" /></div>
      <div className="form-row"><ProfileControl profile={profile} onChange={setProfile} name="blockedBrands" /><ProfileControl profile={profile} onChange={setProfile} name="preferredBrands" /></div>
      <ProfileControl profile={profile} onChange={setProfile} name="secondhandConditions" />
      <div className="form-row"><ProfileControl profile={profile} onChange={setProfile} name="watch" /><ProfileControl profile={profile} onChange={setProfile} name="watchlist" /></div>
      <button className="primary" type="button" disabled={busy} onClick={saveProfileChanges}>{busy ? "Saving…" : "Save profile changes"}</button>
      {savedMessage && <p role="status" className="success-note">{savedMessage}</p>}
      <section className="profile-membership" aria-labelledby="profile-membership-title">
        <div className="membership-section-heading"><div><span className="membership-kicker">ACCOUNT / DEMO ONLY</span><h3 id="profile-membership-title">Membership</h3></div><span className="membership-state">{account.membership}</span></div>
        {account.membership === "Free"
          ? <><p>Try a larger daily secondhand edit in the Premium demo. Your online-market results stay separate.</p><DemoMembershipControl membership={account.membership} onMembershipChange={onMembershipChange!} placement="profile" /></>
          : <><p>Premium demo is active: up to 150 daily secondhand finds. No subscription or payment is attached to this account.</p><DemoMembershipControl membership={account.membership} onMembershipChange={onMembershipChange!} placement="profile" /></>}
      </section>
      <DeleteAccount />
    </>;
    if (step === 0) return <>
      <div className="form-row"><ProfileControl profile={profile} onChange={setProfile} name="firstName" /><ProfileControl profile={profile} onChange={setProfile} name="displayName" /></div>
      <div className="account-row" style={{ marginTop: 20 }}>
        {imageUrl ? <img className="account-avatar" src={imageUrl} alt="Your profile" /> : <div className="account-avatar" aria-hidden="true">{(profile.displayName || profile.firstName || "U").slice(0, 1).toUpperCase()}</div>}
        <div><label className="secondary" style={{ display: "inline-flex", cursor: imageBusy ? "wait" : "pointer" }}>{imageBusy ? "Uploading…" : "Add a profile picture"}<input type="file" accept="image/*" hidden disabled={imageBusy} onChange={e => { const file = e.currentTarget.files?.[0]; if (file) onImageUpload(file); e.currentTarget.value = ""; }} /></label><p style={{ fontSize: 12, color: "#65756b" }}>{email || "Verified email"} · picture optional</p></div>
      </div>
    </>;
    if (step === 1) return <LocationPicker profile={profile} onChange={setProfile} error={locationError} onError={setLocationError} />;
    if (step === 2) return <div className="preferences" style={{ padding: 0, border: 0, boxShadow: "none" }}>
      <ChipGroup title="What would you like to discover?" values={sources.map(item => item.label)} selected={profile.productTypes.map(value => sources.find(item => item.value === value)?.label || "")} onToggle={value => { const key = sources.find(item => item.label === value)?.value as Profile["productTypes"][number]; setProfile(current => ({ ...current, productTypes: current.productTypes.includes(key) ? current.productTypes.filter(item => item !== key) : [...current.productTypes, key] })); }} optional />
      <ChipGroup title="How do you like to shop?" values={fulfillmentOptions.map(item => item.label)} selected={profile.fulfillment.map(value => fulfillmentOptions.find(item => item.value === value)?.label || "")} onToggle={value => { const key = fulfillmentOptions.find(item => item.label === value)?.value as Profile["fulfillment"][number]; setProfile(current => ({ ...current, fulfillment: current.fulfillment.includes(key) ? current.fulfillment.filter(item => item !== key) : [...current.fulfillment, key] })); }} optional />
      <p style={{ fontSize: 13, color: "#65756b", lineHeight: 1.6 }}>Your source preferences are saved independently of the products currently available in the sample catalog.</p>
    </div>;
    if (step === 3) return <div className="preferences" style={{ padding: 0, border: 0, boxShadow: "none" }}>
      <ChipGroup title="Styles and aesthetics" values={styles} selected={profile.styles} onToggle={value => toggle("styles", value)} optional />
      <ChipGroup title="Colours you gravitate toward" values={colors} selected={profile.colors} onToggle={value => setProfile(current => ({ ...current, colors: current.colors.includes(value) ? current.colors.filter(item => item !== value) : [...current.colors, value] }))} optional />
      <ProfileControl profile={profile} onChange={setProfile} name="audiences" />
      <div className="form-row"><ProfileControl profile={profile} onChange={setProfile} name="size" /><ProfileControl profile={profile} onChange={setProfile} name="shoeSize" /></div>
    </div>;
    if (step === 4) return <div className="preferences" style={{ padding: 0, border: 0, boxShadow: "none" }}>
      <ProfileControl profile={profile} onChange={setProfile} name="budget" /><ProfileControl profile={profile} onChange={setProfile} name="maxBudget" />
      <ChipGroup title="Categories to include" values={categories} selected={profile.categories} onToggle={value => toggle("categories", value)} optional />
      <ProfileControl profile={profile} onChange={setProfile} name="preferredBrands" /><ProfileControl profile={profile} onChange={setProfile} name="blockedBrands" />
      <ProfileControl profile={profile} onChange={setProfile} name="secondhandConditions" /><ProfileControl profile={profile} onChange={setProfile} name="watch" />
      <ProfileControl profile={profile} onChange={setProfile} name="watchlist" />
      <p style={{ fontSize: 12, color: "#65756b", lineHeight: 1.6 }}>Everything on this step is optional. Your maximum spend and excluded brands are treated as hard constraints where supported; the rest shape your edit.</p>
    </div>;
    return <>
      <p>Here’s the starting point for your Upsight edit. You can change any of this from My Profile later.</p>
      <div className="review-grid">
        <div className="review-item"><strong>Your name</strong>{profile.displayName || "Not set"} · {profile.firstName || "First name needed"}</div>
        <div className="review-item"><strong>Shopping area</strong>{profile.locationId ? `${profile.city}, ${profile.province}` : "Choose a validated location"} · {profile.radius} km</div>
        <div className="review-item"><strong>Sources & fulfillment</strong>{[...profile.productTypes.map(value => value === "new" ? "New retail" : "Secondhand"), ...profile.fulfillment.map(value => fulfillmentOptions.find(item => item.value === value)?.label)].filter(Boolean).join(", ") || "Not specified"}</div>
        <div className="review-item"><strong>Style & categories</strong>{[...profile.styles, ...profile.categories].join(", ") || "Not specified"}</div>
        <div className="review-item"><strong>Audience preferences</strong>{(profile.audiences || []).map(value => value === "mens" ? "Menswear" : "Womenswear").join(", ") || "No audience filter"}</div>
        <div className="review-item"><strong>Preferred colours</strong>{profile.colors.join(", ") || "Not specified"}</div>
        <div className="review-item"><strong>Budget</strong>Flexible guide: CAD {profile.budget} · Maximum: CAD {profile.maxBudget}</div>
        <div className="review-item"><strong>Size & condition</strong>{[`Clothing sizes: ${profile.size.join(", ") || "No preference"}`, `Footwear sizes (US): ${profile.shoeSize.join(", ") || "No preference"}`, ...profile.secondhandConditions].join(" · ")}</div>
        <div className="review-item"><strong>Brands to include / exclude</strong>{[...profile.preferredBrands, ...profile.blockedBrands.map(value => `Exclude ${value}`)].join(", ") || "Not specified"}</div>
        <div className="review-item"><strong>On your list</strong>{[profile.watch, ...profile.watchlist].filter(Boolean).join(", ") || "Nothing just yet"}</div>
      </div>
      <label className="consent-row"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>I agree to save these shopping preferences and use them to personalize my recommendations. I can change or delete my profile at any time.</span></label>
    </>;
  };

  return <main>
    <header><span>YOUR DAILY CATCH / {isProfile ? "MY PROFILE" : "SETUP"}</span><span className="pill">{isProfile ? account.membership : `STEP ${step + 1} / 6`}</span></header>
    <h1>{isProfile ? "Make it yours." : stepTitle(step)}</h1>
    <p className="subtitle">{isProfile ? "Your account, your shopping location, and everything that shapes your daily edit." : "A few details help your daily edit feel more like you. Shopping preferences are optional; your name and a validated location are needed to finish."}</p>
    {!isProfile && <div className="stepper" aria-label={`Step ${step + 1} of 6`}>{Array.from({ length: 6 }, (_, index) => <div key={index} className={`step-dot ${index === step ? "active" : ""} ${index < step ? "done" : ""}`}><span>{index < step ? "✓" : index + 1}</span><label>{["You", "Place", "Sources", "Fit", "Taste", "Review"][index]}</label></div>)}</div>}
    <section className="step-card">
      {!isProfile && <><h2>{stepTitle(step)}</h2><p>{["The name you go by, and what we should call you.", "Choose a Canadian city from validated results. Manual selection is always available.", "Tell us where you like to shop. Skip anything you’re unsure about.", "Fit and personal style help us make the preview more relevant.", "Keep it flexible, or set a clear maximum.", "Review your details and give consent to save and personalize."][step]}</p></>}
      {isProfile && <h2>Account & shopping profile</h2>}
      <div className="preferences" style={{ maxWidth: "none", padding: 0, border: 0, boxShadow: "none" }}>{stepContent()}</div>
      {imageError && <p className="error-box" role="alert" style={{ marginTop: 16 }}>{imageError}</p>}
      {error && <p className="error-box" role="alert" style={{ marginTop: 16 }}>{error}</p>}
      {savedMessage && !isProfile && <p role="status" className="success-note">{savedMessage}</p>}
      {!isProfile && step >= 2 && step <= 4 && <button type="button" className="inline-link" disabled={busy} onClick={continueStep}>Skip optional questions for now</button>}
      {!isProfile && <div className="step-actions"><button className="secondary" type="button" onClick={back} disabled={busy}>{step === 0 ? "My Profile" : "Back"}</button><div><button className="secondary" type="button" onClick={saveProgress} disabled={busy}>{busy ? "Saving…" : "Save progress"}</button><button className="primary" type="button" onClick={continueStep} disabled={busy}>{busy ? "Saving…" : step === 5 ? "Confirm my profile" : "Save & continue"}</button></div></div>}
      {isProfile && <div style={{ marginTop: 20 }}><button className="secondary" type="button" onClick={() => setLocation("/dashboard")}>Return to discovery</button></div>}
    </section>
  </main>;
}

function DeleteAccount() {
  const { signOut } = useClerk();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [, setLocation] = useLocation();
  const remove = async () => {
    setBusy(true); setError("");
    try {
      await api.deleteAccount();
      await signOut({ redirectUrl: basePath || "/" });
      setLocation("/", { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Account deletion failed.");
    } finally { setBusy(false); }
  };
  return <>
    <div className="danger-zone"><h3>Delete your account</h3><p>This permanently removes your Upsight profile and personal shopping data. This can’t be undone.</p><button type="button" className="secondary danger" onClick={() => { setConfirmation(""); setError(""); setOpen(true); }}>Delete account</button></div>
    {open && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-title">
      <h2 id="delete-title">This is permanent.</h2><p>To confirm, type <strong>DELETE</strong>. Your account and personal data will be removed.</p>
      <label className="field-label">Confirmation<input autoFocus value={confirmation} onChange={e => setConfirmation(e.target.value)} /></label>
      {error && <p className="error-box" role="alert">{error}</p>}
      <div className="modal-actions"><button className="secondary" type="button" onClick={() => setOpen(false)} disabled={busy}>Keep my account</button><button className="secondary danger" type="button" onClick={remove} disabled={busy || confirmation !== "DELETE"}>{busy ? "Deleting…" : "Delete permanently"}</button></div>
    </section></div>}
  </>;
}

function ProductCard({ product, saved, feedback, onSave, onFeedback, fetchedAt, synthetic, sellerFavorite = false, onSellerOpen, onSellerFavorite }: {
  product: Product; saved: boolean; feedback?: FeedbackValue; onSave: () => Promise<void>;
  onFeedback: (value: FeedbackValue) => void; fetchedAt?: string | null; synthetic?: boolean;
  sellerFavorite?: boolean; onSellerOpen?: (id: string) => void;
  onSellerFavorite?: (id: string, favorite: boolean) => Promise<void>;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const toggleSaved = async () => {
    if (saving) return;
    setSaving(true);
    try { await onSave(); } finally { setSaving(false); }
  };
  const isSynthetic = synthetic ?? product.synthetic === true;
  const priceCheck = isSynthetic ? undefined : product.priceCheck;
  const priceCheckStatus = !priceCheck || (
    priceCheck.status === "within-budget" &&
    ((product.currency === "USD" ? priceCheck.usdEquivalentCad == null || priceCheck.rate == null : priceCheck.cadAmount == null) ||
      (priceCheck.currencyAssumed && (priceCheck.usdEquivalentCad == null || priceCheck.rate == null)))
  ) ? "unavailable" : priceCheck.status;
  const reportedPrice = product.price == null ? "Price unknown"
    : product.displayPrice || `${product.currency || "Currency unconfirmed"} ${Number(product.price).toFixed(2)}`;
  const cadPrice = priceCheck?.cadAmount == null ? null : `CAD ${priceCheck.cadAmount.toFixed(2)}`;
  const convertedPrice = priceCheck?.usdEquivalentCad == null ? null : `CAD ${priceCheck.usdEquivalentCad.toFixed(2)}`;
  const price = isSynthetic
    ? product.price == null ? "Sample price unavailable" : `Sample price · CAD ${Number(product.price).toFixed(2)}`
    : priceCheck?.status === "within-budget" && !priceCheck.currencyAssumed
      ? cadPrice || reportedPrice
      : reportedPrice;
  const link = product.linkKind === "google-shopping" && product.productUrl
    ? { label: "Open Google Shopping", href: product.productUrl }
    : product.linkKind === "retailer" && product.productUrl
      ? { label: "View retailer product", href: product.productUrl } : null;
  const timestamp = fetchedAt || product.updatedAt;
  const timeLabel = timestamp ? new Date(timestamp).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Time unavailable";
  const sizeLabel = isSynthetic
    ? `Sample sizes: ${product.sizes?.join(", ") || "Unknown"}`
    : `Size unverified${product.sizes?.length ? ` · provider reports ${product.sizes.join(", ")}` : ""}`;
  const comparisonText = priceCheckStatus === "usd-may-exceed"
    ? "Unverified price"
    : priceCheckStatus === "over-budget" ? "Above your maximum"
      : priceCheckStatus === "unavailable" ? "Budget check unavailable"
        : null;
  const explanation = isSynthetic
    ? product.explanation?.replace(/Within your CAD [\d,.]+ budget\s*·?\s*/i, "").trim()
    : product.explanation?.split(" · ").filter(reason =>
      !/^(Within CAD\b|Within your CAD\b|Reported price within CAD\b|Currency or price unconfirmed|Budget check unavailable|USD interpretation exceeds your CAD maximum)/i.test(reason.trim()),
    ).join(" · ");
  return <article className={`product-card ${isSynthetic ? "is-demo" : "is-live"}`}>
    <div className="image-wrap">
      {isSynthetic ? <ProductArt p={product} /> : product.imageUrl && !imageFailed
        ? <img className="live-product-image" src={product.imageUrl} alt={product.title} onError={() => setImageFailed(true)} />
        : <div className="image-unavailable" role="img" aria-label="Image unavailable"><span>Image unavailable</span></div>}
      <span className="condition">{product.condition || "Condition unknown"}</span>
      <button className="heart" type="button" aria-label={saved ? `Unsave ${product.title}` : `Save ${product.title}`} aria-pressed={saved} aria-busy={saving} disabled={saving} onClick={toggleSaved}><Icon name="heart" /></button>
    </div>
    <div className="product-content">
      <small>{product.brand || "Brand unreported"} · Casual</small>
      <h2>{product.title}</h2><strong className="price">{price}</strong>
      {!isSynthetic && comparisonText && <p className={`price-check-note ${priceCheckStatus === "usd-may-exceed" ? "price-check-warning" : ""}`}>{comparisonText}</p>}
      {explanation && <p className="match">{explanation}</p>}
      {product.evidence && <p className="evidence">{product.evidence}</p>}
      <p className="meta">{sizeLabel}{!isSynthetic && <>
        <br />Source-reported availability: unknown<br />{product.source || "Live source"} · fetched {timeLabel}
      </>}</p>
      {!isSynthetic && link && <a className="product-link" href={link.href} target="_blank" rel="noreferrer noopener">{link.label}</a>}
      <div className="actions">
        <button type="button" aria-pressed={feedback === "like"} onClick={() => onFeedback("like")}>Interested</button>
        <button type="button" aria-pressed={feedback === "hide"} onClick={() => onFeedback("hide")}>Not my style</button>
        <button type="button" aria-pressed={feedback === "own"} onClick={() => onFeedback("own")}>Already own</button>
      </div>
      {isSynthetic && <DemoPostingAge postedAt={product.sourcePostedAt} />}
      {isSynthetic && product.sellerId && product.sellerName && onSellerOpen && onSellerFavorite &&
        <SellerByline sellerId={product.sellerId} name={product.sellerName} favorite={sellerFavorite} onOpen={onSellerOpen} onFavorite={onSellerFavorite} />}
    </div>
  </article>;
}

function Portal() {
  const { user, isLoaded, isSignedIn } = useUser();
  const { signOut } = useClerk();
  const [path, setLocation] = useLocation();
  const [account, setAccount] = useState<Account | null>(null);
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [accountOwner, setAccountOwner] = useState<string | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState("");
  const [accountStatus, setAccountStatus] = useState<number | undefined>(undefined);
  const [demoCatalog, setDemoCatalog] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [trialItems, setTrialItems] = useState<Product[]>([]);
  const [liveItems, setLiveItems] = useState<Product[]>([]);
  const [previews, setPreviews] = useState<Product[]>([]);
  const [liveCatalog, setLiveCatalog] = useState<Product[]>([]);
  const [limitations, setLimitations] = useState<string[]>([]);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [cached, setCached] = useState(false);
  const [stale, setStale] = useState(false);
  const [regenerationAt, setRegenerationAt] = useState<string | null>(null);
  const [regenerationStatus, setRegenerationStatus] = useState<RegenerationStatus>("ready");
  const [limit, setLimit] = useState(5);
  const [loading, setLoading] = useState(false);
  const [generatingListings, setGeneratingListings] = useState(false);
  const generationPending = useRef(false);
  const [feedError, setFeedError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [condition, setCondition] = useState("All");
  const [history, setHistory] = useState<Array<Record<string, FeedbackValue>>>([]);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [browseTab, setBrowseTab] = useState<"live" | "demo">("live");
  const [upgradeRequest, setUpgradeRequest] = useState(0);
  const sellerSavesPending = useRef(new Set<string>());
  const currentUserId = useRef(user?.id);
  const recommendationRequest = useRef(0);
  currentUserId.current = user?.id;
  const page = path === "/profile" ? "My Profile" : path === "/saved" || path === "/favourites" ? "Favourites" : path === "/stylist" ? "Stylist" : path.startsWith("/sellers/") ? "Seller" : path === "/browse" ? "Browse catalog" : "Discover";

  useEffect(() => {
    if (path === "/stylist" && account?.membership === "Free") setUpgradeRequest(value => value + 1);
  }, [path, account?.membership]);

  useEffect(() => {
    let active = true;
    if (!isLoaded) return;
    recommendationRequest.current += 1;
    setGeneratingListings(false); generationPending.current = false;
    if (!isSignedIn || !user) { setAccount(null); setProfile(initialProfile); setAccountOwner(null); setAccountStatus(undefined); setDemoCatalog([]); setTrialItems([]); setLiveItems([]); setPreviews([]); setLiveCatalog([]); setRegenerationAt(null); setRegenerationStatus("ready"); setHistory([]); setAccountLoading(false); setLocation("/", { replace: true }); return; }
    setAccount(null); setProfile(initialProfile); setAccountOwner(null); setAccountLoading(true); setAccountError(""); setAccountStatus(undefined);
    setDemoCatalog([]); setTrialItems([]); setLiveItems([]); setPreviews([]); setLiveCatalog([]); setLimitations([]); setFetchedAt(null); setCached(false); setStale(false); setRegenerationAt(null); setRegenerationStatus("ready"); setHistory([]); setFeedError(""); setCatalogError(""); setImageError("");
    api.me().then(result => {
      if (!active || currentUserId.current !== user.id) return;
      setAccount(result); setProfile(result.profile); setAccountOwner(user.id); setAccountLoading(false);
    }).catch(reason => {
      if (!active || currentUserId.current !== user.id) return;
      setAccountError(reason instanceof Error ? reason.message : "Your account couldn’t be loaded."); setAccountLoading(false);
      setAccountOwner(user.id);
      setAccountStatus(errorStatus(reason));
      if (errorStatus(reason) === 401) setLocation("/", { replace: true });
    });
    return () => { active = false; };
  }, [isLoaded, isSignedIn, user?.id, setLocation]);

  useEffect(() => {
    if (!account || !isSignedIn) return;
    if (!account.onboardingComplete && path !== "/onboarding" && path !== "/profile") setLocation("/onboarding", { replace: true });
    if (account.onboardingComplete && path === "/onboarding") setLocation("/dashboard", { replace: true });
  }, [account, path, isSignedIn, setLocation]);

  const loadDiscover = async () => {
    const requestId = ++recommendationRequest.current;
    const ownerId = user?.id;
    setLoading(true); setFeedError("");
    try {
      const result = await api.discovery();
      if (recommendationRequest.current !== requestId || currentUserId.current !== ownerId) return;
      setTrialItems((result.trialItems || []).map(product => ({ ...product, synthetic: true, source: "Secondhand", condition: product.condition || "Condition unreported" })));
      setLiveItems(result.items); setPreviews(result.previews); setLiveCatalog(result.catalog);
      setLimit(result.limit); setLimitations(result.limitations || []); setFetchedAt(result.fetchedAt);
      setCached(result.cached); setStale(result.stale);
      setRegenerationAt(result.regenerationAt);
      setRegenerationStatus(result.regenerationStatus);
    } catch (reason) {
      if (recommendationRequest.current !== requestId || currentUserId.current !== ownerId) return;
      setFeedError(reason instanceof Error ? reason.message : "Your discovery selection couldn’t be loaded.");
      if (errorStatus(reason) === 403) setLocation("/onboarding", { replace: true });
    } finally { if (recommendationRequest.current === requestId && currentUserId.current === ownerId) setLoading(false); }
  };
  const generateListings = async () => {
    if (generationPending.current || loading || !account?.onboardingComplete) return;
    const ownerId = user?.id;
    const requestId = ++recommendationRequest.current;
    generationPending.current = true;
    setGeneratingListings(true); setFeedError("");
    try {
      const result = await api.searchDiscovery();
      if (recommendationRequest.current !== requestId || currentUserId.current !== ownerId) return;
      // Leave the secondhand daily selection and all account preferences untouched.
      setLiveItems(result.items); setPreviews(result.previews); setLiveCatalog(result.catalog);
      setLimit(result.limit); setFetchedAt(result.fetchedAt);
      setCached(result.cached); setStale(result.stale);
      setRegenerationAt(result.regenerationAt);
      setRegenerationStatus(result.regenerationStatus);
    } catch (reason) {
      if (recommendationRequest.current !== requestId || currentUserId.current !== ownerId) return;
      setFeedError(reason instanceof Error ? reason.message : "Online listings couldn’t be generated. Please try again.");
    } finally {
      if (currentUserId.current === ownerId) {
        generationPending.current = false; setGeneratingListings(false);
      }
    }
  };
  useEffect(() => {
    if (!account || !account.onboardingComplete) return;
    const ownerId = user?.id;
    setCatalogLoading(true);
    api.catalog().then(result => { if (currentUserId.current === ownerId) setDemoCatalog(result); }).catch(reason => { if (currentUserId.current === ownerId) setCatalogError(reason instanceof Error ? reason.message : "Fictional demo catalog unavailable."); }).finally(() => { if (currentUserId.current === ownerId) setCatalogLoading(false); });
    loadDiscover();
  // Account readiness/user identity changes only; profile edits are persisted before recommendations refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.onboardingComplete, account?.profile, account?.membership, user?.id]);

  const choose = (next: string) => {
    if (next === "/stylist" && account?.membership === "Free") { setUpgradeRequest(value => value + 1); return; }
    // Clicking the current section must not silently clear an active selection.
    if (next === path) return;
    setSearch(""); setCategory("All"); setCondition("All"); setLocation(next);
  };
  const refreshFeed = async () => {
    if (page === "Browse catalog" && browseTab === "live") return loadDiscover();
    if (page === "Browse catalog" || page === "Favourites") {
      setCatalogError(""); setCatalogLoading(true);
      try { setDemoCatalog(await api.catalog()); } catch (reason) { setCatalogError(reason instanceof Error ? reason.message : "Fictional demo catalog unavailable."); }
      finally { setCatalogLoading(false); }
    }
  };
  const saveItem = async (productId: string) => {
    if (!account) return;
    const ownerId = user?.id;
    const wasSaved = account.saved.includes(productId);
    const patchSaved = (included: boolean) => setAccount(current => {
      if (!current || currentUserId.current !== ownerId) return current;
      return { ...current, saved: included ? [...new Set([...current.saved, productId])] : current.saved.filter(id => id !== productId) };
    });
    patchSaved(!wasSaved);
    try {
      const result = await api.saveItem(productId, !wasSaved);
      // Merge only this item's result: another concurrent save may finish out of order.
      if (currentUserId.current === ownerId) patchSaved(result.saved.includes(productId));
    } catch (reason) {
      if (currentUserId.current === ownerId) {
        patchSaved(wasSaved);
        setFeedError(reason instanceof Error ? reason.message : "This find couldn’t be saved.");
      }
    }
  };
  const favoriteSeller = async (sellerId: string, favorite: boolean) => {
    if (!account || sellerSavesPending.current.has(sellerId)) return;
    const ownerId = user?.id, key = `seller:${sellerId}`, wasFavorite = account.saved.includes(key);
    sellerSavesPending.current.add(sellerId);
    const patch = (included: boolean) => setAccount(current => {
      if (!current || currentUserId.current !== ownerId) return current;
      return { ...current, saved: included ? [...new Set([...current.saved, key])] : current.saved.filter(id => id !== key) };
    });
    patch(favorite);
    try {
      const result = await api.saveSellerFavorite(sellerId, favorite);
      patch(result.saved.includes(key));
    } catch (reason) {
      patch(wasFavorite);
      if (currentUserId.current === ownerId) setFeedError(reason instanceof Error ? reason.message : "This seller couldn’t be saved.");
    } finally { sellerSavesPending.current.delete(sellerId); }
  };
  const openSeller = (sellerId: string) => choose(`/sellers/${encodeURIComponent(sellerId)}`);
  const respond = async (id: string, value: FeedbackValue) => {
    if (!account) return;
    const ownerId = user?.id;
    const previous = account.feedback;
    const nextFeedback = { ...previous, [id]: value };
    setHistory(current => [...current, previous]);
    setAccount({ ...account, feedback: nextFeedback });
    try { const result = await api.saveFeedback(nextFeedback); if (currentUserId.current === ownerId) { setAccount(current => current ? { ...current, feedback: result.feedback } : current); await loadDiscover(); } }
    catch (reason) {
      if (currentUserId.current !== ownerId) return;
      setHistory(current => current.slice(0, -1)); setAccount(current => current ? { ...current, feedback: previous } : current);
      setFeedError(reason instanceof Error ? reason.message : "Your feedback couldn’t be saved.");
    }
  };
  const undoFeedback = async () => {
    if (!account || !history.length) return;
    const ownerId = user?.id;
    const previous = history[history.length - 1];
    const currentFeedback = account.feedback;
    setHistory(history.slice(0, -1)); setAccount({ ...account, feedback: previous });
    try { const result = await api.saveFeedback(previous); if (currentUserId.current === ownerId) { setAccount(current => current ? { ...current, feedback: result.feedback } : current); await loadDiscover(); } }
    catch (reason) { if (currentUserId.current === ownerId) { setHistory(current => [...current, previous]); setAccount(current => current ? { ...current, feedback: currentFeedback } : current); setFeedError(reason instanceof Error ? reason.message : "Undo failed. Try again."); } }
  };
  const uploadImage = async (file: File) => {
    if (!user) return;
    setImageBusy(true); setImageError("");
    try { await user.setProfileImage({ file }); }
    catch (reason) { setImageError(reason instanceof Error ? reason.message : "Your picture couldn’t be updated."); }
    finally { setImageBusy(false); }
  };
  const updateDemoMembership = async (membership: Account["membership"]): Promise<boolean> => {
    const ownerId = user?.id;
    if (!ownerId || currentUserId.current !== ownerId) return false;
    const updatedAccount = await api.setDemoMembership(membership);
    if (currentUserId.current !== ownerId) return false;
    setAccount(current => current && currentUserId.current === ownerId ? { ...current, membership: updatedAccount.membership } : current);
    return true;
  };

  if (!isLoaded || accountLoading || (user && accountOwner !== user.id)) return <LoadingPage message="Restoring your private Upsight profile." />;
  if (!isSignedIn || !user) return <Redirect to="/" />;
  if (!account) return <main><header><span>YOUR DAILY CATCH / ACCOUNT</span></header><h1>{accountStatus === 409 ? "Account cleanup in progress." : "We couldn’t load your account."}</h1><p className="error-box" role="alert">{accountStatus === 409 ? "Your account may have been partially removed. Retry account deletion below to finish removing your Upsight profile and personal data." : accountError || "Please sign in again or retry."}</p>{accountStatus === 409 && <DeleteAccount />}<button className="primary" onClick={() => window.location.reload()} style={{ marginTop: 12 }}>Try again</button><button className="secondary" style={{ marginLeft: 8 }} onClick={() => signOut({ redirectUrl: basePath || "/" })}>Sign out</button></main>;
  if (path === "/onboarding" || (!account.onboardingComplete && path !== "/profile")) {
    return <div className="layout"><aside><Brand /><div className="side-caption">YOUR DAILY CATCH</div><div className="side-bottom"><strong>Private by design</strong><p>Your choices stay with your account.</p></div></aside><Onboarding account={account} setAccount={setAccount} profile={profile} setProfile={setProfile} email={account.email} imageUrl={user.imageUrl || account.imageUrl} imageError={imageError} onImageUpload={uploadImage} imageBusy={imageBusy} /></div>;
  }
  if (path === "/profile") return <div className="layout">
     <Sidebar page={page} account={account} choose={choose} signOut={signOut} onMembershipChange={updateDemoMembership} upgradeRequest={upgradeRequest} />
     <div><Onboarding account={account} setAccount={setAccount} profile={profile} setProfile={setProfile} email={account.email} imageUrl={user.imageUrl || account.imageUrl} imageError={imageError} onImageUpload={uploadImage} imageBusy={imageBusy} isProfile onMembershipChange={updateDemoMembership} /></div>
  </div>;

  const sidebar = <Sidebar page={page} account={account} choose={choose} signOut={signOut} onMembershipChange={updateDemoMembership} upgradeRequest={upgradeRequest} />;
  if (page === "Stylist") return <div className="layout">{sidebar}<main>
    <header><span>THE DAILY EDIT / STYLIST</span><span className="pill">{account.membership} · CAD</span></header>
    {feedError && <p className="error-box" role="alert">{feedError}</p>}
    {account.membership === "Premium" ? <StylistPage products={trialItems} savedIds={account.saved} onSave={saveItem} />
      : <section><h1>Your personal Stylist.</h1><p className="subtitle">Create outfits from your daily finds with Premium demo membership.</p>
        <button className="primary" type="button" style={{ marginTop: 20 }} onClick={() => setUpgradeRequest(value => value + 1)}>Upgrade to Premium</button></section>}
  </main></div>;

  const sellerMap = new Map(demoCatalog.filter(product => product.sellerId && product.sellerName).map(product =>
    [product.sellerId!, { id: product.sellerId!, name: product.sellerName!, isDemo: true }]));
  const favouriteSellers = [...sellerMap.values()].filter(seller => account.saved.includes(`seller:${seller.id}`));
  const secondhandCard = (product: Product) => <ProductCard key={product.id} product={product} synthetic
    saved={account.saved.includes(product.id)} feedback={account.feedback[product.id]}
    onSave={() => saveItem(product.id)} onFeedback={value => respond(product.id, value)}
    sellerFavorite={account.saved.includes(`seller:${product.sellerId}`)} onSellerOpen={openSeller} onSellerFavorite={favoriteSeller} />;
  if (page === "Seller") {
    const sellerId = path.slice("/sellers/".length), seller = sellerMap.get(sellerId);
    const products = demoCatalog.filter(product => product.sellerId === sellerId);
    return <div className="layout">{sidebar}<main>
      <header><span>THE DAILY EDIT / SELLER</span><span className="pill">Demo seller</span></header>
      <button className="inline-link seller-back" type="button" onClick={() => choose("/dashboard")}>Back to Discover</button>
      {catalogLoading ? <div className="skeleton" role="status" aria-label="Loading seller" />
        : seller ? <><div className="seller-profile-heading"><SellerAvatar name={seller.name} /><div><h1>{seller.name}</h1><p className="subtitle">Fictional seller · {products.length} secondhand listings</p></div></div>
          <div className="seller-profile-favorite"><SellerByline sellerId={seller.id} name={seller.name} favorite={account.saved.includes(`seller:${seller.id}`)} onOpen={openSeller} onFavorite={favoriteSeller} /></div>
          <p className="section-note">This is the seller’s full demo catalog, separate from your personalized daily drop. Seller identities and source posting times are simulated.</p>
          {feedError && <p className="error-box" role="alert">{feedError}</p>}
          <section className="products" aria-label={`${seller.name} listings`}>{products.map(secondhandCard)}</section></>
          : <div className="empty"><strong>{catalogError ? "The seller catalog couldn’t be loaded." : "Seller not found."}</strong><p>{catalogError || "Choose a seller from Discover or Favourites."}</p>{catalogError && <button type="button" className="secondary" onClick={() => window.location.reload()}>Retry</button>}</div>}
    </main></div>;
  }

  const unknownCondition = (product: Product) => !product.condition || ["unknown", "unverified"].includes(product.condition.toLowerCase());
  const matches = (product: Product) =>
    (category === "All" || product.category === category) &&
    (condition === "All" || (condition === "Unknown" ? unknownCondition(product) : product.condition === condition)) &&
    `${product.title} ${product.brand} ${product.style}`.toLowerCase().includes(search.toLowerCase());
  const matchesTrial = (product: Product) =>
    (category === "All" || product.category === category) &&
    (condition === "All" || (condition === "Unknown" ? unknownCondition(product) : product.condition === condition)) &&
    `${product.title} ${product.brand} ${product.style}`.toLowerCase().includes(search.toLowerCase());
  const trialShown = trialItems.filter(matchesTrial);
  const discoverShown = liveItems.filter(matches);
  const previewShown = previews.filter(matches);
  const browseVerifiedShown = liveItems.filter(matches);
  const browsePreviewShown = previews.filter(matches);
  const browseDemoShown = demoCatalog.filter(matches);
  const savedProducts = [...liveCatalog, ...demoCatalog, ...trialItems].map(product => ({
    ...product,
    synthetic: product.synthetic === true || demoCatalog.some(demo => demo.id === product.id),
  })).filter((product, index, all) => account.saved.includes(product.id) && all.findIndex(item => item.id === product.id) === index);
  const savedShown = savedProducts.filter(matches);
  return <div className="layout">
    {sidebar}
    <main>
      <header><span>THE DAILY EDIT / {page.toUpperCase()}</span><span className="pill">{account.membership} · CAD</span></header>
      <h1>{page === "Discover" ? "Discover your next find." : page === "Favourites" ? "Your favourites." : page === "Browse catalog" ? "Explore fashion finds." : "Make it yours."}</h1>
      <p className="subtitle">{page === "Discover" ? "A curation of new finds in unique places. Cultured to your taste." : page === "Favourites" ? "Your favourite sellers and finds, saved to your account." : "Review your current live edit alongside a separate fictional demo catalog."}</p>
      {page === "Discover" && <div className="summary"><div><strong>{loading ? "…" : `${trialItems.length} / ${account.membership === "Premium" ? 150 : 5}`}</strong><small>Daily secondhand trial · {account.membership}</small></div><div><strong>CAD {profile.maxBudget}</strong><small>Maximum per item · live market check</small></div><div><strong>CAD {profile.budget}</strong><small>Flexible budget guide</small></div><button className="primary" onClick={() => choose("/profile")}>Edit My Profile</button></div>}
      {page === "Discover" && limitations.length > 0 && <div className="notice"><strong>About this demo</strong><ul>{limitations.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>}
       {page === "Discover" && <div className="live-status"><AlbertaDropTimer /></div>}
       {(page === "Browse catalog" || page === "Favourites") && catalogError && <p className="error-box" role="alert">{catalogError} <button className="inline-link" onClick={refreshFeed}>Retry demo catalog</button></p>}
      {feedError && <p className="error-box" role="alert">{feedError} <button className="inline-link" onClick={loadDiscover}>Reload saved selection</button></p>}
      {page === "Favourites" && <section className="favourite-sellers-section" aria-labelledby="favourite-sellers-heading">
        <h2 id="favourite-sellers-heading">Favourite sellers</h2>
        {catalogLoading ? <p role="status">Loading your sellers…</p> : favouriteSellers.length
          ? <div className="favourite-sellers">{favouriteSellers.map(seller => <SellerFavoriteCard key={seller.id} seller={seller} onOpen={openSeller} onFavorite={favoriteSeller} />)}</div>
          : <p className="section-note">Tap the heart beside a seller’s name to keep them here.</p>}
        <h2 className="favourite-items-heading">Favourite items</h2>
      </section>}
      {(page === "Discover" || page === "Browse catalog" || page === "Favourites") && <div className="filters">
        <input aria-label="Search products" placeholder="Search products or styles…" value={search} onChange={e => setSearch(e.target.value)} />
        <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}>{["All", ...categories].map(value => <option key={value}>{value}</option>)}</select>
        <div className="chips">{["All", "New", "Secondhand", "Unknown"].map(value => <button type="button" key={value} aria-pressed={condition === value} className={condition === value ? "selected" : ""} onClick={() => setCondition(value)}>{value}</button>)}</div>
        {page === "Browse catalog" && <button className="secondary" type="button" onClick={() => { setBrowseTab(browseTab === "live" ? "demo" : "live"); setCondition("All"); }}>{browseTab === "live" ? "View fictional demo catalog" : "View live results"}</button>}
         {page === "Browse catalog" && <button className="secondary" type="button" onClick={refreshFeed} disabled={catalogLoading || loading}>{catalogLoading || loading ? "Loading…" : browseTab === "live" ? "Reload saved selection" : "Refresh demo catalog"}</button>}
      </div>}
      {page === "Browse catalog" && <div className="browse-mode"><strong>{browseTab === "live" ? "Live results" : "Fictional demo catalog"}</strong><span>{browseTab === "live" ? "Current search only; historical results are not added to this list." : "Illustrative fixtures only — not retailer offers."}</span></div>}
      {history.length > 0 && <button className="undo" onClick={undoFeedback}>Undo last feedback</button>}
      {page === "Discover" && loading ? <div className="skeleton" role="status" aria-label="Loading your live selection" /> :
        page === "Browse catalog" && catalogLoading && browseTab === "demo" ? <div className="skeleton" role="status" aria-label="Loading demo catalog" /> :
         page === "Discover" ? <div className="discovery-sections">
           <section className="result-section trial-section">
              <div className="section-heading"><div><h2>Today's Curated Finds</h2></div><span>{trialShown.length} of {account.membership === "Premium" ? 150 : 5}</span></div>
             <p className="section-note">A fictional trial selection to help you explore Upsight. Every item here is secondhand; these are not retailer offers. This selection is separate from live market results and does not use your live-search allowance.</p>
             {trialShown.length ? <section className="products" aria-label="Fictional secondhand daily trial">{trialShown.map(secondhandCard)}</section>
               : <div className="empty"><strong>No matching finds in today’s trial edit.</strong><p>Try adjusting filters. The daily secondhand selection remains separate from live market results.</p></div>}
           </section>
           <section className="result-section preview-section">
              <div className="section-heading">
                <div><h2>Online market results</h2></div>
                <div className="online-heading-meta">
                  <span className="online-result-count">{liveItems.length + previews.length} results · up to {limit}</span>
                  <OnlineRegenerationTimer regenerationAt={regenerationAt} regenerationStatus={regenerationStatus} />
                </div>
              </div>
             <p className="section-note">Online listings that match your profile.</p>
             <button className="primary" type="button" style={{ marginBottom: 16 }} onClick={generateListings} disabled={loading || generatingListings} aria-busy={generatingListings}>{generatingListings ? "Generating Listings…" : "Generate Listings"}</button>
             {discoverShown.length + previewShown.length ? <section className="products" aria-label="Live online-market results">
               {[...discoverShown, ...previewShown].map(product => <ProductCard key={product.id} product={product} saved={account.saved.includes(product.id)} feedback={account.feedback[product.id]} onSave={() => saveItem(product.id)} onFeedback={value => respond(product.id, value)} fetchedAt={fetchedAt} />)}
             </section> : <div className="empty discovery-empty"><strong>{feedError ? "Online results are unavailable right now." : fetchedAt ? "No matching online products in this edit." : "No online listings saved yet."}</strong><p>{fetchedAt ? "Try adjusting your filters. Your daily secondhand trial is still available above." : "Existing online listings appear here when available. Your daily secondhand trial remains separate; opening this page does not start a live search."}</p></div>}
           </section>
         </div> :
        page === "Browse catalog" ? browseTab === "live"
          ? browseVerifiedShown.length || browsePreviewShown.length ? <div className="discovery-sections">
            <section className="result-section"><div className="section-heading"><div><span className="eyebrow">LIVE ONLINE-MARKET RESULTS</span><h2>Market comparison</h2></div><span>{browseVerifiedShown.length + browsePreviewShown.length} results</span></div>
              <p className="section-note">Checked results and ambiguous-price previews appear together. Currency interpretations are estimates; tax and shipping are excluded.</p>
              <section className="products" aria-label="Live online-market results">{[...browseVerifiedShown, ...browsePreviewShown].map(product => <ProductCard key={product.id} product={product} saved={account.saved.includes(product.id)} feedback={account.feedback[product.id]} onSave={() => saveItem(product.id)} onFeedback={value => respond(product.id, value)} fetchedAt={fetchedAt} />)}</section>
            </section>
          </div>
            : <div className="empty"><strong>No current live results.</strong><p>Run a search from Discover. Browse shows only that current shortlist, not your historical catalog.</p><button className="secondary" onClick={() => choose("/dashboard")}>Go to Discover</button></div>
          : browseDemoShown.length ? <section className="products" aria-label="Fictional demo catalog">{browseDemoShown.map(secondhandCard)}</section>
            : <div className="empty"><strong>No matching demo products.</strong><p>Adjust the filters or refresh the fictional catalog.</p></div>
        : savedShown.length ? <section className="products" aria-label="Saved finds">{savedShown.map(product => product.synthetic ? secondhandCard(product) : <ProductCard key={product.id} product={product} saved feedback={account.feedback[product.id]} onSave={() => saveItem(product.id)} onFeedback={value => respond(product.id, value)} fetchedAt={product.updatedAt} />)}</section>
          : <div className="empty"><strong>No finds saved yet.</strong><p>Save a live result or a fictional demo item and it will be waiting here, with its source clearly labelled.</p></div>}
    </main>
  </div>;
}

function Sidebar({ page, account, choose, signOut, onMembershipChange, upgradeRequest = 0 }: { page: string; account: Account; choose: (value: string) => void; signOut: (options?: { redirectUrl?: string }) => Promise<void>; onMembershipChange: (membership: Account["membership"]) => Promise<boolean>; upgradeRequest?: number }) {
  const nav = [{ label: "Discover", path: "/dashboard", icon: "spark" as const }, { label: "Favourites", path: "/saved", icon: "heart" as const }, { label: "Stylist", path: "/stylist", icon: "spark" as const }, { label: "My Profile", path: "/profile", icon: "person" as const }];
  return <aside><Brand /><div className="side-caption">YOUR DAILY CATCH</div>
    <nav aria-label="Main navigation">{nav.map(item => <button key={item.path} className={page === item.label ? "nav active" : "nav"} onClick={() => choose(item.path)}><Icon name={item.icon} />{item.label}{item.label === "Favourites" && account.saved.length > 0 && <small>{account.saved.length}</small>}</button>)}</nav>
    <div className="side-bottom"><strong>{account.membership === "Free" ? "Free Membership" : "Premium membership · demo"}</strong>{account.membership === "Premium" && <p>Premium demo · up to 150 daily secondhand finds.</p>}<DemoMembershipControl membership={account.membership} onMembershipChange={onMembershipChange} placement="sidebar" openRequest={upgradeRequest} /><button onClick={() => signOut({ redirectUrl: basePath || "/" })}>Sign out</button><small>Private account · CAD</small></div>
  </aside>;
}

function HomeRedirect() { return <Landing />; }

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return <ClerkProvider publishableKey={clerkPubKey} proxyUrl={clerkProxyUrl} appearance={clerkAppearance as never} signInUrl={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`}
    localization={{ signIn: { start: { title: "Welcome back", subtitle: "Sign in to your Upsight account" } }, signUp: { start: { title: "Create your account", subtitle: "Start your personal fashion edit" } } }}
    routerPush={to => setLocation(stripBase(to))} routerReplace={to => setLocation(stripBase(to), { replace: true })}>
    <Switch>
      <Route path="/" component={HomeRedirect} />
      <Route path="/sign-in/*?" component={() => <AuthFrame kind="sign-in" />} />
      <Route path="/sign-up/*?" component={() => <AuthFrame kind="sign-up" />} />
      <Route path="/onboarding" component={Portal} />
      <Route path="/dashboard" component={Portal} />
      <Route path="/browse" component={() => <Redirect to="/dashboard" />} />
      <Route path="/saved" component={Portal} />
      <Route path="/favourites" component={Portal} />
      <Route path="/sellers/:id" component={Portal} />
      <Route path="/stylist" component={Portal} />
      <Route path="/profile" component={Portal} />
      <Route><Redirect to="/" /></Route>
    </Switch>
  </ClerkProvider>;
}

function App() {
  return <WouterRouter base={basePath}><ClerkProviderWithRoutes /></WouterRouter>;
}

createRoot(document.getElementById("root")!).render(<App />);
