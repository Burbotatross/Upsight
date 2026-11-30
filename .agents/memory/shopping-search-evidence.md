---
name: Shopping search evidence
description: Live Serper Canadian shopping limitations and evidence requirements for product discovery.
---
Do not assume Serper Shopping responses match its published direct-retailer-link examples. Canadian pilot calls on 2026-11-29 returned Google shopping/search URLs and dollar prices without explicit CAD evidence; the second query returned forty results with neither direct retailer links nor explicit CAD prices. Each shopping call reported two credits used.

**Why:** Upsight's approved discovery scope forbids marketplace/search landing links and requires hard CAD budget filtering without invented product facts. A successful API response is not sufficient evidence that results satisfy these requirements.

**How to apply:** Validate current responses, currency evidence, and actual credit consumption before changing this integration. Canadian targeting alone is not proof of currency or delivery. The user explicitly approved the original Serper demonstrator with labelled Google Shopping links, then revised its presentation: the daily selection is entirely secondhand trial data, with online-market items separately below. For ambiguous dollar amounts, compare CAD and the USD-to-CAD equivalent against the maximum; only show “Unverified price” if the USD interpretation exceeds it. Passing both interpretations is not confirmation of currency. Standing product rules are in replit.md. This does not authorize paid credits or another product provider.
