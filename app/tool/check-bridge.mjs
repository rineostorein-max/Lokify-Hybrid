import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../lib/bridge_script.dart',import.meta.url),'utf8').split("r'''")[1].split("'''")[0];
function fixture({ origin = 'https://rineostorein-max.github.io', pathname = '/Lokify-Hybrid/', main = true } = {}) {
  let sent;
  let ready;
  const window = {
    LokifyNative: { postMessage: text => { sent = JSON.parse(text); } },
    dispatchEvent(event) { ready = event.type; },
  };
  window.top = main ? window : {};
  vm.runInNewContext(script,{ window,location:{ origin, pathname }, Event, setTimeout, clearTimeout });
  return { window, sent: () => sent, ready: () => ready };
}
for (const state of [
  { origin: 'https://untrusted.invalid' },
  { pathname: '/OtherProject/' },
  { main: false },
]) {
  assert.equal(fixture(state).window.flutter_inappwebview, undefined);
}
const host = fixture();
assert.equal(host.ready(), 'flutterInAppWebViewPlatformReady');
const result = host.window.flutter_inappwebview.callHandler('lokify',{action:'state'});
assert.equal(host.sent().request.action, 'state');
host.window.LokifyNative.onmessage({ data: JSON.stringify({id:host.sent().id,response:{ok:true}}) });
assert.equal((await result).ok, true);
assert.equal((await host.window.flutter_inappwebview.callHandler('wrong',{})).ok, false);
console.log('Bridge contract, readiness, reply routing, and document guards passed.');
