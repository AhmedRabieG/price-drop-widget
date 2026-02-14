/*!
 * price-drop-widget  v2.0.0
 * widget/index.js  —  source (pure JS, UMD, no build step needed)
 *
 * CSS isolation  : Shadow DOM  — Amazon/eBay host CSS cannot leak in
 * Theming        : CSS custom properties on :host
 * Responsive     : flex-wrap + @media for narrow containers
 * Resilient      : handles 400 / 409 / 5xx / network errors
 */
(function (root, factory) {
  if (typeof exports === "object" && typeof module !== "undefined") {
    factory(exports);
  } else if (typeof define === "function" && define.amd) {
    define(["exports"], factory);
  } else {
    factory((root.PriceDropWidget = {}));
  }
}(typeof globalThis !== "undefined" ? globalThis : window, function (exports) {
  "use strict";

  var VERSION  = "2.0.0";
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ── CSS injected into Shadow DOM ──────────────────────────────────────
   *
   * WHY SHADOW DOM?
   * Amazon injects globally:
   *   input[type="email"] { border: 1px solid #adb1b8 !important;
   *                         font-family: Arial, sans-serif !important; }
   * Without Shadow DOM our input looks Amazon-branded; our focus ring
   * never shows because the !important wins.
   * The shadow boundary is impenetrable — !important cannot cross it.
   *
   * eBay injects globally:
   *   button { all: unset; }
   * Without Shadow DOM our button loses all styling (background, padding,
   * border-radius). Shadow DOM prevents eBay's rule reaching .btn.
   *
   * CSS CUSTOM PROPERTIES — theme tokens on :host
   *   --pdw-accent  #2b6cb0   button + focus ring
   *   --pdw-bg      #ffffff   card + input background
   *   --pdw-radius  10px      card + input corner radius
   *   --pdw-border  #e2e8f0   card border + input idle border
   *   --pdw-text    #1a202c   primary text
   *
   * Override from parent page:
   *   #pdw-host { --pdw-accent: #e53e3e; --pdw-bg: #fff5f5; }
   * ─────────────────────────────────────────────────────────────────── */
  var WIDGET_CSS = [
    ":host{",
      "--pdw-accent:#2b6cb0;--pdw-bg:#ffffff;--pdw-radius:10px;",
      "--pdw-border:#e2e8f0;--pdw-text:#1a202c;--pdw-muted:#718096;",
      "--pdw-error:#e53e3e;--pdw-success:#276749;",
      "display:block;box-sizing:border-box;",
      "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;",
      "font-size:14px;line-height:1.5;color:var(--pdw-text);",
    "}",
    ".card{",
      "background:var(--pdw-bg);border:1px solid var(--pdw-border);",
      "border-radius:var(--pdw-radius);padding:14px 16px;",
      "box-shadow:0 2px 8px rgba(0,0,0,.07);",
      "box-sizing:border-box;width:100%;margin:0;",
    "}",
    /* guard: Amazon  p { margin-bottom:14px } */
    ".name{margin:0 0 2px;font-size:12px;color:var(--pdw-muted);",
      "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0;}",
    /* guard: eBay span italic inherit */
    ".price{margin:0 0 12px;font-size:20px;font-weight:700;",
      "color:var(--pdw-text);padding:0;font-style:normal;}",
    /* guard: Amazon  label { display:inline } */
    ".label{display:block;font-size:11px;color:var(--pdw-muted);",
      "margin-bottom:6px;text-transform:uppercase;letter-spacing:.04em;font-weight:500;padding:0;}",
    ".row{display:flex;gap:7px;flex-wrap:wrap;align-items:stretch;}",
    /* flex:1 1 140px  — shrinks gracefully in narrow buybox columns */
    ".email{flex:1 1 140px;min-width:0;padding:8px 10px;height:38px;",
      "border:1.5px solid var(--pdw-border);",
      "border-radius:calc(var(--pdw-radius) - 2px);",
      "font-family:inherit;font-size:13px;color:var(--pdw-text);",
      "background:var(--pdw-bg);outline:none;",
      "transition:border-color .15s,box-shadow .15s;box-sizing:border-box;}",
    ".email:focus{border-color:var(--pdw-accent);",
      "box-shadow:0 0 0 3px color-mix(in srgb,var(--pdw-accent) 20%,transparent);}",
    ".email.err{border-color:var(--pdw-error);",
      "box-shadow:0 0 0 3px color-mix(in srgb,var(--pdw-error) 15%,transparent);}",
    /* Every prop declared explicitly — guards eBay  button { all:unset } */
    ".btn{flex:0 0 auto;appearance:none;-webkit-appearance:none;",
      "background:var(--pdw-accent);color:#fff;border:none;",
      "padding:0 16px;height:38px;",
      "border-radius:calc(var(--pdw-radius) - 2px);",
      "font-family:inherit;font-size:13px;font-weight:600;",
      "cursor:pointer;white-space:nowrap;transition:filter .15s;",
      "box-sizing:border-box;line-height:1;",
      "display:inline-flex;align-items:center;justify-content:center;}",
    ".btn:hover:not(:disabled){filter:brightness(1.1);}",
    ".btn:focus-visible{outline:3px solid var(--pdw-accent);outline-offset:2px;}",
    ".btn:disabled{opacity:.6;cursor:default;}",
    ".msg{margin:8px 0 0;font-size:12px;min-height:16px;padding:0;line-height:1.4;}",
    /* narrow container: stack input above button */
    "@media(max-width:300px){",
      ".row{flex-direction:column;}",
      ".btn{width:100%;}",
      ".email{flex:1 1 100%;}",
    "}",
  ].join("");

  /* ── Helpers ─────────────────────────────────────────────────────── */
  function _el(tag, cls) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }
  function getSavedEmail() {
    try { return localStorage.getItem("pdw_email") || ""; } catch (_) { return ""; }
  }
  function saveEmail(v) {
    try { localStorage.setItem("pdw_email", v); } catch (_) {}
  }

  /* ── render(container, opts) ─────────────────────────────────────── */
  function render(container, opts) {
    var name    = opts.name    || "";
    var price   = opts.price   || "";
    var url     = opts.url     || "";
    var apiBase = opts.apiBase || "http://localhost:3000";

    /* Shadow DOM — full CSS isolation from host page */
    var shadow  = container.attachShadow({ mode: "open" });
    var styleEl = _el("style");
    styleEl.textContent = WIDGET_CSS;
    shadow.appendChild(styleEl);

    /* Build DOM via createElement — no innerHTML on user data */
    var card    = _el("div", "card");
    var nameEl  = _el("p",   "name");  nameEl.textContent  = name;
    var priceEl = _el("p",   "price"); priceEl.textContent = price;

    var labelEl = _el("label", "label");
    labelEl.textContent = "Notify me when price drops";
    labelEl.setAttribute("for", "pdw-email");

    var rowEl   = _el("div", "row");

    var emailEl = document.createElement("input");
    emailEl.type        = "email";
    emailEl.id          = "pdw-email";
    emailEl.className   = "email";
    emailEl.placeholder = "your@email.com";
    emailEl.setAttribute("autocomplete", "email");
    emailEl.setAttribute("aria-label", "Email for price drop notification");
    emailEl.value = getSavedEmail();

    var btnEl   = document.createElement("button");
    btnEl.type        = "button";
    btnEl.className   = "btn";
    btnEl.textContent = "Notify me";

    var msgEl   = _el("p", "msg");
    msgEl.setAttribute("role",     "status");
    msgEl.setAttribute("aria-live","polite");

    rowEl.appendChild(emailEl);
    rowEl.appendChild(btnEl);
    card.appendChild(nameEl);
    card.appendChild(priceEl);
    card.appendChild(labelEl);
    card.appendChild(rowEl);
    card.appendChild(msgEl);
    shadow.appendChild(card);

    /* Feedback helpers */
    function setMsg(text, color) {
      msgEl.textContent = text;
      msgEl.style.color = color || "";
    }
    function clearMsg() {
      msgEl.textContent = "";
      emailEl.classList.remove("err");
    }

    /* Click handler */
    btnEl.addEventListener("click", function () {
      var email = emailEl.value.trim();
      clearMsg();

      if (!EMAIL_RE.test(email)) {
        setMsg("❌ Please enter a valid email.", "var(--pdw-error)");
        emailEl.classList.add("err");
        emailEl.focus();
        return;
      }

      btnEl.disabled    = true;
      btnEl.textContent = "Sending…";

      fetch(apiBase + "/subscribe-price-drop", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email: email, product: { name: name, price: price, url: url } }),
      })
      .then(function (r) {
        return r.json().then(function (d) { return { status: r.status, data: d }; });
      })
      .then(function (resp) {
        if (resp.data.ok) {
          setMsg("✅ You'll be notified when the price drops!", "var(--pdw-success)");
          btnEl.textContent = "Subscribed ✓";
          saveEmail(email);
          try { window.parent.postMessage({ type: "pdw:subscribed", email: email, url: url }, "*"); } catch (_) {}
        } else if (resp.status === 409) {
          setMsg("ℹ️ This email is already subscribed.", "#805ad5");
          btnEl.disabled    = false;
          btnEl.textContent = "Notify me";
        } else if (resp.status === 400) {
          setMsg("❌ Invalid email address.", "var(--pdw-error)");
          emailEl.classList.add("err");
          btnEl.disabled    = false;
          btnEl.textContent = "Notify me";
        } else {
          setMsg("⚠️ Server error — please try again.", "#c05621");
          btnEl.disabled    = false;
          btnEl.textContent = "Notify me";
        }
      })
      .catch(function () {
        setMsg("⚠️ Network error — is the server running?", "#c05621");
        btnEl.disabled    = false;
        btnEl.textContent = "Notify me";
      });
    });
  }

  /* ── initFromParams() — called by iframe embed page ─────────────── */
  function initFromParams() {
    var p     = new URLSearchParams(location.search);
    var mount = document.getElementById("pdw-mount");
    if (!mount) return;
    render(mount, {
      name:    p.get("name")    || "",
      price:   p.get("price")   || "",
      url:     p.get("url")     || "",
      apiBase: p.get("apiBase") || "",
    });
  }

  /* Auto-init when #pdw-mount exists (iframe embed page) */
  if (typeof document !== "undefined") {
    function tryInit() {
      if (document.getElementById("pdw-mount")) initFromParams();
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", tryInit);
    } else {
      tryInit();
    }
  }

  /* ── Exports ─────────────────────────────────────────────────────── */
  exports.render         = render;
  exports.initFromParams = initFromParams;
  exports.version        = VERSION;
  exports["default"]     = { render: render, initFromParams: initFromParams, version: VERSION };
}));