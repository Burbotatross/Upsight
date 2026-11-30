import type { Account, FeedbackValue, LocationOption, Profile } from "./types";
import { apiErrorMessage } from "./types";

async function request<T>(path: string, init: RequestInit = {}, fallback = "Something went wrong. Please try again."): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(apiErrorMessage(data, fallback));
    Object.assign(error, { status: response.status });
    throw error;
  }
  return data as T;
}

export const api = {
  discovery: () => request<import("./types").DiscoveryResponse>("/api/discovery"),
  searchDiscovery: () => request<import("./types").DiscoveryResponse>("/api/discovery/search", {
    method: "POST", body: JSON.stringify({}),
  }, "Live search is unavailable. Please try again."),
  me: () => request<Account>("/api/me", {}, "We couldn’t load your account. Refresh to try again."),
  saveProfile: (profile: Profile, step: number, options?: { complete?: boolean; consent?: boolean }) =>
    request<Account>("/api/me", { method: "PUT", body: JSON.stringify({ profile, step, ...options }) }, "Your changes couldn’t be saved."),
  setDemoMembership: (membership: "Premium" | "Free") =>
    request<Account>("/api/demo-membership", { method: "PUT", body: JSON.stringify({ membership, demoConsent: true }) }, "Your demo membership couldn’t be updated."),
  catalog: () => request<import("./types").Product[]>("/api/catalog", {}, "Catalog unavailable. Refresh to retry."),
  recommendations: () =>
    request<{ items: import("./types").Product[]; limit: number; mode: string; limitations: string[] }>("/api/recommendations", {
      method: "POST",
      body: JSON.stringify({}),
    }, "Recommendations unavailable. Refresh to retry."),
  saveItem: (id: string, saved: boolean) => request<{ saved: string[] }>(`/api/saved/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ saved }),
  }, "This find couldn’t be saved."),
   saveFeedback: (feedback: Record<string, FeedbackValue>) => request<{ feedback: Record<string, FeedbackValue>; canUndoFeedback: boolean }>("/api/feedback", {
    method: "PUT",
    body: JSON.stringify({ feedback }),
  }, "Your feedback couldn’t be saved."),
   undoFeedback: () => request<{ feedback: Record<string, FeedbackValue>; canUndoFeedback: boolean }>("/api/feedback/undo", {
     method: "POST", body: JSON.stringify({}),
   }, "Your feedback couldn’t be undone."),
  locations: (query: string) => request<{ locations: LocationOption[] }>(`/api/locations?q=${encodeURIComponent(query)}`, {}, "Location search is temporarily unavailable."),
  nearby: (latitude: number, longitude: number) => request<{ locations: LocationOption[] }>("/api/locations/nearby", {
    method: "POST",
    body: JSON.stringify({ latitude, longitude }),
  }, "Nearby locations are temporarily unavailable."),
  deleteAccount: () => request<{ success?: boolean }>("/api/me", { method: "DELETE", body: JSON.stringify({ confirmation: "DELETE" }) }, "Your account couldn’t be deleted."),
};
