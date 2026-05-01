/**
 * Gmail Spam Detection - Content Script
 * Detects spam emails in real-time using a remote ML model API.
 *
 * Wrapped in IIFE to avoid global scope pollution and prevent
 * const redeclaration errors if other extension scripts load.
 */
(function () {
  "use strict";

  // ==========================================================
  // Configuration
  // ==========================================================
  var DEFAULT_API_URL = "http://localhost:5000/predict";
  var REQUEST_TIMEOUT = 10000; // 10 seconds
  var MAX_RETRIES = 2;
  var DEBOUNCE_MS = 800; // debounce observer callbacks
  var BANNER_ID = "spam-detector-banner";

  // ==========================================================
  // State
  // ==========================================================
  var lastHash = null; // URL hash of last processed email
  var lastResult = null; // cached result for banner re-injection
  var processing = false; // lock to prevent concurrent API calls
  var timer = null; // debounce timer

  console.log("[SpamDetector] Content script loaded");

  // ==========================================================
  // Helpers
  // ==========================================================

  /** Read API URL from chrome.storage (set via popup) */
  function getApiUrl() {
    return new Promise(function (resolve) {
      try {
        chrome.storage.local.get(["apiUrl"], function (r) {
          resolve((r && r.apiUrl) || DEFAULT_API_URL);
        });
      } catch (_) {
        resolve(DEFAULT_API_URL);
      }
    });
  }

  /** Current Gmail URL hash (used as email identity) */
  function currentHash() {
    return window.location.hash;
  }

  /**
   * Quick heuristic: are we viewing an individual email?
   * Gmail email hashes look like #inbox/FMfcgzQpfLsfsBbCxk...
   * The message-ID part is 15+ alphanumeric characters.
   */
  function looksLikeEmailView() {
    var h = window.location.hash.replace(/^#/, "");
    var parts = h.split("/");
    if (parts.length < 2) return false;
    var last = parts[parts.length - 1];
    return last.length >= 15 && /^[A-Za-z0-9_-]+$/.test(last);
  }

  // ==========================================================
  // Email content extraction
  // ==========================================================

  function extractEmail() {
    // Subject selectors (ordered by reliability)
    var subjectSels = [
      "h2.hP",
      'h2[data-thread-perm-id]',
      'h2[role="heading"]'
    ];

    // Body selectors (most specific first -- never use broad selectors
    // like div[dir="ltr"] which match compose areas and sidebars)
    var bodySels = [
      "div.a3s.aiL",
      "div.a3s",
      "div.ii.gt div.a3s"
    ];

    var subEl = null;
    var bodyEl = null;

    for (var i = 0; i < subjectSels.length; i++) {
      var el = document.querySelector(subjectSels[i]);
      if (el && el.textContent.trim()) { subEl = el; break; }
    }

    for (var j = 0; j < bodySels.length; j++) {
      var el2 = document.querySelector(bodySels[j]);
      if (el2 && el2.textContent.trim()) { bodyEl = el2; break; }
    }

    // Need at least one element
    if (!subEl && !bodyEl) return null;

    var subject = subEl ? subEl.innerText.trim() : "";
    var body = bodyEl ? bodyEl.innerText.trim() : "";
    if (!subject && !body) return null;

    // anchor = element used for banner placement
    return { subject: subject, body: body, anchor: bodyEl || subEl };
  }

  // ==========================================================
  // API request with retry + timeout
  // ==========================================================

  async function callApi(subject, body, url, attempt) {
    attempt = attempt || 1;
    var ctrl = new AbortController();
    var tid = setTimeout(function () { ctrl.abort(); }, REQUEST_TIMEOUT);

    try {
      var resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true"
        },
        body: JSON.stringify({ subject: subject, body: body }),
        signal: ctrl.signal
      });
      clearTimeout(tid);

      if (!resp.ok) throw new Error("HTTP " + resp.status);

      var data = await resp.json();
      if (!data.label || typeof data.probability !== "number") {
        throw new Error("Invalid API response format");
      }
      return { label: data.label, probability: data.probability, ok: true };

    } catch (err) {
      clearTimeout(tid);
      var msg = err.name === "AbortError" ? "Request timeout" : err.message;
      console.warn("[SpamDetector] Attempt " + attempt + " failed: " + msg);

      if (attempt <= MAX_RETRIES) {
        await new Promise(function (r) { setTimeout(r, 2000); });
        return callApi(subject, body, url, attempt + 1);
      }
      return { label: "ERROR", probability: 0, error: msg, ok: false };
    }
  }

  // ==========================================================
  // Banner UI
  // ==========================================================

  function removeBanner() {
    var el = document.getElementById(BANNER_ID);
    if (el) el.remove();
  }

  function showBanner(label, prob, anchor) {
    removeBanner();

    var bar = document.createElement("div");
    bar.id = BANNER_ID;
    bar.style.cssText =
      "padding:12px 16px;margin:0 0 12px;color:#fff;font-weight:700;" +
      "text-align:center;border-radius:6px;font-size:14px;line-height:1.6;" +
      "box-shadow:0 2px 8px rgba(0,0,0,.15);z-index:9999;" +
      "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;";

    var pct = (prob * 100).toFixed(1);

    if (label === "SPAM") {
      bar.style.background = "linear-gradient(135deg,#d32f2f,#b71c1c)";
      bar.innerHTML =
        "<strong>\u26a0\ufe0f SPAM DETECTED</strong><br>Confidence: " + pct + "%";
    } else if (label === "HAM") {
      bar.style.background = "linear-gradient(135deg,#388e3c,#1b5e20)";
      bar.innerHTML =
        "<strong>\u2705 LEGITIMATE EMAIL</strong><br>Confidence: " + pct + "%";
    } else if (label === "LOADING") {
      bar.style.background = "linear-gradient(135deg,#1565c0,#0d47a1)";
      bar.innerHTML = "<strong>\ud83d\udd0d Analyzing email for spam...</strong>";
    } else {
      bar.style.background = "linear-gradient(135deg,#f57c00,#e65100)";
      bar.innerHTML =
        "<strong>\u26a0\ufe0f Analysis Failed</strong><br>Could not reach the spam detection API";
    }

    // Insert BEFORE the email body element so it survives Gmail re-renders
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(bar, anchor);
    }
  }

  // ==========================================================
  // Main processing logic
  // ==========================================================

  async function process() {
    if (processing) return;

    // Not viewing an email -- clean up state
    if (!looksLikeEmailView()) {
      removeBanner();
      lastHash = null;
      lastResult = null;
      return;
    }

    var h = currentHash();

    // Same email: if Gmail removed our banner, re-inject from cache
    if (h === lastHash) {
      if (!document.getElementById(BANNER_ID) && lastResult) {
        var em = extractEmail();
        if (em) showBanner(lastResult.label, lastResult.probability, em.anchor);
      }
      return;
    }

    // New email -- try to extract content
    var email = extractEmail();
    if (!email) return;

    // Lock processing
    processing = true;
    lastHash = h;
    lastResult = null;

    try {
      // Show loading indicator immediately
      showBanner("LOADING", 0, email.anchor);

      var apiUrl = await getApiUrl();
      var result = await callApi(email.subject, email.body, apiUrl);

      // Verify user hasn't navigated away while we were waiting
      if (currentHash() !== h) return;

      lastResult = result;
      showBanner(result.label, result.probability, email.anchor);
      console.log(
        "[SpamDetector] " + result.label +
        " (" + (result.probability * 100).toFixed(1) + "%)"
      );
    } catch (err) {
      console.error("[SpamDetector] Processing error:", err);
      showBanner("ERROR", 0, email.anchor);
    } finally {
      processing = false;
    }
  }

  // ==========================================================
  // Debounced observer + SPA navigation listener
  // ==========================================================

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(process, DEBOUNCE_MS);
  }

  var observer = new MutationObserver(schedule);

  function start() {
    if (!document.body) return;
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("hashchange", schedule);
    schedule(); // check immediately in case an email is already open
    console.log("[SpamDetector] Observer started");
  }

  if (document.body) {
    start();
  } else {
    document.addEventListener("DOMContentLoaded", start);
  }

  window.addEventListener("beforeunload", function () {
    observer.disconnect();
    clearTimeout(timer);
  });
})();
