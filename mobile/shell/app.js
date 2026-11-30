/*
 * Lumenary Lingua's app shell: loaded by every page of the iOS and Android apps (scripts/mobile-web.mjs
 * adds it to the copy of the site in mobile/www), never by the website. It talks to the native side
 * through the Capacitor bridge the apps inject (window.Capacitor), and does nothing without it.
 */
(function () {
  "use strict";
  var cap = window.Capacitor;
  if (!cap || typeof cap.nativePromise !== "function" || !cap.isNativePlatform || !cap.isNativePlatform()) return;

  var noop = function () {};
  var call = function (plugin, method, options) {
    return cap.nativePromise(plugin, method, options || {});
  };
  var has = function (plugin) {
    return (cap.PluginHeaders || []).some(function (h) {
      return h.name === plugin;
    });
  };

  /* Links. The site's own pages are in the app, so a link to lingua.lumenary.academy opens the bundled
     copy, offline. Any other web address (Lumenary Scientia, Prep, the source code, …) opens in the
     system browser; mailto: and the like go to the system as they are. */
  var SITE = "lingua.lumenary.academy";
  document.addEventListener(
    "click",
    function (event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!link) return;
      var url;
      try {
        url = new URL(link.href, location.href);
      } catch (e) {
        return;
      }
      if ((url.protocol !== "http:" && url.protocol !== "https:") || url.host === location.host) return;
      event.preventDefault();
      if (url.hostname === SITE) location.href = url.pathname + url.search + url.hash;
      else call("Browser", "open", { url: url.href }).catch(noop);
    },
    true,
  );

  /* The status bar's text follows the page's theme (the site's switch, else the device's). */
  var darkScheme = window.matchMedia("(prefers-color-scheme: dark)");
  function syncStatusBar() {
    var theme = document.documentElement.getAttribute("data-theme");
    var dark = theme === "dark" || (theme !== "light" && darkScheme.matches);
    call("StatusBar", "setStyle", { style: dark ? "DARK" : "LIGHT" }).catch(noop);
  }
  syncStatusBar();
  new MutationObserver(syncStatusBar).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  darkScheme.addEventListener("change", syncStatusBar);

  /* Speech. <Say> reads a phrase aloud with window.speechSynthesis, which Android's WebView does not
     have. In the apps it gets the device's own text-to-speech instead (the LinguaSpeech plugin in
     ios/ and android/), on both platforms, so both behave the same. */
  if (has("LinguaSpeech")) {
    var voices = [];
    var synth = new EventTarget();
    var fire = function (utterance, type) {
      var handler = utterance && utterance["on" + type];
      if (typeof handler === "function") handler.call(utterance, { type: type, utterance: utterance });
    };
    synth.speaking = false;
    synth.pending = false;
    synth.paused = false;
    synth.getVoices = function () {
      return voices.slice();
    };
    synth.speak = function (utterance) {
      synth.speaking = true;
      fire(utterance, "start");
      call("LinguaSpeech", "speak", {
        text: String(utterance.text || ""),
        lang: utterance.lang || document.documentElement.lang || "en",
        rate: typeof utterance.rate === "number" ? utterance.rate : 1,
        pitch: typeof utterance.pitch === "number" ? utterance.pitch : 1,
      }).then(
        function () {
          synth.speaking = false;
          fire(utterance, "end");
        },
        function () {
          synth.speaking = false;
          fire(utterance, "error");
        },
      );
    };
    synth.cancel = function () {
      synth.speaking = false;
      call("LinguaSpeech", "stop").catch(noop);
    };
    synth.pause = noop;
    synth.resume = noop;
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
    if (typeof window.SpeechSynthesisUtterance !== "function") {
      window.SpeechSynthesisUtterance = function (text) {
        this.text = text || "";
        this.lang = "";
        this.rate = 1;
        this.pitch = 1;
        this.volume = 1;
        this.voice = null;
      };
    }
    call("LinguaSpeech", "getVoices")
      .then(function (result) {
        voices = (result.voices || []).map(function (v) {
          return { name: v.name, lang: v.lang, voiceURI: v.name, localService: true, default: false };
        });
        synth.dispatchEvent(new Event("voiceschanged"));
      })
      .catch(noop);
  }
})();
