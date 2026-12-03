import { useEffect, useState } from "react";
import { api } from "./api";
import ProductArt from "./ProductArt";
import type { Product, StylistResponse } from "./types";
import "./stylist.css";

type StylistPageProps = {
  products: Product[];
  savedIds: string[];
  onSave: (id: string) => Promise<void>;
};

function cadPrice(product: Product): string {
  const amount = product.priceCheck?.cadAmount
    ?? (product.currency && product.currency.toUpperCase() !== "CAD" ? null : product.price);
  if (amount == null || !Number.isFinite(amount)) return "Price not listed";
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 2,
  }).format(amount);
}

function generatedLabel(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function StylistPage({ products, savedIds, onSave }: StylistPageProps) {
  const [response, setResponse] = useState<StylistResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [generateError, setGenerateError] = useState("");
  const [generating, setGenerating] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [savingIds, setSavingIds] = useState<Set<string>>(() => new Set());
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    api.stylist()
      .then((data) => {
        if (active) setResponse(data);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "The Stylist could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  async function generateOutfits() {
    if (!response?.canGenerate || products.length < 2 || generating) return;
    setGenerating(true);
    setGenerateError("");
    try {
      const next = await api.generateStylist();
      setResponse(next);
    } catch (error) {
      setGenerateError(error instanceof Error ? error.message : "The Stylist could not create outfits.");
    } finally {
      setGenerating(false);
    }
  }

  async function toggleSave(id: string) {
    if (savingIds.has(id)) return;
    setSavingIds((current) => new Set(current).add(id));
    setSaveErrors((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    try {
      await onSave(id);
    } catch (error) {
      setSaveErrors((current) => ({
        ...current,
        [id]: error instanceof Error ? error.message : "This find could not be saved.",
      }));
    } finally {
      setSavingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }

  const insufficientItems = products.length < 2;
  const createdAt = generatedLabel(response?.generatedAt ?? null);

  return (
    <section className="stylist-page" aria-labelledby="stylist-title">
      <div className="stylist-intro">
        <span className="stylist-kicker">Premium · Your daily edit</span>
        <h1 id="stylist-title">The Stylist</h1>
        <p>Explore outfit combinations made from finds in your current daily drop.</p>
      </div>

      <div className="stylist-demo-note">
        <strong>Demo</strong>
        <span>Outfits use fictional secondhand products from your current daily drops.</span>
      </div>

      <div className="stylist-control">
        <div className="stylist-control-copy">
          <strong>Made from today’s finds</strong>
          <p>Generate fresh outfit ideas from the pieces currently in your daily drops.</p>
        </div>
        <div>
          <button
            className="primary stylist-generate"
            type="button"
            onClick={generateOutfits}
            disabled={loading || generating || !response?.canGenerate || insufficientItems}
            aria-busy={generating}
          >
            {generating ? "Styling your finds…" : "Generate Outfits"}
          </button>
          {!loading && (
            <span className="stylist-generate-state">
              {insufficientItems
                ? "At least two daily finds are needed."
                : response?.canGenerate
                  ? response.allowanceMessage || "Premium daily outfit generation"
                  : response?.allowanceMessage || "Generation is not available right now."}
            </span>
          )}
        </div>
      </div>

      {loadError && (
        <div className="error-box stylist-error" role="alert">
          <strong>Outfits couldn’t load.</strong> {loadError}
          <div className="stylist-error-actions">
            <span>Retry the Stylist service to load your saved results.</span>
            <button className="secondary" type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
              Retry
            </button>
          </div>
        </div>
      )}

      {generateError && (
        <div className="error-box stylist-error" role="alert">
          <strong>Generation didn’t finish.</strong> {generateError}
          <div className="stylist-error-actions">
            <span>Your existing outfit results have been kept.</span>
            <button className="secondary" type="button" onClick={generateOutfits} disabled={generating || !response?.canGenerate || insufficientItems}>
              {generating ? "Trying again…" : "Try again"}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="stylist-loading" role="status" aria-label="Loading saved Stylist outfits">
          <div className="stylist-skeleton" />
          <div className="stylist-skeleton" />
        </div>
      ) : loadError ? null : response && response.outfits.length > 0 ? (
        <div className="stylist-outfits">
          <div className="stylist-results-heading">
            <div>
              <h2>Your outfit ideas</h2>
              <p>{response.cached ? "Saved results from your latest Stylist session." : "A fresh edit from the finds in your daily drops."}</p>
            </div>
            <div className="stylist-results-meta">
              {response.source === "ready-made" && <span className="stylist-source-note">Ready-made suggestions</span>}
              {createdAt && <span className="stylist-generated-at">Updated {createdAt}</span>}
            </div>
          </div>

          {response.outfits.map((outfit, index) => {
            const outfitProducts = outfit.productIds
              .map((id) => products.find((product) => product.id === id))
              .filter((product): product is Product => Boolean(product));
            const missingCount = outfit.productIds.length - outfitProducts.length;

            return (
              <article className="stylist-outfit" key={`${outfit.title}-${index}`}>
                <div className="stylist-outfit-heading">
                  <span className="stylist-outfit-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{outfit.title}</h3>
                    <p>{outfit.explanation}</p>
                  </div>
                </div>

                {outfitProducts.length > 0 ? (
                  <div className="stylist-products">
                    {outfitProducts.map((product) => {
                      const isSaved = savedIds.includes(product.id);
                      const isSaving = savingIds.has(product.id);
                      const price = cadPrice(product);
                      return (
                        <div className="stylist-product" key={product.id}>
                          <div className="stylist-product-art">
                            <ProductArt p={product} />
                            <button
                              className="stylist-heart"
                              type="button"
                              aria-label={isSaved ? `Remove ${product.title} from saved finds` : `Save ${product.title}`}
                              aria-pressed={isSaved}
                              aria-busy={isSaving}
                              disabled={isSaving}
                              onClick={() => void toggleSave(product.id)}
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M20.8 8.8c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z" />
                              </svg>
                            </button>
                          </div>
                          <div className="stylist-product-info">
                            <span className="stylist-product-brand">{product.brand || product.category}</span>
                            <h4>{product.title}</h4>
                            <span className={`stylist-product-price${price === "Price not listed" ? " stylist-product-price--missing" : ""}`}>
                              {price}
                            </span>
                            {saveErrors[product.id] && <span className="stylist-save-error" role="status">{saveErrors[product.id]}</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="stylist-missing-items">The source pieces for this look aren’t in today’s drops, so there are no product cards to show.</p>
                )}
                {missingCount > 0 && outfitProducts.length > 0 && (
                  <p className="stylist-missing-items">
                    {missingCount === 1 ? "One source piece" : `${missingCount} source pieces`} from this outfit {missingCount === 1 ? "is" : "are"} no longer in today’s drops.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="stylist-empty">
          <div className="stylist-empty-mark" aria-hidden="true" />
          <h2>{insufficientItems ? "Waiting on more daily finds" : "No saved outfits yet"}</h2>
          <p>
            {insufficientItems
              ? "Your current drop needs at least two matching items. Adjust your profile preferences to broaden the selection."
              : response?.canGenerate
                ? "Your Stylist results will appear here after you choose Generate Outfits."
                : response?.allowanceMessage || "There are no outfit results to show right now."}
          </p>
          {insufficientItems && (
            <p>Once your daily drop has more pieces, come back here to make an outfit from what’s actually available.</p>
          )}
        </div>
      )}
    </section>
  );
}
