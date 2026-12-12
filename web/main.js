import {$,act,empty,escape,glyph,read,write} from './ui.js';
import {home} from './pages/home.js';
import {searchPage,searchResults} from './pages/search.js';
import {settings,about} from './pages/settings.js';
import {library,savedPage} from './pages/library.js';
import {dataLibrary} from './pages/data-library.js';
import {bundledTracks,getHomeTracks,searchTracks,setSourceEnabled} from './data/sources.js';
import {advance,closePlayer,currentTrack,download,expand,initPlayer,play,playerFlag,seek,toggle} from './player.js';
import {hasNative,native} from './bridge/native-bridge.js';

const tabs=[['home','Home','home'],['search','Search','search'],['library','Library','book'],['settings','Settings','settings']];
const titles={about:'About','data-library':'Data Sources Library',downloads:'Downloads',liked:'Liked songs',recent:'Recently played',lyrics:'Lyrics','create-folder':'Create folder'};
const registered=new Map(bundledTracks.map(t=>[t.id,t]));
let tracks=[],activeList=[],route='home',arg='',mood='all',rotation=0,limit=16,query='',sequence=0,searchCycle=0,shownToast;
const state={theme:read('theme','dark'),quality:read('quality','auto'),folders:read('folders',[]),liked:read('liked',[]),recent:read('recent',[]),downloads:read('downloads',[])};
const system=matchMedia('(prefers-color-scheme: dark)');
function theme(){document.documentElement.dataset.mode=state.theme==='system'?(system.matches?'dark':'light'):state.theme;}
system.addEventListener('change',theme);theme();
const notice=text=>{clearTimeout(shownToast);$('toast').textContent=text;$('toast').hidden=false;shownToast=setTimeout(()=>$('toast').hidden=true,3300);};
const record=(key,t)=>{state[key]=[t.id,...state[key].filter(id=>id!==t.id)].slice(0,500);write(key,state[key]);};
initPlayer({notice,onTrack:t=>record('recent',t)});
async function load(refresh=false){
  tracks=await getHomeTracks({refresh});
  for(const t of tracks) registered.set(t.id,t);
}
function nav(){
  const active=tabs.some(([id])=>id===route)?route:['downloads','liked','recent','folder','create-folder'].includes(route)?'library':['artist'].includes(route)?'home':'settings';
  $('nav').innerHTML=tabs.map(([id,name,icon])=>'<button class="nav-item" type="button" data-action="nav" data-key="'+id+'" data-active="'+(id===active)+'" aria-current="'+(id===active?'page':'false')+'" aria-label="'+name+'"><span class="nav-pill">'+glyph(icon+'_24_'+(id===active?'filled':'regular'))+'</span><span class="nav-label">'+name+'</span></button>').join('');
}
function fromIDs(list){return (list??[]).map(id=>registered.get(id)).filter(Boolean);}
function page(which='home',value='',push=true){
  route=which;arg=value;nav();
  if(push)history.pushState({route,arg},'', '#'+encodeURIComponent(route));
  void render().catch(e=>notice(e.message));
}
$('back').innerHTML=glyph('arrow_left_24_regular');
$('back').addEventListener('click',()=>history.state?.route&&history.length>1?history.back():page('settings'));
history.replaceState({route:'home',arg:''},'');
window.addEventListener('popstate',e=>{if(closePlayer()){page(e.state?.route??'home',e.state?.arg??'',false);return;}page(e.state?.route??'home',e.state?.arg??'',false)});
async function render(keepScroll=false){
  const renderID=++sequence;
  const screen=$('screen'),scroll=screen.scrollTop;
  const main=tabs.some(([id])=>id===route);
  $('back').hidden=main;
  $('title').textContent=route==='home'?'Lokify':route==='folder'?state.folders[Number(arg)]?.name??'Library':route==='artist'?arg:titles[route]??tabs.find(([id])=>id===route)?.[1]??'Lokify';
  let html='';
  switch(route){
    case 'home':activeList=tracks.filter(t=>mood==='all'||t.tags.includes(mood));html=home(tracks,{mood,rotation,limit});break;
    case 'search':html=searchPage();break;
    case 'settings':html=settings(state);break;
    case 'about':html=about();break;
    case 'data-library':html=await dataLibrary();break;
    case 'library':html=library(state);break;
    case 'create-folder':html='<form id="folder-form"><label for="folder-name" class="section-title">Folder name</label><input id="folder-name" class="field" maxlength="50" required><p class="section-gap"><button class="tonal" type="submit">Create</button></p></form>';break;
    case 'downloads':html=savedPage(activeList=fromIDs(state.downloads));break;
    case 'liked':html=savedPage(activeList=fromIDs(state.liked));break;
    case 'recent':html=savedPage(activeList=fromIDs(state.recent));break;
    case 'folder':html=savedPage(activeList=fromIDs(state.folders[Number(arg)]?.tracks));break;
    case 'artist':html=savedPage(activeList=tracks.filter(t=>t.artist===arg));break;
    case 'lyrics':{const t=currentTrack();html='<div class="player-info"><h2>'+escape(t?.title)+'</h2><p>'+escape(t?.artist)+'</p></div>'+empty('No lyrics available.');break;}
    default:html=empty('Page not found.');
  }
  if(renderID!==sequence)return;
  screen.innerHTML=html;screen.scrollTop=keepScroll?scroll:0;
  if(route==='home'){
    const carousel=$('hero-track');
    carousel?.addEventListener('scroll',()=>{
      const cards=[...carousel.querySelectorAll('.hero-card')];
      if(!cards.length)return;
      let nearest=0;
      for(let i=1;i<cards.length;i++)if(Math.abs(cards[i].offsetLeft-cards[0].offsetLeft-carousel.scrollLeft)<Math.abs(cards[nearest].offsetLeft-cards[0].offsetLeft-carousel.scrollLeft)) nearest=i;
      for(const dot of screen.querySelectorAll('.dots button'))dot.setAttribute('aria-current',Number(dot.dataset.key)===nearest);
    },{passive:true});
  }
  if(route==='search'&&query){$('search-input').value=query;void doSearch();}
}
async function doSearch(){
  const n=++searchCycle,snapshot=query;
  const found=snapshot?await searchTracks(snapshot):[];
  if(n!==searchCycle||route!=='search'||snapshot!==query)return;
  for(const t of found)registered.set(t.id,t);
  $('search-results').innerHTML=searchResults(activeList=found,snapshot);
}
let inputTimer;
document.addEventListener('input',event=>{
  if(event.target.id==='search-input'){query=event.target.value.trim();clearTimeout(inputTimer);inputTimer=setTimeout(()=>void doSearch().catch(e=>notice(e.message)),125);}
});
document.addEventListener('submit',e=>{
  if(e.target.id==='search-form'){e.preventDefault();clearTimeout(inputTimer);void doSearch().catch(err=>notice(err.message));}
  if(e.target.id==='folder-form'){
    e.preventDefault();const name=$('folder-name').value.trim();if(!name)return;
    if(state.folders.some(f=>f.name.toLowerCase()===name.toLowerCase())){notice('That folder already exists.');return;}
    state.folders.push({name,tracks:[]});write('folders',state.folders);page('library', '',false);
  }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='theme'){state.theme=el.value;write('theme',el.value);theme();}
  if(el.id==='quality'){state.quality=el.value;write('quality',el.value);notice('The current audio source offers one quality.');}
  if(el.id==='seek') void seek(el.value).catch(err=>notice(err.message));
  if(el.matches('.source-toggle')){setSourceEnabled(el.dataset.key,el.checked);void load().catch(err=>notice(err.message));}
});
function menu(text,items){
  const dialog=document.createElement('dialog');
  dialog.innerHTML='<h2>'+escape(text)+'</h2><div class="tile-group">'+items.map(([id,key,title])=>'<button class="tile" type="button" data-action="'+id+'" data-key="'+escape(key)+'">'+escape(title)+'</button>').join('')+'</div><footer><button class="tonal" data-action="close-dialog">Close</button></footer>';
  document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}
async function click(e){
  const b=e.target.closest('button[data-action]');
  if(!b)return;
  const {action,key}=b.dataset,t=registered.get(key);
  const dialog=b.closest('dialog');if(dialog&&action!=='close-dialog')dialog.close();
  switch(action){
    case 'nav':closePlayer();page(key);break;
    case 'about':case 'data-library':case 'downloads':case 'liked':case 'recent':case 'create-folder':page(action);break;
    case 'folder':case 'artist':page(action,key);break;
    case 'mood':mood=key;limit=16;await render();break;
    case 'refresh':rotation++;await load(true);await render(true);notice('Suggestions refreshed.');break;
    case 'hero':$('hero-track').children[Number(key)]?.scrollIntoView({behavior:'smooth',inline:'start',block:'nearest'});break;
    case 'more':limit+=16;await render(true);break;
    case 'play':await play(t,activeList);break;
    case 'toggle':await toggle();break;
    case 'watch-video':await toggle(true);break;
    case 'open-player':expand();break;
    case 'close-player':closePlayer();break;
    case 'open-lyrics':closePlayer();if(!$('player').hidden)closePlayer();page('lyrics');break;
    case 'next':await advance(1);break;
    case 'prev':await advance(-1);break;
    case 'shuffle':case 'repeat':playerFlag(action);break;
    case 'like':if(t){if(state.liked.includes(t.id)){state.liked=state.liked.filter(id=>id!==t.id);write('liked',state.liked);notice('Removed from Liked songs.');}else{record('liked',t);notice('Added to Liked songs.');} if(route==='liked')await render(true);}break;
    case 'download':{const confirmed=await download(t);if(confirmed)record('downloads',t);notice(confirmed?'Saved to Downloads.':'Download requested. Check your browser downloads.');break;}
    case 'close-dialog':dialog?.close();break;
    case 'song-menu':if(t)menu(t.title,[['like',t.id,state.liked.includes(t.id)?'Unlike':'Like'],['save-song',t.id,'Add to playlist'],...(t.audioUrl?[['download',t.id,'Download']]:[])]);break;
    case 'save-song':if(t){if(!state.folders.length){notice('Create a folder in Library first.');break;}menu('Add to playlist',state.folders.map((f,i)=>['save-to',i+':'+t.id,f.name]));}break;
    case 'save-to':{const split=key.indexOf(':'),f=state.folders[Number(key.slice(0,split))],track=registered.get(key.slice(split+1));if(f&&track){if(!f.tracks.includes(track.id))f.tracks.push(track.id);write('folders',state.folders);notice('Saved to '+f.name+'.');}break;}
    case 'clear-cache':{
      if(!('caches' in window)){notice('No offline cache to clear.');break;}
      for(const k of await caches.keys())if(k.startsWith('lokify-hybrid-'))await caches.delete(k);
      notice('Cache cleared. Your Library was kept.');break;
    }
    case 'share':{
      const url=new URL('./',location.href).href;
      if(hasNative())await native('share',{url});
      else if(navigator.share){try{await navigator.share({title:'Lokify',url});}catch(err){if(err.name!=='AbortError') throw err;}}
      else if(navigator.clipboard){await navigator.clipboard.writeText(url);notice('Lokify link copied.');}
      break;
    }
  }
}
document.addEventListener('click',e=>void click(e).catch(err=>notice(err.message)));
nav();
void load().then(()=>render()).catch(e=>notice(e.message));
if('serviceWorker' in navigator){
  window.addEventListener('load',async()=>{
    try{
      const registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
      const prompt=()=>{if(registration.waiting&&navigator.serviceWorker.controller)$('update').hidden=false;};
      prompt();
      registration.addEventListener('updatefound',()=>registration.installing?.addEventListener('statechange',prompt));
      $('update').addEventListener('click',()=>{
        navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
        registration.waiting?.postMessage('ACTIVATE');
      });
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)void registration.update().catch(()=>{});});
    }catch{}
  },{once:true});
}
