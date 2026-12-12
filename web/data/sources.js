import { editorialTracks, licensedTracks } from './catalog.js';
import { catalogFeeds } from './config.js';

const root = new URL('../', import.meta.url);
const preferencesKey = 'lokify/data-sources/v1';
const flags = { youtube: true, licensed: true, updates: true };
const videoID = /^[A-Za-z0-9_-]{11}$/;
const allowedAudioExtensions = /\.(?:ogg|opus|mp3|m4a|aac|wav|flac)$/i;
const MAX_FEED = 512 * 1024;
const MAX_ENTRIES = 300;

export const bundledTracks = Object.freeze([...editorialTracks, ...licensedTracks]);

export function getSourcePreferences() {
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(preferencesKey) || '{}');
    return Object.fromEntries(Object.entries(flags).map(([k,v]) => [k, typeof saved?.[k] === 'boolean' ? saved[k] : v]));
  } catch {
    return {...flags};
  }
}
export function setSourceEnabled(id, enabled) {
  if (!Object.hasOwn(flags, id) || typeof enabled !== 'boolean') return false;
  const next = {...getSourcePreferences(), [id]: enabled};
  try {
    if (!globalThis.localStorage) return false;
    localStorage.setItem(preferencesKey, JSON.stringify(next)); return true;
  } catch { return false; }
}

export function listSources() {
  const prefs = getSourcePreferences();
  return [
    {id:'youtube', name:'YouTube • Official music', label:'YouTube • Official music', enabled:prefs.youtube,
      available:true, endpoint:'https://www.youtube.com/embed/', url:'https://www.youtube.com/',
      detail:'Verified artist and label uploads, played in the official on-screen player. No background audio or download.'},
    {id:'licensed', name:'Licensed audio', label:'Licensed audio', enabled:prefs.licensed,
      available:true, endpoint:'data/media/', url:licensedTracks[0].sourceUrl,
      detail:'Direct audio that may be played, saved and downloaded; attribution is included.'},
    {id:'updates', name:'Maintainer catalog', label:'Maintainer catalog', enabled:prefs.updates,
      available: catalogFeeds.length > 0, endpoint:catalogFeeds.join(', ') || null, url:null,
      detail:catalogFeeds.length ? 'Authorized same-origin JSON feeds, in configured failover order.' : 'No live provider configured. Using the built-in official Malayalam catalog.'},
  ];
}

function normalize(str) {
  return String(str ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{Letter}\p{Mark}\p{Number}]+/gu,' ').trim();
}

export function filterTracks(tracks, query = '') {
  const terms = normalize(String(query).slice(0, 150)).split(' ').filter(Boolean);
  if (!terms.length) return tracks.slice();
  const score = t => {
    const title = normalize(t.title);
    const ml = normalize(t.malayalam);
    const full = normalize([t.title, t.malayalam, t.artist, t.album, t.channel, ...t.tags].join(' '));
    return terms.every(w => full.includes(w)) ? terms.reduce((n,w) => n + (title.includes(w) || ml.includes(w) ? 3 : 1), 0) : 0;
  };
  return tracks.map(t => [t,score(t)]).filter(([,s]) => s > 0).sort((a,b) => b[1]-a[1]).map(([t]) => t);
}

const clean = (v,max=150) => typeof v === 'string' ? v.trim().slice(0,max) : '';
const disallowed = /(?:^|[^\p{L}\p{N}])(?:shorts?|vlog|trailer|teaser|promo|advertisement|reaction|interview)(?:$|[^\p{L}\p{N}])/iu;
function localUrl(value, prefix, extensions) {
  if (typeof value !== 'string' || !value || /%2f|%5c/i.test(value)) return null;
  try {
    const url = new URL(value, root);
    if (url.protocol !== 'https:' || url.origin !== root.origin ||
      !url.pathname.startsWith(new URL(prefix,root).pathname) ||
      !extensions.test(url.pathname) || url.search || url.hash || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}
function externalAttribution(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
export function validateFeedTrack(raw) {
  if (!raw || raw.kind !== 'song' || raw.language !== 'ml' || !Number.isFinite(raw.duration) ||
     raw.duration < 60 || raw.duration > 3600 || raw.official !== true) return null;
  const title = clean(raw.title);
  const id = clean(raw.id,80);
  if (!title || !/^[A-Za-z0-9_-]{1,80}$/.test(id) || disallowed.test(title)) return null;
  const artist = clean(raw.artist), album = clean(raw.album);
  if (!artist) return null;
  const videoId = typeof raw.videoId === 'string' && videoID.test(raw.videoId) ? raw.videoId : null;
  const license = clean(raw.license,60);
  const licenseUrl = externalAttribution(raw.licenseUrl);
  const sourceUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : externalAttribution(raw.sourceUrl);
  // Native audio comes only from an explicit same-origin licensed-media folder.
  const audioUrl = !videoId && license && licenseUrl && sourceUrl ?
    localUrl(raw.audioUrl, 'data/media/', allowedAudioExtensions) : null;
  if (!videoId && !audioUrl) return null;
  return {
    id:videoId || id, title, malayalam:clean(raw.malayalam), artist, album, channel:clean(raw.channel),
    kind:'song', language:'ml',
    tags:['malayalam',...(Array.isArray(raw.tags) ? raw.tags.filter(t => typeof t === 'string').slice(0,12).map(t => clean(t,30).toLowerCase()) : [])],
    artworkUrl:videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` :
      localUrl(raw.artworkUrl, 'data/art/', /\.(?:png|jpg|jpeg|webp|avif)$/i),
    audioUrl, videoId, duration:Math.floor(raw.duration), sourceUrl,
    license:audioUrl ? license : null, licenseUrl:audioUrl ? licenseUrl : null,
    source:videoId ? 'official-youtube' : 'licensed-audio',
  };
}

let lastGood = [];
let inflight = null;
async function readFeed(response) {
  if (!response.ok || !/^application\/json(?:;|$)/i.test(response.headers.get('content-type') ?? '')) throw Error('feed unavailable');
  if (Number(response.headers.get('content-length')) > MAX_FEED) throw Error('oversize feed');
  const reader = response.body?.getReader();
  if (!reader) throw Error('feed unavailable');
  let count = 0, text = '';
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.length;
      if (count > MAX_FEED) throw Error('oversize feed');
      text += decoder.decode(value, {stream:true});
    }
  } finally { void reader.cancel().catch(() => {}); }
  const payload = JSON.parse(text + decoder.decode());
  if (!Array.isArray(payload?.tracks)) throw Error('invalid feed schema');
  return payload.tracks.slice(0,MAX_ENTRIES).map(validateFeedTrack).filter(Boolean);
}
async function fetchFirstFeed() {
  // Fall back on transport failure, invalid JSON, an empty or wholly rejected
  // catalog. Bad feeds never erase the bundled entries or the last good feed.
  for (const candidate of catalogFeeds.slice(0,3)) {
    const url = localUrl(candidate, 'data/', /\.json$/i);
    if (!url) continue;
    const ctl = new AbortController();
    const timeout = setTimeout(() => ctl.abort(), 2400);
    try {
      const response = await fetch(url, {signal:ctl.signal, cache:'no-cache', redirect:'error', credentials:'omit'});
      const tracks = await readFeed(response);
      if (tracks.length) { lastGood = tracks; return lastGood; }
    } catch { /* Try the next configured source. */ }
    finally { clearTimeout(timeout); }
  }
  return lastGood;
}
function enabledTracks(tracks, prefs) {
  const unique = new Map();
  for (const track of tracks) {
    if ((track.videoId && !prefs.youtube) || (track.audioUrl && !prefs.licensed)) continue;
    if (!unique.has(track.id)) unique.set(track.id, track);
  }
  return [...unique.values()];
}
export async function getHomeTracks({ refresh = false } = {}) {
  const prefs = getSourcePreferences();
  if (prefs.updates && catalogFeeds.length && (refresh || !lastGood.length)) {
    inflight ??= fetchFirstFeed().finally(() => { inflight = null; });
    await inflight;
  }
  return enabledTracks([...(prefs.updates ? lastGood : []), ...bundledTracks], prefs);
}
export async function searchTracks(query) {
  return filterTracks(await getHomeTracks(), query);
}
