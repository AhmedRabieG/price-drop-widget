# Artifacts (Deliverables)

This folder contains (or will contain) evidence artifacts requested for delivery.

## 1) Bundle size proof (gzip)

Generate the report:

```bash
node tools/bundle-size.js
```

Output:

- `artifacts/bundle-size.json`

## 2) Network waterfall screenshot (POST + timing)

1. Start the server:

```bash
node server/index.js
```

2. Open demo page:

- `http://localhost:3000/` (or `/demo`)

3. Open DevTools:

- Network tab
- Enable **Preserve log**
- Filter: `subscribe-price-drop`

4. Trigger a subscription request (from embed page or userscript demo).

5. Take a screenshot showing:

- The `POST /subscribe-price-drop` request
- Timing (Waterfall) and total duration

Save as:

- `artifacts/network-waterfall.png`

## 3) Lighthouse report (demo page)

1. Open:

- `http://localhost:3000/` (or `/demo`)

2. DevTools → Lighthouse

3. Run:

- Mode: **Navigation**
- Categories: Performance + Accessibility + Best Practices + SEO

4. Export the report (HTML) or take a screenshot.

Save as either:

- `artifacts/lighthouse.html`
- `artifacts/lighthouse.png`

If the score is < 90, add a short note explaining why (typical causes: dev server, no caching, large JS, etc.).
