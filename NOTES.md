# NOTES — Userscript Compatibility (Amazon/eBay)

This file documents where the userscript works/fails and why.

---

## 1) Supported Sites / Pages

### Amazon ✅ Works
- **Product pages**:
  - `/dp/<ASIN>`
  - `/gp/product/<ASIN>`

### Amazon ❌ Skipped by design
- Non-product pages (home/search/category): no stable product title/price targets.

---

### eBay ✅ Works
- **Product pages**:
  - `/itm/<itemId>`

### eBay ❌ Skipped by design
- Non-product pages (search/category).

---

## 2) Why it sometimes fails (and what you see)

### A) `net::ERR_BLOCKED_BY_CLIENT`

- Cause: usually an ad-blocker / privacy extension blocking Amazon ad scripts.
- Impact: unrelated to the widget; safe to ignore.

### B) Missing / wrong price

- Cause: Amazon and eBay use multiple DOM layouts for price.
- Symptom: widget shows `Price not found` / `السعر غير متوفر`.
- Fix: update selectors in `getProductDetails()`.

### C) Dynamic pages / soft navigation

- Cause: Amazon/eBay sometimes update parts of the page without a full reload.
- Symptom: widget keeps old product data or doesn’t re-inject.
- Fix: add listeners for SPA navigation (e.g. `popstate`) + re-run `buildWidget()`.

---

## 3) CSP / Cross-Origin Notes

- The userscript runs on `amazon.*` / `ebay.*` but calls your API on another origin (localhost/tunnel).
- The server enables CORS (`Access-Control-Allow-Origin: *`) to allow the browser request.

---

## 4) Unsubscribe behavior

- The server keeps subscriptions in-memory (demo), keyed by `productUrl`.
- `DELETE /unsubscribe-price-drop` (or `POST`) removes an email for a product URL.
- Restarting the server clears the subscription map.