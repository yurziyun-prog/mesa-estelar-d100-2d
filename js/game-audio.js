const soundClips={
 laser:['laser','kenney-scifi-laserSmall_001','kenney-scifi-laserSmall_003'],energy:['energy'],shot:['shot'],hit:['hit'],metal:['metal-hit'],
 melee:['melee'],dice:['dice-throw-1','dice-throw-2'],grab:['dice-grab-1'],
 sciFiOpen:['kenney-scifi-doorOpen_000','kenney-scifi-doorOpen_002'],
 sciFiClose:['kenney-scifi-doorClose_000','kenney-scifi-doorClose_002'],
 alarm:['alarm'],open:['door-open'],close:['door-close'],click:['click'],
 water:['step-splash-recorded-a','step-splash-recorded-b','step-splash-recorded-c'],hen:['sergio-hen'],
 tallGrass:['tall-grass-recorded-a-soft','tall-grass-recorded-b-soft','tall-grass-recorded-c-soft']
};
for(const surface of ['grass','dirt','stone','wood']){
 for(const gait of ['walk','run'])soundClips[surface+'-'+gait]=['a','b'].map(variant=>'step-wasd-'+surface+'-'+gait+'-'+variant);
}
const playingSounds=new Set();
const voiceLevels=new WeakMap();
const actorStepAt=new Map();
const audioPreference='mesa2d-sound-muted';
let soundMuted=localStorage.getItem(audioPreference)==='true';

const audioLevels={master:1,music:1,steps:.60,weather:.75,effects:1};
try{
 const saved=JSON.parse(localStorage.getItem('mesa-audio-levels')||'null');
 for(const key of Object.keys(audioLevels))if(Number.isFinite(saved?.[key]))audioLevels[key]=Math.max(0,Math.min(1,saved[key]));
}catch{}
function drawAudioSettings(root=document.getElementById('audioSettings')){
 const zh=siteLanguage==='zh-CN';
 root.replaceChildren(...Object.entries({master:['Volume geral','总音量'],music:['Música','音乐'],steps:['Passos','脚步声'],weather:['Clima','天气声'],effects:['Efeitos','其他音效']}).map(([key,names])=>{
  const label=document.createElement('label');
  label.className='audio-level';label.textContent=names[zh?1:0];
  const range=document.createElement('input'),value=document.createElement('output');
  range.type='range';range.min=0;range.max=100;range.value=Math.round(audioLevels[key]*100);
  value.textContent=range.value+'%';
  range.oninput=()=>{
   audioLevels[key]=Number(range.value)/100;value.textContent=range.value+'%';
   localStorage.setItem('mesa-audio-levels',JSON.stringify(audioLevels));
   applyAudioLevels();
   refreshGameSoundButton();
  };
  range.setAttribute('aria-label',names[zh?1:0]);
  label.append(range,value);
  return label;
 }));
}
function openGameSound(){
 const dialog=document.getElementById('gameSoundDialog');
 drawAudioSettings(document.getElementById('gameSoundLevels'));
 refreshGameSoundButton();
 dialog.showModal();
}
function applyAudioLevels(){
 if(gameAudioOutput)gameAudioOutput.gain.value=soundMuted?0:audioLevels.master;
 for(const voice of playingSounds){
  const {volume,group}=voiceLevels.get(voice);
  voice.volume=Math.min(1,volume*audioLevels[group]*audioLevels.master);
 }
 updateGameMusic();
}
let stepAudioContext=null,gameAudioOutput=null;
const stepBuffers=new Map();
function unlockGameAudio(){
 const AudioEngine=window.AudioContext||window.webkitAudioContext;
 if(!AudioEngine)return;
 if(!stepAudioContext){
  stepAudioContext=new AudioEngine();
  gameAudioOutput=stepAudioContext.createGain();
  gameAudioOutput.gain.value=soundMuted?0:audioLevels.master;
  gameAudioOutput.connect(stepAudioContext.destination);
  for(const [kind,clips] of Object.entries(soundClips)){
   if(!kind.includes('-walk')&&!kind.includes('-run')&&kind!=='tallGrass'&&kind!=='water')continue;
   for(const clip of clips)fetch('assets/audio/'+clip+'.ogg')
    .then(response=>response.arrayBuffer()).then(bytes=>stepAudioContext.decodeAudioData(bytes))
    .then(buffer=>stepBuffers.set(clip,buffer)).catch(()=>{});
  }
 }
 if(stepAudioContext.state!=='running')stepAudioContext.resume().catch(()=>{});
}
function playGameSound(kind,volume=.32,playbackRate=1,group='effects'){
 const gainLevel=volume*audioLevels[group];
 if(gainLevel<=0||audioLevels.master<=0)return;
 const clips=soundClips[kind];
 if(soundMuted||!clips||playingSounds.size>=8||document.hidden)return;
 const clip=clips[Math.floor(Math.random()*clips.length)];
 const buffer=stepBuffers.get(clip);
 if(buffer&&stepAudioContext?.state==='running'){
  const source=stepAudioContext.createBufferSource(),gain=stepAudioContext.createGain();
  source.buffer=buffer;source.playbackRate.value=playbackRate;gain.gain.value=gainLevel;
  source.connect(gain).connect(gameAudioOutput);source.start();return;
 }
 const voice=new Audio('assets/audio/'+clip+'.ogg');
 voiceLevels.set(voice,{volume,group});
 voice.volume=Math.min(1,gainLevel*audioLevels.master);
 voice.playbackRate=playbackRate;
 const release=()=>playingSounds.delete(voice);
 voice.addEventListener('ended',release,{once:true});
 voice.addEventListener('error',release,{once:true});
 playingSounds.add(voice);
 voice.play().catch(release);
}
function refreshGameSoundButton(){
 const button=document.getElementById('gameSoundButton');
 button.textContent=(soundMuted||audioLevels.master===0?'🔇 ':'🔊 ')+sessionLabel('Som','声音');
 const mute=document.getElementById('gameSoundMute');
 mute.textContent=soundMuted?sessionLabel('Ativar som','取消静音'):sessionLabel('Silenciar','静音');
 mute.setAttribute('aria-pressed',String(soundMuted));
}
function toggleGameSound(){
 soundMuted=!soundMuted;
 localStorage.setItem(audioPreference,String(soundMuted));
 if(soundMuted){
   for(const voice of playingSounds)voice.pause();
   playingSounds.clear();
 }
 refreshGameSoundButton();
 applyAudioLevels();
}
function playActorStep(ent){
 if(playerHostView||soundMuted||ent!==activeActor()||ent.sceneId!==state.activeSceneId||ent.floor!==state.currentFloor)return;
 const now=performance.now();
 if((actorStepAt.get(ent.id)||0)>now)return;
 const running=ent.stepRunning===true;
 actorStepAt.set(ent.id,now+(running?210:340));
 const floor=getScene().floors[ent.floor];
 const surface=topMapSurfaceAt(floor,ent.x,ent.y);
 const building=(floor.buildings||[]).find(room=>room.hasFloor&&buildingDistance(ent.x,ent.y,room)<0);
 const mat=surface?.mat||building?.floorMaterial||floor.baseTerrain||'';
 const kind=frozenWaterAt(floor,ent.x,ent.y)?'stone':waterDepthAt(floor,ent.x,ent.y)?'water':
   onPlacedBridge(floor,ent.x,ent.y)||/wood|bridge|madeira/i.test(mat)?'wood':
   highGrassAt(floor,ent.x,ent.y)?'tallGrass':
   /stone|paving|cobble|marble|ceramic/i.test(mat)?'stone':
   /grass|grama/i.test(mat)?'grass':
   /dirt|earth|soil|sand|mud|terra|areia|lama/i.test(mat)?'dirt':null;
 if(kind==='water'){playGameSound(kind,.15,1,'steps');return;}
 if(kind==='tallGrass'){
   playGameSound(kind,running?.095:.08,running?1.18:1,'steps');
   if(running)playGameSound('grass-run',.035,1,'steps');
   return;
 }
 if(kind)playGameSound(kind+'-'+(running?'run':'walk'),kind==='grass'?(running?.095:.075):(running?.19:.15),1,'steps');
}
function initGameSound(){
 refreshGameSoundButton();
 document.addEventListener('keydown',unlockGameAudio);
 document.addEventListener('pointerdown',unlockGameAudio);
 document.addEventListener('click',event=>{
   const button=event.target.closest?.('button');
   if(!button||button.id==='gameSoundButton'||button.disabled||button.matches('[data-dice]'))return;
   if(button.matches('.mode-btn, [data-world-action], #gmCreatureAttack'))playGameSound('click',.14);
 });
}
