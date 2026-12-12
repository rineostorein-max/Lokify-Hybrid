import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {bundledTracks, searchTracks, validateFeedTrack} from '../web/data/sources.js';

test('catalog offers bilingual search and official entries', async()=>{
  assert.ok(bundledTracks.length>=18);
  assert.equal((await searchTracks('നെഞ്ചാടിയേ'))[0].title,'Nenchaadiye');
  assert.equal((await searchTracks('Asalayavale'))[0].title,'Asalayavale');
  assert.ok(bundledTracks.filter(t=>t.videoId).every(t=>t.audioUrl===null&&/^[\w-]{11}$/.test(t.videoId)));
});
test('authorized audio fixture is present locally',()=>{
  const audio=bundledTracks.find(t=>t.audioUrl);
  assert.ok(audio?.duration>=60);
  assert.equal(fs.readFileSync(new URL(audio.audioUrl)).subarray(0,4).toString(),'OggS');
});
test('rejects non-song, non-Malayalam, short and unsafe feed entries',()=>{
  const item={id:'a',title:'Music',artist:'A',official:true,kind:'song',language:'ml',duration:100,videoId:'0Et62HWoy7E'};
  assert.ok(validateFeedTrack(item));
  for(const overrides of [{duration:59},{title:'Official Trailer'},{kind:'short'},{official:false},{language:'en'},{videoId:'<a>'}]) assert.equal(validateFeedTrack({...item,...overrides}),null);
  assert.equal(validateFeedTrack({...item,audioUrl:'data/media/stolen.mp3'})?.audioUrl,null);
});
test('Service Worker dependencies and install icons exist',()=>{
  const sw=fs.readFileSync(new URL('../web/sw.js',import.meta.url),'utf8');
  for(const [,path] of sw.matchAll(/'((?:index\.html|[\w/-]+\.(?:js|json|css|html|png|woff|ttf)))'/g)) assert.ok(fs.existsSync(new URL('../web/'+path,import.meta.url)),path);
  const manifest=JSON.parse(fs.readFileSync(new URL('../web/manifest.json',import.meta.url),'utf8'));
  for(const icon of manifest.icons){const b=fs.readFileSync(new URL('../web/'+icon.src,import.meta.url)); assert.equal(b.readUInt32BE(16),Number(icon.sizes.split('x')[0]));}
});
