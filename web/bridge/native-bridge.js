let handler = null;
const listeners = new Set();
function connect(){
  if (typeof window.flutter_inappwebview?.callHandler !== 'function') return;
  handler = window.flutter_inappwebview.callHandler.bind(window.flutter_inappwebview);
  window.dispatchEvent(new Event('lokify:bridge-ready'));
}
window.addEventListener('flutterInAppWebViewPlatformReady',connect);
window.addEventListener('lokify:native-state',({detail})=>{
  if (!detail || typeof detail !== 'object') return;
  for(const cb of listeners) cb(detail);
});
connect();
export const hasNative = ()=>handler!==null;
export const listenNative = cb => {
  listeners.add(cb);
  return ()=>listeners.delete(cb);
};
export async function native(action, fields={}){
  if (!handler) throw Error('Native audio is unavailable in this browser.');
  let timer;
  const waitMs=action==='download'?125000:18000;
  try {
    const result=await Promise.race([handler('lokify',{...fields,action}),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Android did not respond.')),waitMs);
    })]);
    if(result?.ok!==true) throw Error(typeof result?.error==='string'?result.error:'Android could not complete the request.');
    return result;
  } finally {clearTimeout(timer)}
}
