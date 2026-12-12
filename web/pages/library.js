import {empty,escape,song} from '../ui.js';
export function library(state){
  const buttons=[['downloads','Downloads'],['liked','Liked songs'],['recent','Recently played'],['create-folder','Create folder']];
  return '<div class="shortcuts"><div class="shortcut-grid">'+buttons.map(([id,name])=>'<button type="button" class="tonal" data-action="'+id+'">'+name+'</button>').join('')+'</div></div><h2 class="section-title">Library</h2>'+
    (state.folders.length?'<section class="tile-group">'+state.folders.map((f,i)=>'<button class="tile" type="button" data-action="folder" data-key="'+i+'">'+escape(f.name)+' <span>('+f.tracks.length+')</span></button>').join('')+'</section>':empty('No folder'));
}
export const savedPage = items => items.length ? items.map(song).join('') : empty('No songs here yet.');
