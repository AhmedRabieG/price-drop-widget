# Price Drop Widget — Demo Server + Userscript (How to run/build/test)

This repo contains:

- **A Node/Express demo server** (`server/index.js`)
- **A Tampermonkey userscript** (`userscript/price-drop-injector.user.js`) that injects a floating widget on **Amazon + eBay** product pages (Arabic/English + RTL/LTR)

---

## How to Run (Local)

From the project root:

```bash
npm install
node server/index.js
```

Server URL:

```text
http://localhost:3000
```

---

## Test on Amazon (Userscript) — Public URL via Serveo

Amazon/eBay pages cannot call your `localhost` directly from another machine. For a demo, expose your local server using a tunnel.

### 1) Start the server locally

```bash
node server/index.js
```

### 2) Create a public tunnel with Serveo

Run:

```bash
ssh -R 80:localhost:3000 serveo.net
```

Serveo will print a public URL (for example `https://xxxx.serveousercontent.com`).

### 3) Update the userscript `API_BASE`

In `userscript/price-drop-injector.user.js`, set:

- `API_BASE = "<YOUR_SERVEO_URL>"`

### 4) Test on Amazon

- Open an Amazon product page (example pattern: `https://www.amazon.eg/dp/<ASIN>`)
- The floating widget should appear
- Subscribe/unsubscribe should hit your public tunnel URL

---

## How to Test (API)

### Subscribe

```bash
curl -X POST http://localhost:3000/subscribe-price-drop \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","product":{"name":"Test","price":"99","url":"http://example.com"}}'
```

### Unsubscribe

```bash
curl -X DELETE http://localhost:3000/unsubscribe-price-drop \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","productUrl":"http://example.com"}'
```

Notes:

- Server subscription storage is **in-memory for demo** (restart clears it).

---

## Embed Instructions

### Direct embed page

Open:

```text
http://localhost:3000/embed/price-drop.html?title=Test%20Product&price=99&url=https%3A%2F%2Fexample.com
```

Query params:

- **`title`**: product title (string)
- **`price`**: price text (string)
- **`url`**: product URL (string)
- **`apiBase`** (optional): override the API base used by the embed page

### Embed via iframe

```html
<iframe
  src="http://localhost:3000/embed/price-drop.html?title=Product+Name&price=%24199&url=https%3A%2F%2Fexample.com%2Fproduct"
  style="width:100%; height:180px; border:none; border-radius:10px;"
  title="Price Drop Notification"
></iframe>
```

---

## CORS Notes

The server replies with:

- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS`

Why:

- The userscript runs on `amazon.*` / `ebay.*` but calls your API on another origin (localhost/tunnel), so without CORS the browser will block requests.

---

## How to Build (Optional)

If you modify the widget bundle, ensure the server serves the updated file at:

```text
GET /assets/price-drop-widget.min.js
```

This project currently serves the JS from `widget/dist/widget.umd.js` if it exists, otherwise it falls back to `server/assets/price-drop-widget.min.js`.

---

## Artifacts (Deliverables)

Artifacts live under `artifacts/`.

### Bundle size proof (gzip)

Generate:

```bash
npm run bundle-size
```

Output:

- `artifacts/bundle-size.json`

### Network waterfall + Lighthouse

See:

- `artifacts/README.md`