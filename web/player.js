import {$,act,art,escape,glyph} from './ui.js';
import {hasNative,listenNative,native} from './bridge/native-bridge.js';
const island='M24 2.6c2.8 0 4.2 3.1 6.1 3.8s5.3-.6 7.3.9 1.6 4.9 2.9 6.6 4.6 2.4 5.1 5-.9 4.4-.9 6.5 2 5.1 1 7.4-4.3 2.6-5.8 4.2-1.8 4.9-4.2 6-5.1-.7-7.3.1-3.5 2.6-6.2 2.7-4.1-2.7-6.2-3.6-5.6.9-7.6-.9-1.4-4.8-2.8-6.7-4.5-2-5-4.8 1.1-5 1.1-7.2S-.1 19 .9 16.9s4.2-2.7 5.6-4.4S7.3 7.3 9.8 6.4s5.1 1 7.5.1S21.4 2.6 24 2.6Z';
const time=s=>{const n=Math.max(0,Math.floor(Number(s)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
let selected=null, playing=false, second=0, duration=0, mode=null, queue=[], selecting=false, videoOpen=false, repeat=false, shuffle=false;
let hooks={};
const audio=$('audio');

export function initPlayer(cfg){
  hooks=cfg;
  for(const event of ['play','pause','timeupdate','durationchange','loadedmetadata','ended','error']){
    audio.addEventListener(event,()=>{if(mode!=='web')return;if(event==='error'){playing=false;hooks.notice('This audio could not be loaded.');}else{playing=!audio.paused&&!audio.ended;second=audio.currentTime;duration=Number.isFinite(audio.duration)?audio.duration:(selected?.duration||0);}
      update();
      if(event==='ended') void (async()=>{if(repeat&&selected)await play(selected);else if(queue.findIndex(t=>t.id===selected?.id)<queue.length-1)await advance(1)})().catch(e=>hooks.notice(e.message));
    });
  }
  if ('mediaSession' in navigator) {
    for(const [action,fn] of [['play',()=>toggle(true)],['pause',()=>toggle(false)],['previoustrack',()=>advance(-1)],['nexttrack',()=>advance(1)],['seekto',e=>seek(e.seekTime)]]) try {
      navigator.mediaSession.setActionHandler(action,(e)=>{if(mode==='web')void Promise.resolve(fn(e)).catch(err=>hooks.notice(err.message));});
    } catch {}
  }
  listenNative(applyNative);
  const restore=async()=>{try{const s=await native('state');applyNative(s.state??s);}catch{}};
  window.addEventListener('lokify:bridge-ready',restore);
  if(hasNative()) void restore();
}
function applyNative(s){
  if (!s || (!s.track && mode!=='native')) return;
  if(s.track && !selected) {selected=s.track; mode='native'; render();}
  if(mode!=='native'||(s.track?.id && s.track.id!==selected?.id)) return;
  playing=s.playing===true;second=Number(s.position)||0;duration=Number(s.duration)||selected?.duration||0;update();
}
export function currentTrack(){return selected}
export function playerVisible(){return !$('player').hidden}
export function expand(){
  if(!selected)return;
  if(!playerVisible()){ $('player').hidden=false; renderPlayer(); }
}
export function closePlayer(){
  if(videoOpen){videoOpen=false;renderPlayer();update();return true;}
  if(!playerVisible())return false;
  $('player').hidden=true;$('player').replaceChildren();return true;
}
function iframe(t){
  return '<iframe class="embed-frame" title="Official YouTube player: '+escape(t.title)+'" src="https://www.youtube-nocookie.com/embed/'+t.videoId+'?playsinline=1" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><p class="subtext">Use the player above for the full video. If embedding is unavailable, <a href="'+escape(t.sourceUrl)+'" target="_blank" rel="noopener noreferrer">watch on YouTube</a>.</p>';
}
export async function play(t,items){
  if (!t||selecting) return;
  if (!t.audioUrl && !/^[A-Za-z0-9_-]{11}$/.test(t.videoId??'')) throw Error('No playable source for this song.');
  selecting=true;
  try {
    if(mode==='native' && !t.audioUrl) await native('stop');
    audio.pause();
    selected=t;playing=false;duration=t.duration||0;second=0;videoOpen=false;
    if(items?.length) queue=items;
    mode=t.audioUrl?(hasNative()?'native':'web'):'youtube';
    if(mode==='youtube'){videoOpen=true;expand();render();}
    else {
      render();
      if(mode==='native'){
        const s=await native('play',{track:t}); if(s.state)applyNative(s.state);
      }else{
        audio.src=t.audioUrl;
        if('mediaSession' in navigator && 'MediaMetadata' in window) navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist});
        await audio.play();
      }
    }
    hooks.onTrack?.(t);
  }finally{selecting=false;update();}
}
export async function toggle(next=!playing){
  if(!selected)return;
  if(mode==='youtube'){if(!playerVisible())expand();else if(!videoOpen){videoOpen=true;renderPlayer();}return}
  if(mode==='native'){const s=await native(next?'resume':'pause');if(s.state) applyNative(s.state);}
  else if(mode==='web'){if(next)await audio.play();else audio.pause();}
}
export async function seek(value){
  const seconds=Number(value);
  if(!Number.isFinite(seconds)||seconds<0||mode==='youtube')return;
  if(mode==='native')await native('seek',{seconds});
  else audio.currentTime=seconds;
}
export async function advance(by){
  if(!queue.length)return;
  const i=queue.findIndex(t=>t.id===selected?.id);
  const n=shuffle&&queue.length>1?(i+1+Math.floor(Math.random()*(queue.length-1)))%queue.length:(i+by+queue.length)%queue.length;
  await play(queue[n]);
}
export async function download(t){
  if(!t?.audioUrl)throw Error('YouTube songs are not available for download.');
  if(hasNative()){await native('download',{track:t});return true;}
  const url=new URL(t.audioUrl,location.href);
  if(url.origin!==location.origin)throw Error('This source is not available for download.');
  const a=document.createElement('a');a.href=url.href;a.download=decodeURIComponent(url.pathname.split('/').pop());a.click();return false;
}
export function playerFlag(k){
  if(k==='shuffle')shuffle=!shuffle;
  if(k==='repeat')repeat=!repeat;
  for(const b of $('player').querySelectorAll('[data-action="'+k+'"]'))b.setAttribute('aria-pressed',k==='repeat'?repeat:shuffle);
}
function render(){renderMini();if(playerVisible())renderPlayer();update();}
function renderMini(){
  const mini=$('mini');
  mini.hidden=!selected; $('screen').classList.toggle('has-mini',!!selected);
  if(!selected)return;
  mini.innerHTML='<button class="mini-main" type="button" data-action="open-player" aria-label="Open now playing">'+art(selected)+'<span class="song-info"><strong class="song-title ellipsis">'+escape(selected.title)+'</strong><span class="song-sub ellipsis">'+escape(selected.artist)+'</span></span></button><button type="button" class="icon-btn mini-ring" data-action="toggle" aria-label="Play"><span data-play-icon></span><svg aria-hidden="true" viewBox="0 0 48 48"><path pathLength="100" d="'+island+'"/><path class="progress" pathLength="100" d="'+island+'"/></svg></button>'+act('next','Next','next_24_filled');
}
function renderPlayer(){
  const t=selected;
  if(!t)return;
  const box=$('player');
  const pending=t.videoId&&videoOpen;
  box.innerHTML='<div class="player-head">'+act('close-player','Back','arrow_left_24_regular')+'Now playing</div><div class="player-main">'+
    (pending?iframe(t):'<button type="button" class="large-art art" data-action="'+(t.videoId?'watch-video':'open-lyrics')+'" aria-label="'+(t.videoId?'Play music video':'Lyrics')+'">'+art(t,true)+'</button>')+
    '<div class="player-info"><h2>'+escape(t.title)+'</h2><p>'+escape(t.artist)+'</p></div><div class="player-actions">'+
    (t.audioUrl?'<button type="button" data-action="download" data-key="'+escape(t.id)+'">↓ Download</button>':'')+
    '<button type="button" data-action="save-song" data-key="'+escape(t.id)+'">Add to playlist</button><button type="button" data-action="like" data-key="'+escape(t.id)+'">Like</button>'+
    (t.license?'<a href="'+escape(t.sourceUrl)+'" target="_blank" rel="noopener noreferrer">'+escape(t.license)+'</a>':'')+'</div>'+
    (pending?'':'<div class="progress-group"><input aria-label="Playback position" class="timeline" type="range" id="seek" min="0" max="1" value="0"><div class="times"><span id="elapsed">0:00</span><span id="duration">0:00</span></div></div><div class="player-controls">'+act('shuffle','Shuffle','shuffle_24_regular')+act('prev','Previous','previous_24_regular')+'<button type="button" class="icon-btn main-play" data-action="toggle" aria-label="Play"><span data-play-icon></span></button>'+act('next','Next','next_24_regular')+act('repeat','Repeat','arrow_repeat_all_24_regular')+'</div>')+
    '<button class="player-lyrics" type="button" data-action="open-lyrics">♫ &nbsp; No lyrics</button></div>';
  for(const b of box.querySelectorAll('[data-action="shuffle"],[data-action="repeat"]')) b.setAttribute('aria-pressed',b.dataset.action==='shuffle'?shuffle:repeat);
  update();
}
function update(){
  $('mini').dataset.playing=playing;
  const percent=duration>0?Math.min(100,100*second/duration):0;
  $('mini').querySelector('.progress')?.setAttribute('stroke-dashoffset',String(100-percent));
  for(const span of document.querySelectorAll('[data-play-icon]')){
    const next=playing?'pause_24_filled':'play_24_filled';
    if(span.dataset.current!==next){span.innerHTML=glyph(next);span.dataset.current=next;span.parentElement.setAttribute('aria-label',playing?'Pause':'Play');}
  }
  const scrub=$('seek');
  if(scrub){scrub.disabled=mode==='youtube';scrub.max=String(duration||1);if(scrub!==document.activeElement)scrub.value=String(second);$('elapsed').textContent=time(second);$('duration').textContent=time(duration);}
  if(mode==='web'&&'mediaSession' in navigator&&duration>0&&Number.isFinite(duration)){
    try{navigator.mediaSession.playbackState=playing?'playing':'paused';navigator.mediaSession.setPositionState({duration,position:Math.min(second,duration)});}catch{}
  }
}
