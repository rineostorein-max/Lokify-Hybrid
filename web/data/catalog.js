// Editorial list: labels / artists verified through YouTube's public oEmbed.
// These are video embeds, never audio URLs or download sources.
const editorial = [
  ['0Et62HWoy7E', 'Thooki', 'തൂക്കി', 'Arcado · Maalavika Sundar', 'Vaazha 2', 'fresh energy', 'Think Music India'],
  ['27QmkvKQLDk', 'Ada Bommale', 'അട ബൊമ്മാലെ', 'Rzee · Chinmayi Kiranlal', 'Vaazha 2', 'fresh energy', 'Think Music India'],
  ['kzpS-A3QJqE', 'Kaattuchembakam', 'കാട്ടുചെമ്പകം', 'Vishal Mishra · Aavani Malhar', 'Pallichattambi', 'fresh melody', 'Sony Music Malayalam'],
  ['55KzMQB6b18', 'Sulthaan', 'സുൽത്താൻ', 'Shaan Rahman · Anila Rajeev', 'Aadu 3', 'fresh energy', 'Friday Music Company'],
  ['3igIAOJlJ2s', 'Asalayavale', 'അസലായവളെ', 'Jakes Bejoy · Sid Sriram', 'Khalifa', 'fresh energy', 'Jakes Bejoy - Topic'],
  ['z10BLYwETlM', 'Maanthrikam', 'മാന്ത്രികം', 'Vishnu Vijay · M. G. Sreekumar', 'Bethlehem Kudumba Unit', 'fresh melody', 'Vishnu Vijay - Topic'],
  ['1HYtMUY_Omc', 'Nenchaadiye', 'നെഞ്ചാടിയേ', 'Ankit Menon · Nihal Sadiq', 'Prempaatta', 'fresh melody', 'Ankit Menon - Topic'],
  ['SFnp52N0qTY', 'Flesh & Blood', '', 'Jakes Bejoy · Baby Jean · Zeba Tommy', 'I’m Game (Malayalam)', 'fresh energy', 'Jakes Bejoy - Topic'],
  ['PXU61rNbbXA', 'Vellarathaaram', 'വെള്ളാരത്താരം', 'Justin Prabhakaran · Vineeth Sreenivasan', 'Sarvam Maya', 'fresh melody', 'Justin Prabhakaran - Topic'],
  ['2JFwdefFUzA', 'Chatha Pacha Title Track', 'ചത്ത പച്ച', 'Shankar Mahadevan · Siddharth Mahadevan · Fejo', 'Chatha Pacha', 'fresh energy', 'T-Series Malayalam'],
  ['d46YA-fte8g', 'Yakshiye Chiri', 'യക്ഷിയേ ചിരി', 'Sam C. S.', 'Karakkam', 'fresh energy', 'T-Series Malayalam'],
  ['Wh3hPaYgKHA', 'Kiliye', 'കിളിയേ', 'K. S. Harisankar · Anila Rajeev', 'ARM', 'melody', 'Think Music India'],
  ['3r_ZNfAl7yY', 'Neela Nilave', 'നീല നിലവേ', 'Kapil Kapilan', 'RDX', 'melody', 'Saregama Malayalam'],
  ['epAFDEJImrU', 'Darshana', 'ദർശന', 'Hesham Abdul Wahab · Darshana Rajendran', 'Hridayam', 'melody', 'Think Music India'],
  ['kAP72G5R4H8', 'Cherathukal', 'ചെരാതുകൾ', 'Sithara Krishnakumar · Sushin Shyam', 'Kumbalangi Nights', 'melody', 'BHAVANA STUDIOS'],
  ['NF9Hr1-wNho', 'Kuthanthram', 'കുതന്ത്രം', 'Sushin Shyam · Vedan', 'Manjummel Boys', 'energy', 'Vedan - Topic'],
  ['tOM-nWPcR4U', 'Illuminati', 'ഇല്ലുമിനാറ്റി', 'Dabzee · Sushin Shyam', 'Aavesham', 'energy', 'Think Music India'],
];

const tagList = tags => Object.freeze(['malayalam', ...tags.split(' ')]);
export const editorialTracks = Object.freeze(editorial.map(
  ([videoId,title,malayalam,artist,album,tags,channel]) => Object.freeze({
    id: videoId, title, malayalam, artist, album, channel, language:'ml',
    kind:'song', tags:tagList(tags), artworkUrl:`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    sourceUrl:`https://www.youtube.com/watch?v=${videoId}`, audioUrl:null,
    videoId, duration:null, source:'official-youtube',
  }),
));

export const licensedTracks = Object.freeze([Object.freeze({
  id:'commons-pulikkottum', title:'Pulikkottum Panamthengem',
  malayalam:'പുലിക്കോട്ടും പനന്തേങ്ങേം', artist:'Sathish Kalathil · Suno-generated audio',
  album:'Kannin Chirakiloru Mazhatthulli', kind:'song', language:'ml',
  tags:tagList('melody licensed'), audioUrl:new URL('./media/Pulikkottum_Panamthengem.ogg',import.meta.url).href,
  sourceUrl:'https://commons.wikimedia.org/wiki/File:Pulikkottum_Panamthengem.ogg',
  license:'CC BY-SA 4.0', licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',
  artworkUrl:null, videoId:null, duration:195, source:'licensed-audio',
})]);
