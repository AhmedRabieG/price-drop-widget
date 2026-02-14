/**
 * demo/demo.js
 * External script — required by CSP script-src 'self' (no inline JS)
 */
(function () {
  "use strict";

  // ── Populate static code blocks ─────────────────────────
  var themeEl = document.getElementById("theme-example");
  if (themeEl) {
    themeEl.textContent = [
      "/* Override CSS custom properties on the host container */",
      "#pdw-host {",
      "  --pdw-accent : #e53e3e;   /* red theme  */",
      "  --pdw-bg     : #fff5f5;",
      "  --pdw-radius : 4px;       /* sharp corners */",
      "}",
      "",
      "/* Shadow DOM boundary means only :host vars cross over */",
      "/* Host page CSS cannot reach elements inside the widget */",
    ].join("\n");
  }

  var curlEl = document.getElementById("curl-examples");
  if (curlEl) {
    curlEl.textContent = [
      "# 200 — valid email",
      "curl -X POST http://localhost:3000/subscribe-price-drop \\",
      "  -H \"Content-Type: application/json\" \\",
      "  -d '{\"email\":\"user@example.com\",\"product\":{\"name\":\"AirPods\",\"price\":\"$249\",\"url\":\"https://amazon.com/dp/TEST\"}}'",
      "",
      "# 400 — invalid email",
      "curl -X POST http://localhost:3000/subscribe-price-drop \\",
      "  -H \"Content-Type: application/json\" \\",
      "  -d '{\"email\":\"notanemail\"}'",
      "",
      "# 409 — already subscribed (test+ rule)",
      "curl -X POST http://localhost:3000/subscribe-price-drop \\",
      "  -H \"Content-Type: application/json\" \\",
      "  -d '{\"email\":\"test+promo@gmail.com\"}'",
      "",
      "# form-encoded (works identically)",
      "curl -X POST http://localhost:3000/subscribe-price-drop \\",
      "  -H \"Content-Type: application/x-www-form-urlencoded\" \\",
      "  -d 'email=someone@example.com'",
      "",
      "# widget bundle headers",
      "curl -sI http://localhost:3000/assets/price-drop-widget.min.js",
    ].join("\n");
  }

  // ── API test payloads ───────────────────────────────────
  var TESTS = {
    "200":  {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "user@example.com",
        product: { name: "AirPods Pro", price: "$249", url: "https://amazon.com/dp/TEST" }
      })
    },
    "400":  {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "notanemail" })
    },
    "409":  {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "test+promo@gmail.com" })
    },
    "form": {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "email=form%40test.com"
    }
  };

  var out = document.getElementById("console-out");

  function setOut(text, color) {
    out.textContent = text;
    out.style.color = color || "#68d391";
  }

  function runTest(key) {
    var test = TESTS[key];
    if (!test) return;
    setOut("⏳ Sending… (0.8–2.8 s simulated delay)", "#faf089");

    fetch("/subscribe-price-drop", {
      method:  "POST",
      headers: test.headers,
      body:    test.body,
    })
    .then(function (r) {
      return r.json().then(function (d) { return { status: r.status, data: d }; });
    })
    .then(function (resp) {
      var color = resp.status === 200 ? "#68d391"
                : resp.status < 500  ? "#faf089"
                : "#fc8181";
      setOut("HTTP " + resp.status + "\n" + JSON.stringify(resp.data, null, 2), color);
    })
    .catch(function (e) {
      setOut("Network error: " + e.message, "#fc8181");
    });
  }

  // ── Attach button listeners ─────────────────────────────
  document.querySelectorAll(".run-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      runTest(btn.getAttribute("data-test"));
    });
  });

  // ── Listen for postMessage from iframe widget ───────────
  window.addEventListener("message", function (e) {
    if (e.data && e.data.type === "pdw:subscribed") {
      console.log("[demo] iframe widget subscribed:", e.data.email, e.data.url);
    }
  });

}());