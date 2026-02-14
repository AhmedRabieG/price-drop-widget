/**
 * server/index.js — Price Drop Notification API (Express.js)
 *
 * Run:
 *   npm install express compression
 *   node server/index.js
 */
"use strict";

const express     = require("express");
const compression = require("compression");
const path        = require("path");
const fs          = require("fs");

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── File paths ───────────────────────────────────────────
const DIST_DIR   = path.join(__dirname, "..", "widget", "dist");
const ASSETS_DIR = path.join(__dirname, "assets");
const EMBED_FILE = path.join(__dirname, "..", "embed", "price-drop.html");
const DEMO_FILE  = path.join(__dirname, "..", "demo", "index.html");

// ─── ANSI COLORS ──────────────────────────────────────────
const C = {
  reset: "\x1b[0m", bold: "\x1b[1m",
  green: "\x1b[32m", yellow: "\x1b[33m",
  red: "\x1b[31m",  cyan: "\x1b[36m",
  grey: "\x1b[90m",
};
const statusColor = s => s < 300 ? C.green : s < 400 ? C.cyan : s < 500 ? C.yellow : C.red;

function logger(method, pathname, status, ms) {
  console.log(
    `${C.grey}${new Date().toISOString()}${C.reset}  ` +
    `${C.bold}${method.padEnd(6)}${C.reset}` +
    `${pathname.padEnd(44)} ` +
    `${statusColor(status)}${status}${C.reset}  ` +
    `${C.cyan}${ms}ms${C.reset}`
  );
}

// ─── Simulation helpers ───────────────────────────────────
const EMAIL_RE     = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sleep        = ms => new Promise(r => setTimeout(r, ms));
const randomDelay  = ()  => 800 + Math.floor(Math.random() * 2000);
const validEmail   = e   => typeof e === "string" && EMAIL_RE.test(e.trim());
const alreadySub   = e   => typeof e === "string" && e.trim().startsWith("test+");
const fail500      = ()  => Math.random() < 0.1;

// ─── In-memory storage (for demo) ─────────────────────────
const subscriptions = new Map(); // key: productUrl, value: Set of emails

// ─── Middleware: Compression (Gzip/Brotli) ────────────────
app.use(compression());

// ─── Middleware: Body parsers ─────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Middleware: Global CORS ──────────────────────────────
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Max-Age", "86400");
    return res.sendStatus(204);
  }
  next();
});

// ─── Middleware: Request logger ───────────────────────────
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    logger(req.method, req.path, res.statusCode, Date.now() - start);
  });
  next();
});

// ─── Route: Subscribe ─────────────────────────────────────
app.post("/subscribe-price-drop", async (req, res) => {
  const email      = (req.body.email || "").trim();
  const productUrl = (req.body.product?.url || "").trim();

  await sleep(randomDelay());

  if (!validEmail(email)) {
    return res.status(400).json({ ok: false, error: "invalid_email" });
  }
  
  // Check if already subscribed
  if (subscriptions.has(productUrl) && subscriptions.get(productUrl).has(email)) {
    return res.status(409).json({ ok: false, error: "already_subscribed" });
  }
  
  if (alreadySub(email)) {
    return res.status(409).json({ ok: false, error: "already_subscribed" });
  }
  
  if (fail500()) {
    return res.status(500).json({ ok: false, error: "server_error" });
  }

  // Save subscription
  if (!subscriptions.has(productUrl)) {
    subscriptions.set(productUrl, new Set());
  }
  subscriptions.get(productUrl).add(email);

  console.log(`   ${C.grey}↳ subscribed${C.reset}  email=${C.cyan}${email}${C.reset} product=${C.grey}${productUrl.slice(0, 50)}...${C.reset}`);
  return res.json({ ok: true });
});

// ─── Route: Unsubscribe (DELETE method) ───────────────────
// ─── Route: Unsubscribe (DELETE method) ───────────────────
async function handleUnsubscribe(req, res) {
  const email      = (req.body.email || "").trim();
  const productUrl = (req.body.productUrl || "").trim();

  await sleep(randomDelay());

  if (!validEmail(email)) {
    return res.status(400).json({ ok: false, error: "invalid_email" });
  }

  if (!productUrl) {
    return res.status(400).json({ ok: false, error: "missing_product_url" });
  }

  if (fail500()) {
    return res.status(500).json({ ok: false, error: "server_error" });
  }

  // Remove subscription
  if (subscriptions.has(productUrl)) {
    const emails = subscriptions.get(productUrl);
    const wasSubscribed = emails.delete(email);
    
    if (emails.size === 0) {
      subscriptions.delete(productUrl);
    }

    if (wasSubscribed) {
      console.log(`   ${C.grey}↳ unsubscribed${C.reset}  email=${C.cyan}${email}${C.reset} product=${C.grey}${productUrl.slice(0, 50)}...${C.reset}`);
      return res.json({ ok: true, message: "Unsubscribed successfully" });
    } else {
      return res.status(404).json({ ok: false, error: "subscription_not_found" });
    }
  }

  return res.status(404).json({ ok: false, error: "subscription_not_found" });
}

// Support both POST and DELETE for compatibility
app.delete("/unsubscribe-price-drop", handleUnsubscribe);
app.post("/unsubscribe-price-drop", handleUnsubscribe);

// ─── Route: Widget JS ─────────────────────────────────────
app.get("/assets/price-drop-widget.min.js", (req, res) => {
  const fromDist   = path.join(DIST_DIR, "widget.umd.js");
  const fromAssets = path.join(ASSETS_DIR, "price-drop-widget.min.js");
  const filePath   = fs.existsSync(fromDist) ? fromDist : fromAssets;

  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.sendFile(filePath);
});

// ─── Route: Embed HTML ────────────────────────────────────
app.get("/embed/price-drop.html", (req, res) => {
  res.setHeader("Cache-Control", "no-cache");
  res.removeHeader("X-Frame-Options");
  res.sendFile(EMBED_FILE);
});

// ─── Route: Demo page ─────────────────────────────────────
app.get(["/", "/demo"], (req, res) => {
  res.setHeader("Cache-Control", "no-cache");
  res.sendFile(DEMO_FILE);
});

app.get("/demo/demo.js", (req, res) => {
  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.sendFile(path.join(__dirname, "..", "demo", "demo.js"));
});

app.get("/demo/demo.css", (req, res) => {
  res.setHeader("Content-Type", "text/css; charset=utf-8");
  res.sendFile(path.join(__dirname, "..", "demo", "demo.css"));
});

// ─── 404 handler ──────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ ok: false, error: "not_found" });
});

// ─── Error handler ────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(`${C.red}Unhandled Error:${C.reset}`, err);
  if (!res.headersSent) {
    res.status(500).json({ ok: false, error: "server_error" });
  }
});



// ─── Start Server ─────────────────────────────────────────
function printBanner() {
  console.log(`\n${C.bold}${C.green}✓ Price Drop server${C.reset}  ${C.cyan}http://localhost:${PORT}${C.reset}  ${C.grey}[Express]${C.reset}\n`);
  console.log(`  ${C.grey}POST  ${C.reset} /subscribe-price-drop`);
  console.log(`  ${C.grey}DELETE${C.reset} /unsubscribe-price-drop ${C.green}(supports POST too)${C.reset}`);
  console.log(`  ${C.grey}GET   ${C.reset} /assets/price-drop-widget.min.js`);
  console.log(`  ${C.grey}GET   ${C.reset} /embed/price-drop.html`);
  console.log(`  ${C.grey}GET   ${C.reset} /  (demo)`);
  console.log(`\n${C.grey}409: email starts with test+  |  5xx: ~10% random${C.reset}\n`);
  console.log(`${"Timestamp".padEnd(26)} ${"Method".padEnd(7)} ${"Path".padEnd(44)} St  Latency`);
  console.log("─".repeat(90));
}

app.listen(PORT, () => printBanner());