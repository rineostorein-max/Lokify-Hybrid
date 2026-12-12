import {icons} from './assets/icons.js';

export const $ = id => document.getElementById(id);
export const escape = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function glyph(name) {
  const [code,filled] = icons[name] ?? icons.music_note_1_24_regular ?? [983094,false];
  return '<span aria-hidden="true" class="icon'+(filled?' filled':'')+'">'+String.fromCodePoint(code)+'</span>';
}
export const act = (action,label,icon,extra='',key='') =>
  '<button type="button" class="icon-btn '+escape(extra)+'" aria-label="'+escape(label)+'" data-action="'+escape(action)+'" data-key="'+escape(key)+'">'+glyph(icon)+'</button>';
export function art(t, priority=false){
  const img=t?.artworkUrl;
  return '<span class="art">'+glyph('music_note_1_24_regular')+(img?'<img src="'+escape(img)+'" loading="'+(priority?'eager':'lazy')+'" decoding="async" alt="">':'')+'</span>';
}
export function song(t) {
  return '<article class="song"><button type="button" class="song-main" data-action="play" data-key="'+escape(t.id)+'">'+art(t)+'<span class="song-info"><strong class="song-title ellipsis">'+escape(t.title)+'</strong><span class="song-sub ellipsis">'+escape(t.artist)+'</span></span></button>'+act('song-menu','More for '+t.title,'more_vertical_24_regular','song-menu',t.id)+'</article>';
}
export const empty = text=>'<p class="empty">'+escape(text)+'</p>';
const prefix='Lokify.hybrid.';
export const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(prefix+key))??fallback}catch{return fallback}};
export const write=(key,value)=>{try{localStorage.setItem(prefix+key,JSON.stringify(value));return true}catch{return false}};
