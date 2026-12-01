import React, { useEffect, useState } from "react";

export type SellerBrief = {
  id: string;
  name: string;
  isDemo?: boolean;
};

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

function HeartMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
    <path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.7 4.7 0 0 1 8.8-2.1 4.7 4.7 0 0 1 8.8 2.1Z" />
  </svg>;
}

export function SellerAvatar({ name, small = false }: { name: string; small?: boolean }) {
  return <span className={`seller-avatar${small ? " seller-avatar-small" : ""}`} aria-hidden="true">{initials(name)}</span>;
}

export function DemoPostingAge({ postedAt }: { postedAt?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const epoch = postedAt ? Date.parse(postedAt) : NaN;
  if (!Number.isFinite(epoch)) return <span className="demo-posting-age">Posting age · demo</span>;
  const minutes = Math.max(0, Math.floor((now - epoch) / 60_000));
  const label = minutes < 1 ? "just now" : minutes < 60 ? `${minutes}m ago`
    : minutes < 1_440 ? `${Math.floor(minutes / 60)}h ago`
      : `${Math.floor(minutes / 1_440)}d ${Math.floor(minutes / 60) % 24}h ago`;
  return <time className="demo-posting-age" dateTime={postedAt} aria-label={`Fictional source listing posted ${label}`}>Posted {label} · demo</time>;
}

export function SellerByline({
  sellerId, name, favorite, onOpen, onFavorite,
}: {
  sellerId: string;
  name: string;
  favorite: boolean;
  onOpen: (sellerId: string) => void;
  onFavorite: (sellerId: string, favorite: boolean) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try { await onFavorite(sellerId, !favorite); } finally { setBusy(false); }
  };
  return <div className="seller-byline">
    <SellerAvatar name={name} small />
    <span className="seller-byline-text"><small>Demo seller</small>
      <button type="button" className="seller-name" onClick={() => onOpen(sellerId)}>{name}</button>
    </span>
    <button type="button" className="seller-heart" aria-label={favorite ? `Remove ${name} from Favourites` : `Add ${name} to Favourites`}
      aria-pressed={favorite} aria-busy={busy} disabled={busy} onClick={toggle}><HeartMark /></button>
  </div>;
}

export function SellerFavoriteCard({
  seller, onOpen, onFavorite,
}: {
  seller: SellerBrief;
  onOpen: (sellerId: string) => void;
  onFavorite: (sellerId: string, favorite: boolean) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    if (busy) return;
    setBusy(true);
    try { await onFavorite(seller.id, false); } finally { setBusy(false); }
  };
  return <article className="seller-favorite-card">
    <SellerAvatar name={seller.name} />
    <div className="seller-favorite-info">
      <small>Fictional demo seller</small>
      <button className="seller-name" type="button" onClick={() => onOpen(seller.id)}>{seller.name}</button>
      <span>Browse this seller’s secondhand listings</span>
    </div>
    <button type="button" className="seller-heart" aria-label={`Remove ${seller.name} from Favourites`}
      aria-pressed="true" aria-busy={busy} disabled={busy} onClick={remove}><HeartMark /></button>
  </article>;
}
