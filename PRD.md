# Upsight — Product Requirements Document

**Course:** ENTI 333 — Fall 2026, Lab 4  
**Document version:** 1.1 | **Date:** October 29, 2026  
**Status:** Proposed MVP; research-backed design, not a launched or validated product  
**Platform:** Replit-hosted responsive web application  
**Initial market:** Canada; CAD pricing  

## 1. Executive summary

**Upsight** is a personalized fashion-deal discovery website that learns a shopper's preferences through natural-language conversations and explicit feedback. Once daily, it evaluates fashion offers from authorized product feeds, ranks relevant offers, and shows an explainable selection in a personal dashboard. Users can also track specific desired items or categories. The free tier shows up to **5 qualifying recommendations per daily epoch**; Premium shows up to **25**. Neither tier fills unused slots with low-quality offers.

**Core hypothesis (unvalidated):** Users will find an AI-ranked, feedback-driven shortlist more relevant and less time-consuming than a conventional list sorted by discount percentage. The MVP tests this claim; it does not assume AI is automatically superior.

**Decision principle:** Recommend fewer items rather than fill slots with irrelevant or unsubstantiated offers. A discount claim is not a verified saving.

**Long-term vision:** Expand from apparel, footwear, and accessories to more consumer categories and, where authorized, secondhand marketplace discovery. Automated monitoring of Kijiji and Facebook Marketplace is **not** a launch dependency.

## 2. Problem, users, and jobs to be done

**Problem:** Shoppers must browse multiple stores, interpret promotional prices, check sizes, and filter products that do not fit their tastes. Ordinary alerts can track a known item but may miss unexpected relevant offers. This problem is a product hypothesis requiring interviews and testing; no quantified Canadian market demand is claimed here.

**Primary launch persona (assumption):** Canadian online fashion shoppers, initially adults aged 18–35, comfortable describing their style and budget in text, who browse promotions at least monthly. This is a research recruitment hypothesis, not a verified demographic segment. The product's long-term audience can be broader.

**Job to be done:** “When I want to shop thoughtfully without constantly searching sales, help me discover items that fit my style, size, and budget, show why they match, and let me teach you what to avoid.”

**Secondary persona:** A bargain-conscious shopper tracking a particular garment or brand, who also wants serendipitous discoveries.

**Customer validation access:** Not yet established. Recruitment of 10–15 potential users is a prerequisite for assessing demand; lack of existing connections is an explicit risk.

### Persona and concrete use case (hypothetical, not interview evidence)

**Alex, a Canadian shopper:** Alex likes neutral streetwear, buys shoes occasionally, wears a specified shoe size, and prefers to stay below CAD 120 per item. Alex does not want to check multiple store sale pages every day. Onboarding records these constraints. The dashboard surfaces a qualifying pair of shoes, states the price and evidence status, and explains the style match. When Alex selects “Already own something similar,” the next epoch downranks near-duplicates without assuming Alex's size or identity from browsing behavior. The scenario illustrates intended functionality, not validated demand.

**Customer acquisition hypothesis:** Recruit the first 20–30 pilot users through campus communities, fashion-interest groups and personal referrals, subject to community rules and consent. Track invite-to-signup, onboarding completion, seven-day return and user-confirmed relevance. No acquisition cost or channel performance is claimed until measured.

## 3. Product positioning and competitive analysis

**Positioning:** “A daily fashion-deal shortlist that explains its matches and improves when you tell it what you actually want.”

| Alternative | Verified functionality | Proposed Upsight differentiation | Risk |
|---|---|---|---|
| Lyst | Personalized fashion recommendations, saved sizes, price alerts, and AI-powered natural-language search [1][2] | Persistent, *explicitly editable* preference memory with a visible explanation of feedback-driven changes and a capped daily digest | Lyst already offers substantial AI personalization; advantage must be demonstrated experimentally |
| Retailer newsletters and sale pages | Direct retailer promotions (general category description, not a feature audit) | Cross-retailer ranking based on individual preferences | Retailers have better first-party inventory data |
| Kijiji / Facebook Marketplace | Peer-to-peer secondhand listings [3][4] | Potential future comparison of new and used options | Automated collection requires authorization; listing quality and safety vary |

**Do not claim:** First AI fashion search, guaranteed lowest prices, access to every retailer, or proven superior recommendations. Lyst's own documentation confirms natural-language AI search and personalization [2].

## 4. Goals, non-goals, and scope

### MVP goals
1. Let a new user build and edit a structured fashion preference profile through natural-language onboarding.
2. Import a small permitted fashion catalog daily and retain source and freshness metadata.
3. Generate ranked recommendations for known interests and unexpected but plausible discoveries.
4. Explain each recommendation with factual product attributes and clearly marked inferences.
5. Capture feedback and measurably update future ranking.
6. Enforce free and premium daily quotas without sacrificing relevance.

### Non-goals at launch
- Purchases, checkout, seller messaging, autonomous spending, or real-time stock guarantees.
- Universal internet crawling, unauthorized marketplace scraping, or guaranteed price-history accuracy.
- Mobile native apps, image-based style analysis, email/push alerts, and automated subscription billing.
- AI training from scratch; use a hosted language-model API for extraction and explanation.

### Phased scope
| Phase | Deliverable | Release gate |
|---|---|---|
| MVP / Lab prototype | Auth, onboarding, profile editor, authorized/sample feed import, daily epoch, ranking, dashboard, feedback, simulated plan limits | All P0 acceptance tests pass |
| Pilot | One or more approved live feeds; usability and recommendation experiment | Permission and reliable data confirmed |
| Later | Payments, faster alerts, more sources, approved classifieds integration | Evidence of demand and viable costs |

## 5. Core user journeys

**Journey A — onboarding:** Sign up → consent to storing preferences → describe styles, sizes, categories, budget, dislikes and brands → AI proposes a structured summary → user corrects and saves it → initial shortlist appears from current catalog.

**Journey B — discovery:** Open dashboard → see up to plan quota of fresh eligible deals → each card shows image, retailer, CAD price, discount only if substantiated, size availability if provided, last-updated timestamp, match explanation, and source link → open retailer page to verify before purchase.

**Journey C — feedback:** Mark “Interested,” “Not my style,” “Wrong size,” “Too expensive,” or add free-text feedback → system confirms proposed profile change or adjusts preference weights → subsequent rankings reflect the change. Users can undo edits.

**Journey D — targeted tracking:** User says “Look for black waterproof boots under CAD 150” → system records an explicit watch preference → relevant catalog matches are prioritized in future epochs, subject to relevance and quota.

**Journey E — classifieds (limited MVP):** User pastes a Kijiji or Marketplace listing URL and manually enters listing details where automatic retrieval is not permitted → Upsight assesses stated fit and price against user preferences, labels unverified details, and links back to the original listing. No automated fetching or copying without authorization.

## 6. Functional requirements

| ID | Priority | Requirement | Acceptance criterion |
|---|---|---|---|
| FR-01 | P0 | Account sign-up/sign-in and per-user access controls | One account cannot read or modify another's profile or feedback |
| FR-02 | P0 | Text onboarding extracts style, category, sizes, budget, brand preferences, dislikes | User can review, correct, and save structured fields; unknowns remain unknown |
| FR-03 | P0 | Profile editor and conversational update | User can change or remove any saved preference; update is visible after refresh |
| FR-04 | P0 | Product feed ingestion | Import valid CSV/JSON sample or approved feed; reject invalid records; deduplicate by source and item ID |
| FR-05 | P0 | Scheduled daily epoch | Once daily, log import and ranking run; retries do not duplicate recommendations |
| FR-06 | P0 | Eligibility filtering | Exclude unsupported currency, known unavailable sizes, expired offers, blocked brands and products over hard budget caps |
| FR-07 | P0 | Personal ranking | Sort eligible offers by documented scoring rules; include tracked and discovery candidates |
| FR-08 | P0 | Recommendation explanations | Each card cites product attributes and user preferences; no invented material, stock, or savings claims |
| FR-09 | P0 | Feedback loop | At least one future ranking changes in a controlled test after relevant feedback; edits are reversible |
| FR-10 | P0 | Dashboard | Show up to 5 Free / 25 Premium qualifying distinct offers per daily epoch; no filler when fewer qualify |
| FR-11 | P0 | Source transparency | Display source, source timestamp, link, and “verify price/availability at retailer” notice |
| FR-12 | P1 | User-supplied classifieds evaluation | Accept manual listing details and source URL, show “unverified listing,” no prohibited automated retrieval |
| FR-13 | P1 | Admin diagnostics | Show last import/epoch success, failures, and eligible catalog counts without exposing private profiles |
| FR-14 | P1 | Plan management | Prototype can simulate plan entitlement; production upgrade requires payment integration and confirmation |
| FR-15 | P1 | Data export/deletion | User can export and delete profile and feedback, with deletion reflected in database |
| FR-16 | P0 | Deal-evidence classification | Every offer shows one of: price-history supported, retailer reference-price only, or no verifiable comparison; unsupported claims never display a verified-savings label |
| FR-17 | P0 | Cold-start behavior | Before feedback exists, rank from user-confirmed profile fields; ask for missing hard constraints; provide a useful empty-state if no matches |
| FR-18 | P0 | Ranking trace and abstention | Store the non-sensitive eligibility decisions and score components; when facts are missing, mark them unknown rather than generating a claim |
| FR-19 | P1 | Recommendation quality controls | Limit near-duplicates and repeat brands; support “not interested” and “already own this”; user can inspect or undo preference changes |

**Ranking design (proposed, adjustable):** Hard eligibility gates first. Score eligible products using preference match (40%), category/brand interest (20%), value evidence (20%), discovery novelty (10%), and freshness (10%). Explicit dislikes or size incompatibility override soft scores. Treat unknown sizes as “unverified,” not “fits.” Apply a minimum score threshold, deduplicate near-identical products, and cap repeated brands. A separate baseline uses only category, budget and discount for evaluation.

**Feedback mechanism:** Map structured feedback to profile weights and explicit exclusions. Free-text input is parsed into *proposed* structured changes; high-impact edits require confirmation. Log changes for transparency. Do not silently infer sensitive personal characteristics.

**Deal verification and evidence levels:** A retailer's “was” price is a claim, not proof of typical market price. Each product receives an evidence state: **(A) historical-price supported** when sufficient permitted, timestamped observations exist; **(B) retailer-claimed reduction** when only a reference price is supplied; or **(C) price comparison unavailable**. A is an optional later capability; the MVP must support B and C honestly. Show calculation and provenance only when supported; never manufacture a previous price, availability, or discount. The system can recommend a well-matched item without calling it a verified bargain.

**Cold start:** Parse initial free-text preferences into user-confirmed constraints and soft preferences. Ask a maximum of three targeted follow-up questions for essential missing information (for example category, budget and size); permit skipping. Unknown attributes remain unknown. Initially balance explicitly watched items with a small exploration share, then adjust weights based on feedback. No inferred personal trait becomes a hard exclusion without confirmation.

**Ranking safety tests:** A known incompatible size, excluded brand or price above a hard cap must never rank. Missing size must be labeled unverified. If fewer than five qualifying offers exist, Free shows fewer than five; Premium follows the same rule. A negative feedback event must downrank a relevant similar candidate in the next controlled run without overwriting an unrelated hard preference.

## 7. Data sources and classifieds feasibility

**Primary candidate:** Awin product feeds. Awin documents product names, descriptions, prices, images, product links, and sometimes fashion-specific size/colour data [5][6]. Access to individual advertiser feeds depends on program availability and relationships; neither a Canadian fashion catalog nor free unrestricted access is guaranteed [6].

**Fallback:** A clearly labeled, licensed or synthetic sample catalog for prototype and tests. This makes the assignment buildable even if publisher approval is delayed. Sample offers must never be presented as live deals.

**Kijiji:** Its terms prohibit robots, scrapers, or other automated collection without express written permission [3]. **Facebook Marketplace:** Meta states that automated collection without prior permission violates its terms [4]. Therefore **daily automated scanning of these sites is excluded** unless written authorization or an approved integration is obtained and its permitted uses are reviewed. No login automation, anti-bot evasion, or unofficial scraper dependency.

**Classifieds fallback:** User-submitted links plus manually provided descriptions, asking price, size, condition, city, and seller-provided evidence. Evaluate *apparent* fit; do not assert authenticity, seller reliability, or live availability. Any future automated secondhand integration requires permission, privacy review, source freshness checks, and separate tests.

## 8. Replit technical architecture

**Proposed stack (implementation choices, not Replit guarantees):** React + TypeScript frontend; Node.js/Express backend; PostgreSQL via a Replit-compatible managed database; server-side calls to a hosted LLM; scheduled import/ranking worker; authenticated sessions; secrets stored in deployment environment settings.

**Processing flow:**

```text
Authorized CSV/feed → validation → normalized Product table
                                     ↓
User text → LLM extraction → user-confirmed Preference table
                                     ↓
Daily scheduled job → eligibility filters → scoring → recommendation snapshots
                                     ↓
                              Web dashboard
                                     ↓
                         Feedback → preference updates
```

**Hosting:** Replit supports Scheduled Deployments for interval-based jobs [7]. Confirm current plan entitlements, database provisioning, deployment costs, scheduling limits, and available secrets management in the actual Replit account before implementation. A published web deployment and scheduled worker may be separate services. Do not depend on an always-running development session.

**Suggested schema:** `users(id, email, plan, created_at)`, `preferences(user_id, category, key, value, weight, updated_at)`, `products(id, source_id, source_item_id, title, brand, category, price_cad, reference_price_cad, sizes_json, image_url, product_url, last_seen_at, availability)`, `epochs(id, run_date, status, started_at, finished_at)`, `recommendations(id, user_id, epoch_id, product_id, score, explanation, rank)`, `feedback(id, user_id, product_id, type, text, created_at)`, `profile_changes(id, user_id, change_json, confirmed_at)`.

**API endpoints (illustrative):** `POST /auth/register`, `POST /onboarding/parse`, `GET/PATCH /profile`, `GET /recommendations`, `POST /feedback`, `POST /watch-interests`, `POST /admin/import`, `POST /internal/run-epoch` (job-authenticated), `POST /classifieds/evaluate-manual` (optional P1; spelling may be standardized during implementation).

**Architecture boundaries:** The language model interprets text and drafts explanations; deterministic code validates feeds, applies hard filters, computes plan limits and logs provenance. Treat feed descriptions and user-submitted listing text as untrusted data; never execute instructions embedded in them. Product links should be checked for allowed protocols and displayed as outbound retailer links, not fetched indiscriminately.

**Reliability:** Idempotent epoch keys (date + user), backoff on approved feed/API errors, rate limits, validation of outbound links, audit logs without unnecessary personal details, and graceful “no qualifying deals today” state.

## 9. Nonfunctional, privacy, and safety requirements

- **Security:** HTTPS, secure sessions, hashed passwords or managed authentication, least-privilege database access, no API keys in client code, rate limiting, input validation and authorization checks.
- **Privacy:** Explicit consent for preference storage; no collection of unnecessary sensitive attributes; user-visible profile changes; deletion/export; retention policy to be set before launch. Review applicable Canadian privacy obligations, including PIPEDA where relevant, with qualified advice before production.
- **Performance targets (proposed):** Dashboard initial content within 3 seconds at the 95th percentile on a representative test connection; recommendation query within 2 seconds for a pilot-sized catalog; daily epoch completed within a documented budget.
- **Accessibility:** Keyboard navigation, descriptive controls, accessible contrast, image alt text, mobile-responsive layout; target WCAG 2.2 AA where feasible.
- **Trust:** Affiliate disclosures if monetized, clear sponsored-placement labeling, no undisclosed commission-based manipulation of recommendation ranking, no guaranteed savings claims.
- **Used-listing caution:** Do not collect seller private contact information, impersonate buyers, or claim verification of listing authenticity.

### Low-fidelity dashboard wireframe (illustrative)

```text
+---------------------------------------------------------------+
| Upsight                    Today: 3 of up to 5 deals      |
| My profile [Edit]      Watched interests [Manage]             |
+---------------------------------------------------------------+
| Item: Black ankle boots       CAD 89      [View retailer]      |
| Match: neutral style; under your CAD 120 footwear budget      |
| Price evidence: retailer reference price only; not verified   |
| Size: unverified       Source updated: [timestamp]            |
| [Interested] [Not my style] [Already own] [Too expensive]      |
+---------------------------------------------------------------+
| No more qualifying matches today? We won't add filler.        |
+---------------------------------------------------------------+
```

Other required screens: (1) onboarding with editable structured summary and unknown fields, (2) profile/preferences history with undo, (3) recommendation empty/error states. This text wireframe is a design aid, not a working interface.

## 10. Business model and unit economics

**Freemium proposal (hypothesis):** Free: up to 5 qualifying daily recommendations. Premium: up to 25 qualifying daily recommendations. Both get the same ranking quality, text onboarding, feedback, and dashboard. Premium does **not** initially imply more frequent collection or guaranteed deals. Faster notifications are a possible later add-on, not part of this MVP.

**Illustrative price to test:** CAD 4.99/month; not an observed willingness-to-pay figure. Offer a free pilot and ask users whether 25 versus 5 recommendations creates enough incremental value. Test willingness to pay before building payments.

**Revenue assumptions:** `monthly subscription revenue = paying subscribers × subscription price`. Example only: 100 paying subscribers × CAD 4.99 = CAD 499 gross monthly subscription revenue, before taxes, processing fees, refunds, hosting, LLM costs, support and acquisition costs. No profitability claim follows from this example.

**Illustrative contribution model (assumptions, not forecasts):** At CAD 4.99 per Premium user per month and an *assumed* CAD 1.50 variable monthly cost per paid user, contribution before fixed costs is CAD 3.49/user. At 100 subscribers, that is CAD 499 gross revenue less CAD 150 assumed variable costs = CAD 349 contribution before fixed costs, taxes and acquisition. At 1,000 subscribers, the same assumptions yield CAD 3,490 contribution. If fixed monthly operating costs were hypothetically CAD 500, break-even would require `ceil(500 / 3.49) = 144` paying users **before** customer acquisition and tax; these inputs must be replaced with observed data. Conversion, churn, refunds, payment processing, and data-license fees can materially change the result.

**Premium value test:** Compare preference for 5 versus 25 eligible deals with alternatives such as better filtering or saved searches. Do not assume that greater volume creates greater value; measure whether extra recommendations are actually opened or saved. Avoid charging until the production billing and cancellation flows are implemented and tested.

**Cost drivers:** Feed licensing/access, scheduled compute, LLM token use, database, authentication, hosting, and customer acquisition. Control costs by parsing preferences only on edits, prefiltering products deterministically, caching scores where appropriate, and generating explanations only for selected recommendations.

**Affiliate revenue:** Possible secondary model if approved programs permit it; disclose commercial relationships and keep recommendation quality independent of commission. Do not assume affiliate approval.

**Business risks:** A higher recommendation quota may not motivate upgrades; customers may prefer fewer, better deals; feed limitations can reduce supply; established competitors can copy features; operating costs may exceed conversion revenue.

## 11. Validation plan and success metrics

**Discovery (before pilot):** Conduct 10–15 semi-structured interviews with Canadian fashion shoppers. Ask about last purchase, how they found it, existing alerts, unwanted recommendations, trust, and actual shopping habits. Avoid leading questions such as “Wouldn't you love AI deals?” Record interview notes and distinguish observed pain from speculation.

**Usability test:** Recruit 8–10 participants for onboarding, profile correction, and feedback tasks. Proposed success: ≥80% complete onboarding without assistance; median onboarding ≤5 minutes; ≥80% can explain why a recommendation appeared.

**Three-part AI evaluation:** (1) **Relevance**: blinded AI ranking versus a basic category/price baseline; (2) **Learning**: compare the same user's ranked results before and after several explicit feedback events, holding the candidate catalog constant; (3) **Explanation accuracy**: reviewers compare each stated reason against structured source fields and the confirmed user profile. Track unsupported claims and hard-filter violations as separate failure metrics. Set a target of **zero** hard-filter violations and **zero** fabricated source attributes in a curated acceptance-test set; these are test targets, not proven performance.

**Recommendation experiment:** With permission, ask 15–20 participants to rate anonymized lists from (A) a category/budget/discount baseline and (B) Upsight personalized ranking. Randomize presentation order. Primary metric: proportion of recommendations rated relevant (4 or 5 on a 5-point scale). **Proposed success threshold:** ≥15 percentage-point absolute improvement in relevance over baseline, with uncertainty reported; a small pilot is directional, not definitive proof. Secondary: saved-item rate, irrelevant-item rate, and preference-change impact.

**Funnel and economics measurement:** Instrument invite → registration → completed profile → first qualifying recommendation → feedback → seven-day return → Premium interest. Report numerator, denominator and sample size for each rate. Log average LLM tokens and compute cost per epoch and per active user. Define a maximum daily job budget and an alert for failed or unusually costly runs before pilot launch.

**Retention and commercial tests (proposed):** Seven-day return rate; percentage of epochs with at least one qualifying deal; feed freshness; number of meaningful feedback actions; and stated willingness to pay for 25 recommendations. Do not fabricate results. Pricing and quota are subject to revision if interviews show more recommendations are not valuable.

**North-star candidate:** Number of *user-confirmed relevant recommendations per active user per week*, not raw deal impressions or clicks.

## 12. Delivery plan, dependencies, and risks

| Week | Milestone | Evidence |
|---|---|---|
| 1 | User interviews, product wireframes, source-access investigation | Interview notes; permitted-source checklist |
| 2 | Authentication, profile model, conversational onboarding | Onboarding demo and test cases |
| 3 | Feed ingestion, normalization, scheduled job | Repeatable import; epoch log |
| 4 | Ranking, explanation, dashboard, free/premium quotas | Test catalog; ranking unit tests |
| 5 | Feedback loop, privacy controls, usability fixes | Before/after ranking test; user tasks |
| 6 | Pilot evaluation and PRD/MVP refinements | Metrics, failures, decisions, deployed demo |

**Dependencies:** Replit account features and budget; approved feed or sample data; LLM API credentials; testers; suitable authentication and database. All require confirmation.

| Risk | Likelihood / impact (qualitative estimate) | Mitigation |
|---|---|---|
| Retail feed approval unavailable | Medium / High | Synthetic/demo catalog; alternative approved provider |
| Recommendations too generic | High / High | Explicit feedback, baseline experiment, revise ranking |
| Free/Premium quotas poorly valued | Medium / High | Interview and price-test before billing |
| Inaccurate price/size information | High / Medium | Source timestamps, validation, retailer verification warning |
| LLM hallucinated attributes | Medium / High | Ground explanations in structured fields; tests; abstain on unknowns |
| Marketplace access restrictions | High / High | No scraping; manual listing review; authorized access only |
| Hosting/API costs exceed budget | Medium / Medium | Daily batching, cost caps, monitor tokens/jobs |
| User trust and privacy concerns | Medium / High | Consent, deletion, transparency, security review |

## 13. MVP release acceptance checklist

- [ ] A new user can create an account and complete text onboarding.
- [ ] Profile summary can be corrected and saved without fabricating unknown preferences.
- [ ] A valid approved/sample feed can be imported; duplicates and malformed records are handled.
- [ ] A daily scheduled epoch produces reproducible, idempotent recommendation snapshots.
- [ ] Budget, size, exclusions and minimum relevance thresholds are respected.
- [ ] Free users see no more than 5; simulated Premium users no more than 25 qualifying deals per epoch.
- [ ] A user receives fewer than the quota when insufficient eligible deals exist.
- [ ] Each card shows a grounded explanation, CAD price, source, freshness and destination link.
- [ ] A feedback action changes future ranking in a controlled test; users can correct or reverse profile edits.
- [ ] Accounts are isolated; secrets remain server-side; core mobile and keyboard tasks work.
- [ ] Classifieds are not automatically scraped; optional manual listing review is clearly marked unverified.
- [ ] Cold-start user with unknown size sees an honest unknown label, not a fabricated fit claim.
- [ ] Offers distinguish retailer-claimed reductions from historical-price-supported savings; absent evidence produces no discount claim.
- [ ] No recommendation violates hard budget, excluded brand or known size constraints in the acceptance-test catalog.
- [ ] Re-running the same epoch does not duplicate recommendations or consume an extra quota.
- [ ] A pilot compares personalized ranking with a non-AI baseline and reports actual results or explicitly states “not yet tested.”

### Operational decision gates

1. **Data gate:** If no approved feed is accessible, use the labeled sample catalog for the prototype and do not market live discovery.
2. **Quality gate:** If personalization does not improve relevance over baseline in the pilot, simplify the ranking and investigate onboarding and feedback rather than claiming superiority.
3. **Commercial gate:** If users prefer fewer recommendations or do not value the quota upgrade, revise Premium before adding payments.
4. **Classifieds gate:** No automated Kijiji/Marketplace ingestion without a confirmed authorized access route and a privacy/safety review.

## 14. Open decisions and evidence status

**Externally documented (sources below; recheck before production):** Awin supports structured product feeds but access varies [5][6]; Replit has scheduled deployments [7]; Lyst provides personalized fashion search and alerts [1][2]; Kijiji restricts unauthorized scraping [3]; Meta restricts unauthorized automated collection [4].

**Product decisions provided by project owner:** Canada; fashion; natural-language onboarding; dashboard; daily epochs; free 5 / Premium up to 25; hybrid conversational and feedback learning; targeted and proactive discovery.

**Assumptions to validate:** Customer acquisition channels, customer demand; value of explainable feedback; willingness to pay CAD 4.99; achievable feed coverage; relevance lift; costs; actual plan conversion; market size. No fabricated TAM, interviews, survey results or conversion rates are presented.

**Before production:** Confirm licensed feed availability, Replit plan pricing and service limits, legal/privacy requirements, payment-provider terms, and any written authorization for automated classifieds collection. If access cannot be secured, ship the feed-backed MVP without automated classifieds.

## 15. References (as cited in the original research draft; URLs should be rechecked before implementation)

[1] Lyst Help Center, “What can I do on the Lyst App?” https://help.lyst.com/hc/en-gb/articles/36133679317778-What-can-I-do-on-the-Lyst-App  
[2] Lyst, “AI-Powered Search FAQ.” https://www.lyst.com/help/ai-powered-search/  
[3] Kijiji, “Terms of Use,” mirrored on Kijiji Community Connect. https://community.kijiji.ca/tos?tl=es  
[4] Meta, “How We Combat Scraping.” https://about.fb.com/news/2021/04/how-we-combat-scraping/  
[5] Awin, “Product Feed Publisher Guide Overview.” https://help.awin.com/developers/docs/product-feed-publisher-guide-intro  
[6] Awin, “Product data feeds: Troubleshooting and FAQs.” https://success.awin.com/articles/en_US/Knowledge/Product-Data-Feed-FAQ  
[7] Replit, “Introducing Scheduled Deployments.” https://replit.com/blog/scheduled-deployments  

---

*This PRD specifies a proposed product. Its business assumptions, pricing, technical service entitlements and validation targets are explicitly provisional.*
