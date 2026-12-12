import {escape} from '../ui.js';
import {listSources} from '../data/sources.js';
export async function dataLibrary() {
  const url = new URL('data-library.html', import.meta.url);
  const response = await fetch(url,{credentials:'omit',redirect:'error'});
  if (!response.ok) throw Error('Sources could not load.');
  const markup = await response.text();
  const rows=listSources().map(s=>'<div class="tile"><label class="tile-copy"><span><strong>'+escape(s.label)+'</strong><small>'+escape(s.detail)+(s.endpoint?' · '+escape(s.endpoint):'')+'</small></span><input aria-label="'+escape(s.label)+'" class="source-toggle" data-key="'+escape(s.id)+'" type="checkbox" '+(s.enabled?'checked':'')+(s.available?'':' disabled')+'></label></div>').join('');
  return markup.replace('<div class="tile-group" id="source-rows"></div>', '<div class="tile-group" id="source-rows">'+rows+'</div>');
}
