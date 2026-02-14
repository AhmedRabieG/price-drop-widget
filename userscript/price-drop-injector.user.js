// ==UserScript==
// @name          Price Drop Widget - Amazon & eBay
// @namespace     http://tampermonkey.net/
// @version       7.0.0
// @description   Floating widget - Amazon & eBay product pages
// @author        You
// @match         https://www.amazon.eg/*
// @match         https://www.amazon.sa/*
// @match         https://www.amazon.ae/*
// @match         https://www.amazon.com/*
// @match         https://www.amazon.co.uk/*
// @match         https://www.ebay.com/*
// @match         https://www.ebay.co.uk/*
// @match         https://www.ebay.com.au/*
// @match         https://www.ebay.de/*
// @match         https://www.ebay.fr/*
// @grant         GM_setValue
// @grant         GM_getValue
// @connect       serveousercontent.com
// @run-at        document-idle
// ==/UserScript==

(function() {
    'use strict';

    const DEBUG = true;
    const log = (...args) => DEBUG && console.log('%c[PDW]', 'color:#2b6cb0;font-weight:bold', ...args);
    const err = (...args) => console.error('%c[PDW]', 'color:#e53e3e;font-weight:bold', ...args);

    const API_BASE = "https://738a5636838dd5f0-197-37-179-209.serveousercontent.com";

    // ═══════════════════════════════════════════════════════
    //   (Amazon أو eBay)
    // ═══════════════════════════════════════════════════════
    function detectSite() {
        const hostname = window.location.hostname;
        if (hostname.includes('amazon')) return 'amazon';
        if (hostname.includes('ebay')) return 'ebay';
        return null;
    }

    // ═══════════════════════════════════════════════════════
    //  check if the page in product page
    // ═══════════════════════════════════════════════════════
    function isProductPage() {
        const site = detectSite();
        const url = window.location.href;
        
        if (site === 'amazon') {
            const hasProductURL = /\/(dp|gp\/product)\/[A-Z0-9]{10}/.test(url);
            if (!hasProductURL) {
                log("❌ Not an Amazon product page - skipping");
                return false;
            }
        } else if (site === 'ebay') {
            const hasItemURL = /\/itm\/\d+/.test(url);
            if (!hasItemURL) {
                log("❌ Not an eBay product page - skipping");
                return false;
            }
        } else {
            return false;
        }
        
        log("✅ Product page detected");
        return true;
    }

    // ═══════════════════════════════════════════════════════
    // Storage Helper
    // ═══════════════════════════════════════════════════════
    const Storage = {
        getKey(url) {
            // Amazon ASIN
            const asin = url.match(/\/dp\/([A-Z0-9]{10})/);
            if (asin) return `pd_${asin[1]}`;
            const gp = url.match(/\/gp\/product\/([A-Z0-9]{10})/);
            if (gp) return `pd_${gp[1]}`;
            
            // eBay item ID
            const ebay = url.match(/\/itm\/(\d+)/);
            if (ebay) return `pd_${ebay[1]}`;
            
            return `pd_${btoa(url).slice(0, 20)}`;
        },
        save(url, email) {
            const key = this.getKey(url);
            const data = { email, url, subscribedAt: new Date().toISOString() };
            try {
                typeof GM_setValue !== "undefined"
                    ? GM_setValue(key, JSON.stringify(data))
                    : localStorage.setItem(key, JSON.stringify(data));
                return true;
            } catch (e) { return false; }
        },
        get(url) {
            const key = this.getKey(url);
            try {
                const raw = typeof GM_getValue !== "undefined"
                    ? GM_getValue(key, null)
                    : localStorage.getItem(key);
                return raw ? JSON.parse(raw) : null;
            } catch (e) { return null; }
        },
        remove(url) {
            const key = this.getKey(url);
            try {
                typeof GM_setValue !== "undefined"
                    ? GM_setValue(key, null)
                    : localStorage.removeItem(key);
            } catch (e) {}
        },
    };

    // ═══════════════════════════════════════════════════════
    //   select lang and dir
    // ═══════════════════════════════════════════════════════
    function detectLanguage() {
        const htmlLang = document.documentElement.lang || '';
        const htmlDir = document.documentElement.dir || '';
        const bodyDir = document.body?.dir || '';

        const isArabic = htmlLang.startsWith('ar') ||
                        htmlDir === 'rtl' ||
                        bodyDir === 'rtl' ||
                        /\.(eg|sa|ae)/.test(location.hostname);

        return {
            lang: isArabic ? 'ar' : 'en',
            dir: isArabic ? 'rtl' : 'ltr',
            isRTL: isArabic
        };
    }

    // ═══════════════════════════════════════════════════════
    //   trans texts
    // ═══════════════════════════════════════════════════════
    const translations = {
        ar: {
            label: "أخبرني إذا انخفض سعر هذا المنتج",
            placeholder: "بريدك الإلكتروني",
            button: "أخبرني",
            buttonSending: "جاري الإرسال...",
            buttonDone: "تم!",
            errorInvalidEmail: "❌ بريد إلكتروني غير صالح",
            errorAlreadySubscribed: "ℹ️ أنت مشترك بالفعل",
            errorServerError: "⚠️ خطأ في الخادم - حاول مرة أخرى",
            errorNetwork: "⚠️ خطأ في الاتصال",
            successMessage: "✅ تم! سنخبرك عند انخفاض السعر",
            priceNotFound: "السعر غير متوفر",
            subscribedInfo: "✅ أنت مشترك!",
            unsubscribe: "إلغاء الاشتراك",
            unsubscribing: "جاري الإلغاء...",
            unsubscribeError: "حدث خطأ. حاول مرة أخرى."
        },
        en: {
            label: "Email me if this product gets cheaper",
            placeholder: "your@email.com",
            button: "Notify me",
            buttonSending: "Sending...",
            buttonDone: "Done!",
            errorInvalidEmail: "❌ Invalid email address",
            errorAlreadySubscribed: "ℹ️ This email is already subscribed",
            errorServerError: "⚠️ Server error — please try again",
            errorNetwork: "⚠️ Network error",
            successMessage: "✅ You'll be notified when the price drops!",
            priceNotFound: "Price not found",
            subscribedInfo: "✅ You're subscribed!",
            unsubscribe: "Unsubscribe",
            unsubscribing: "Unsubscribing...",
            unsubscribeError: "Error occurred. Try again."
        }
    };

    // ═══════════════════════════════════════════════════════
    //   get product data
    // ═══════════════════════════════════════════════════════
    function getProductDetails() {
        const site = detectSite();
        const locale = detectLanguage();
        const t = translations[locale.lang];

        let title = document.title;
        let price = t.priceNotFound;

        if (site === 'amazon') {
            const titleEl = document.querySelector('#productTitle');
            if (titleEl) title = titleEl.innerText.trim();

            const priceSelectors = [
                '#corePrice_feature_div .a-price .a-offscreen',
                '#corePriceDisplay_desktop_feature_div .a-price .a-offscreen',
                '.a-price .a-offscreen'
            ];

            for (const sel of priceSelectors) {
                const el = document.querySelector(sel);
                if (el) { price = el.innerText.trim(); break; }
            }
        } else if (site === 'ebay') {
            const titleSelectors = [
                '.x-item-title__mainTitle span',
                '.x-item-title__mainTitle',
                'h1.it-ttl',
                '#itemTitle',
                '.ux-textspans--BOLD'
            ];

            for (const sel of titleSelectors) {
                const el = document.querySelector(sel);
                if (el) { title = el.innerText.trim(); break; }
            }

            const priceSelectors = [
                '.x-price-primary span',
                '.x-bin-price span',
                '[itemprop="price"]',
                '#prcIsum',
                '.display-price'
            ];

            for (const sel of priceSelectors) {
                const el = document.querySelector(sel);
                if (el) {
                    price = el.getAttribute('content') || el.innerText.trim();
                    break;
                }
            }
        }

        return {
            title: title,
            price: price,
            url: window.location.href
        };
    }

    // ═══════════════════════════════════════════════════════
    //  buid Floating Widget
    // ═══════════════════════════════════════════════════════
    function buildWidget() {
        if (!isProductPage()) return;
        if (document.querySelector("#pd-widget-host")) return;

        const product = getProductDetails();
        const existingSubscription = Storage.get(product.url);
        const isSubscribed = existingSubscription !== null;
        const locale = detectLanguage();
        const t = translations[locale.lang];

        log("📦 Product:", product);
        log("🌐 Direction:", locale.isRTL ? "RTL ←" : "LTR →");
        log("📋 Status:", isSubscribed ? `Subscribed ✅ (${existingSubscription.email})` : "Not subscribed");

        // ─── Host Container ────────────────────────────────
        const host = document.createElement("div");
        host.id = "pd-widget-host";
        Object.assign(host.style, {
            position: "fixed",
            top: "50%",
            transform: "translateY(-50%)",
            zIndex: "99999",
            ...(locale.isRTL
                ? { left: "20px", right: "auto" }
                : { right: "20px", left: "auto" }
            ),
        });

        // ─── Shadow DOM ────────────────────────────────────
        const shadow = host.attachShadow({ mode: "open" });

        // ─── CSS Styles ────────────────────────────────────
        const styleEl = document.createElement("style");
        styleEl.textContent = `
            .pd-widget {
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
                width: 100px;
                height: 100px;
                background-color: #d7d4d4;
                border-radius: 28px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                overflow: hidden;
                font-family: ${locale.isRTL ? 'Noto Sans Arabic, ' : ''}-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif;
                font-size: 16px;
                line-height: 1.5;
                box-sizing: border-box;
                cursor: pointer;
                transition: width 0.3s ease, box-shadow 0.3s ease, border-radius 0.3s ease;
                direction: ${locale.dir};
            }
            .pd-widget *, .pd-widget *::before, .pd-widget *::after {
                box-sizing: inherit;
            }
            .pd-widget:hover,
            .pd-widget:focus-within {
                width: 380px;
                border-radius: 12px;
                box-shadow: 0 8px 24px rgba(0,0,0,0.2);
            }
            .pd-widget.is-subscribed {
                background-color: #f0fff4;
                border: 2px solid #38a169;
            }
            .pd-icon {
                position: absolute;
                ${locale.isRTL ? 'left: 0; right: auto;' : 'right: 0; left: auto;'}
                width: 100px;
                height: 100px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 50px;
                color: #007bff;
                pointer-events: none;
                transition: color 0.3s;
                flex-shrink: 0;
            }
            .is-subscribed .pd-icon { color: #38a169; }
            .pd-content {
                position: absolute;
                top: 0;
                bottom: 0;
                ${locale.isRTL ? 'right: 0; left: auto; padding: 12px 16px 12px 10px; text-align: right;' : 'left: 0; right: auto; padding: 12px 10px 12px 16px; text-align: left;'}
                width: calc(100% - 110px);
                display: flex;
                flex-direction: column;
                justify-content: center;
                opacity: 0;
                visibility: hidden;
                transition: opacity 0.3s ease, visibility 0s linear 0.3s;
            }
            .pd-widget:hover .pd-content,
            .pd-widget:focus-within .pd-content {
                opacity: 1;
                visibility: visible;
                transition: opacity 0.3s ease 0.1s, visibility 0s linear 0s;
            }
            .pd-label {
                font-size: 13px;
                color: #333;
                margin-bottom: 8px;
                font-weight: 500;
            }
            .pd-subscribed-info {
                font-size: 12px;
                color: #38a169;
                font-weight: 600;
                margin-bottom: 4px;
            }
            .pd-subscribed-email {
                font-size: 11px;
                color: #666;
                overflow: hidden;
                text-overflow: ellipsis;
                margin-bottom: 8px;
            }
            .pd-unsubscribe-btn {
                font-size: 11px;
                color: #e53e3e;
                background: none;
                border: 1px solid #e53e3e;
                border-radius: 4px;
                padding: 3px 8px;
                cursor: pointer;
                width: fit-content;
                font-family: inherit;
            }
            .pd-unsubscribe-btn:hover { background: #fff5f5; }
            .pd-unsubscribe-btn:disabled { opacity: 0.6; cursor: not-allowed; }
            .pd-input-wrapper {
                display: flex;
                gap: 6px;
                width: 100%;
            }
            input[type="email"] {
                flex: 1;
                min-width: 0;
                padding: 7px 8px;
                border: 1px solid #ddd;
                border-radius: 4px;
                outline: none;
                font-size: 12px;
                font-family: inherit;
                text-align: ${locale.isRTL ? 'right' : 'left'};
            }
            input[type="email"]:focus { border-color: #007bff; }
            input[type="email"].pd-input-error { border-color: red; }
            .pd-btn {
                background-color: #007bff;
                color: white;
                border: none;
                padding: 7px 12px;
                border-radius: 4px;
                font-size: 12px;
                font-weight: 600;
                cursor: pointer;
                white-space: nowrap;
                font-family: inherit;
                transition: filter 0.2s;
                flex-shrink: 0;
            }
            .pd-btn:hover:not(:disabled) { filter: brightness(1.1); }
            .pd-btn:disabled { opacity: 0.6; cursor: not-allowed; }
            .pd-message {
                font-size: 11px;
                margin-top: 6px;
                display: none;
                line-height: 1.3;
            }
            .pd-message.success { color: #276749; display: block; }
            .pd-message.error { color: #e53e3e; display: block; }
            .pd-message.info { color: #805ad5; display: block; }
            .pd-message.warning { color: #c05621; display: block; }
        `;
        shadow.appendChild(styleEl);

        // ─── Widget HTML ───────────────────────────────────
        const widget = document.createElement("div");
        widget.className = `pd-widget${isSubscribed ? " is-subscribed" : ""}`;
        widget.setAttribute("tabindex", "0");
        widget.setAttribute("role", "region");
        widget.setAttribute("aria-label", "Price Drop Notification");

        if (isSubscribed) {
            widget.innerHTML = `
                <div class="pd-icon">✓</div>
                <div class="pd-content">
                    <div class="pd-subscribed-info">${t.subscribedInfo}</div>
                    <div class="pd-subscribed-email">📧 ${existingSubscription.email}</div>
                    <button class="pd-unsubscribe-btn">${t.unsubscribe}</button>
                </div>
            `;
        } else {
            widget.innerHTML = `
                <div class="pd-icon">↓$</div>
                <div class="pd-content">
                    <div class="pd-label">${t.label}</div>
                    <div class="pd-input-wrapper">
                        <input type="email" placeholder="${t.placeholder}" aria-label="Email">
                        <button class="pd-btn">${t.button}</button>
                    </div>
                    <div class="pd-message"></div>
                </div>
            `;
        }

        shadow.appendChild(widget);

        // ─── Event Handlers ────────────────────────────────
        if (isSubscribed) {
            const unsubBtn = shadow.querySelector(".pd-unsubscribe-btn");
            
            unsubBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                const btn = e.target;
                const originalText = btn.textContent;
                
                btn.textContent = t.unsubscribing;
                btn.disabled = true;

                fetch(`${API_BASE}/unsubscribe-price-drop`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        email: existingSubscription.email,
                        productUrl: product.url
                    })
                })
                .then(async (response) => {
                    const data = await response.json();
                    
                    if (response.ok && data.ok) {
                        log("✅ Unsubscribed successfully");
                        Storage.remove(product.url);
                        host.remove();
                        buildWidget();
                    } else if (response.status === 404) {
                        log("⚠️ Not found on server - removing locally");
                        Storage.remove(product.url);
                        host.remove();
                        buildWidget();
                    } else {
                        throw new Error(data.error || 'Failed');
                    }
                })
                .catch((error) => {
                    err('Unsubscribe error:', error);
                    btn.textContent = originalText;
                    btn.disabled = false;
                    alert(t.unsubscribeError);
                });
            });
        } else {
            const btn = shadow.querySelector(".pd-btn");
            const input = shadow.querySelector("input");
            const msgEl = shadow.querySelector(".pd-message");
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            function showMessage(text, type) {
                msgEl.textContent = text;
                msgEl.className = `pd-message ${type}`;
            }

            function hideMessage() {
                msgEl.className = "pd-message";
                msgEl.textContent = "";
            }

            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const email = input.value.trim();

                hideMessage();
                input.classList.remove("pd-input-error");

                if (!emailRegex.test(email)) {
                    input.classList.add("pd-input-error");
                    showMessage(t.errorInvalidEmail, "error");
                    input.focus();
                    return;
                }

                btn.textContent = t.buttonSending;
                btn.disabled = true;
                input.disabled = true;

                fetch(`${API_BASE}/subscribe-price-drop`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        email: email,
                        product: {
                            name: product.title,
                            price: product.price,
                            url: product.url
                        }
                    })
                })
                .then(async (response) => {
                    const data = await response.json();

                    if (response.status === 200 && data.ok) {
                        Storage.save(product.url, email);
                        showMessage(t.successMessage, "success");
                        btn.textContent = t.buttonDone;
                        setTimeout(() => {
                            host.remove();
                            buildWidget();
                        }, 2000);
                        return;
                    }

                    if (response.status === 400) {
                        input.classList.add("pd-input-error");
                        showMessage(t.errorInvalidEmail, "error");
                        btn.disabled = false;
                        input.disabled = false;
                        btn.textContent = t.button;
                        return;
                    }

                    if (response.status === 409) {
                        showMessage(t.errorAlreadySubscribed, "info");
                        Storage.save(product.url, email);
                        setTimeout(() => {
                            host.remove();
                            buildWidget();
                        }, 2000);
                        return;
                    }

                    if (response.status >= 500) {
                        showMessage(t.errorServerError, "warning");
                        btn.disabled = false;
                        input.disabled = false;
                        btn.textContent = t.button;
                        err(`Server error (${response.status}):`, data);
                        return;
                    }

                    throw new Error(data.error || `HTTP ${response.status}`);
                })
                .catch((error) => {
                    showMessage(t.errorNetwork, "error");
                    btn.disabled = false;
                    input.disabled = false;
                    btn.textContent = t.button;
                    err('Request failed:', error);
                });
            });
        }

        widget.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                shadow.activeElement?.blur();
                widget.blur();
            }
        });

        document.body.appendChild(host);
        log(`✅ Widget injected (${locale.lang} - ${locale.dir})`);
    }

    // ═══════════════════════════════════════════════════════
    // Initialize
    // ═══════════════════════════════════════════════════════
    function waitForElement(selector, callback, maxWait = 8000) {
        const el = document.querySelector(selector);
        if (el) { callback(el); return; }
        const observer = new MutationObserver(() => {
            const found = document.querySelector(selector);
            if (found) { observer.disconnect(); callback(found); }
        });
        observer.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => { observer.disconnect(); callback(null); }, maxWait);
    }

    const site = detectSite();
    
    if (site === 'amazon') {
        waitForElement("#productTitle", () => buildWidget());
    } else if (site === 'ebay') {
        const ebaySelectors = [
            ".x-item-title__mainTitle",
            "h1.it-ttl",
            "#itemTitle",
            ".ux-textspans--BOLD"
        ];
        let found = false;
        ebaySelectors.forEach(selector => {
            if (!found) {
                waitForElement(selector, (el) => {
                    if (el && !found) {
                        found = true;
                        buildWidget();
                    }
                });
            }
        });
    }

})();