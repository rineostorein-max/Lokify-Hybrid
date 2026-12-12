// Runs only at the trusted project URL in the top-level WebView document.
// Retains the public PWA bridge shape without granting Android capabilities to iframes.
const bridgeScript = r'''
(() => {
  if (window !== window.top || location.origin !== 'https://rineostorein-max.github.io'
      || !location.pathname.startsWith('/Lokify-Hybrid/')
      || !window.LokifyNative || window.flutter_inappwebview?.callHandler) return;
  const transport = window.LokifyNative;
  const pending = new Map();
  let serial = 0;
  transport.onmessage = (event) => {
    try {
      const packet = JSON.parse(event.data);
      const entry = pending.get(packet.id);
      if (entry) {
        clearTimeout(entry.timeout);
        pending.delete(packet.id);
        entry.resolve(packet.response);
      }
    } catch (_) {}
  };
  window.flutter_inappwebview = {
    callHandler(handler, request) {
      if (handler !== 'lokify' || pending.size >= 8) {
        return Promise.resolve({ok: false, error: 'Unknown or busy native bridge.'});
      }
      const id = ++serial;
      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          pending.delete(id);
          resolve({ok: false, error: 'Android did not respond in time.'});
        }, 120000);
        pending.set(id, {resolve, timeout});
        try {
          transport.postMessage(JSON.stringify({id, request}));
        } catch (_) {
          clearTimeout(timeout);
          pending.delete(id);
          resolve({ok:false, error:'Android bridge unavailable.'});
        }
      });
    },
  };
  window.dispatchEvent(new Event('flutterInAppWebViewPlatformReady'));
})();
''';
