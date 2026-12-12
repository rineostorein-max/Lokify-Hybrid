import {act,art,empty,escape,glyph,song} from '../ui.js';
const chips=[['all','Malayalam'],['melody','Melody'],['energy','Energy'],['fresh','New releases']];
const shift = (arr,n)=>arr.length ? arr.slice(n%arr.length).concat(arr.slice(0,n%arr.length)) : arr;
export function home(tracks,{mood='all',rotation=0,limit=16}={}){
  const filtered=shift(tracks.filter(t=>mood==='all'||t.tags.includes(mood)),rotation);
  const hero=filtered.filter(t=>t.videoId).slice(0,7);
  const shelf = (title,items) => items.length? '<div class="discovery-title"><h2>'+escape(title)+'</h2></div><section class="songs-shelf" aria-label="'+escape(title)+'">'+items.map(song).join('')+'</section>':'';
  const artists=[...new Map(filtered.map(t=>[t.artist,t])).values()].slice(0,8);
  return '<div class="horizontal moods">'+chips.map(([id,label])=>'<button type="button" class="chip" data-action="mood" data-key="'+id+'" aria-pressed="'+(id===mood)+'">'+label+'</button>').join('')+'</div>'+
    (hero.length?'<div class="hero-track" id="hero-track">'+hero.map((t,i)=>'<button class="hero-card" type="button" data-action="play" data-key="'+escape(t.id)+'" aria-label="Play '+escape(t.title)+'">'+art(t,i===0)+'<span class="hero-shade"></span><span class="hero-badge">LOKIFY SELECTS</span><span class="hero-caption"><span><strong>'+escape(t.title)+'</strong><small>'+escape(t.album)+'</small></span><span class="play-disc">'+glyph('play_24_filled')+'</span></span></button>').join('')+'</div><div class="dots">'+hero.map((_,i)=>'<button type="button" data-action="hero" data-key="'+i+'" aria-label="Go to featured song '+(i+1)+'" aria-current="'+(i===0)+'"></button>').join('')+'</div>':'')+
    (!filtered.length?empty('No songs enabled. Check Data Sources in Settings.'):
    shelf('Quick picks',filtered)+shelf('Malayalam songs',shift(filtered,4))+
    '<div class="discovery-title"><h2>Artists</h2></div><div class="horizontal release-shelf">'+artists.map(t=>'<button class="release-card" type="button" data-action="artist" data-key="'+escape(t.artist)+'">'+art(t)+'<strong>'+escape(t.artist)+'</strong></button>').join('')+'</div>'+
    '<div class="discovery-title"><h2>More Malayalam</h2>'+act('refresh','Refresh songs','arrow_clockwise_24_regular')+'</div><section>'+filtered.slice(0,limit).map(song).join('')+'</section>'+
    (limit<filtered.length?'<button type="button" class="tonal" data-action="more" id="more-songs">More songs</button>':''));
}
