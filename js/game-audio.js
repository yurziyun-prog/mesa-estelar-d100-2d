const soundClips={
 laser:['laser'],energy:['energy'],shot:['shot'],hit:['hit'],metal:['metal-hit'],
 melee:['melee'],dice:['dice-throw-1','dice-throw-2'],grab:['dice-grab-1'],
 alarm:['alarm'],open:['door-open'],close:['door-close'],click:['click'],
 water:['step-water'],
 tallGrass:['tall-grass-recorded-a-soft','tall-grass-recorded-b-soft','tall-grass-recorded-c-soft']
};
for(const surface of ['grass','dirt','stone','wood']){
 for(const gait of ['walk','run'])soundClips[surface+'-'+gait]=['a','b'].map(variant=>'step-wasd-'+surface+'-'+gait+'-'+variant);
}
const playingSounds=new Set();
const actorStepAt=new Map();
const audioPreference='mesa2d-sound-muted';
let soundMuted=localStorage.getItem(audioPreference)==='true';

function playGameSound(kind,volume=.32,playbackRate=1){
 const clips=soundClips[kind];
 if(soundMuted||!clips||playingSounds.size>=8||document.hidden)return;
 const clip=clips[Math.floor(Math.random()*clips.length)];
 const voice=new Audio('assets/audio/'+clip+'.ogg');
 voice.volume=volume;
 voice.playbackRate=playbackRate;
 const release=()=>playingSounds.delete(voice);
 voice.addEventListener('ended',release,{once:true});
 voice.addEventListener('error',release,{once:true});
 playingSounds.add(voice);
 voice.play().catch(release);
}
function refreshGameSoundButton(){
 const button=document.getElementById('gameSoundButton');
 button.textContent=translateSiteText(soundMuted?'🔇 Som desligado':'🔊 Som ligado');
 button.setAttribute('aria-pressed',String(!soundMuted));
}
function toggleGameSound(){
 soundMuted=!soundMuted;
 localStorage.setItem(audioPreference,String(soundMuted));
 if(soundMuted){
   for(const voice of playingSounds)voice.pause();
   playingSounds.clear();
 }
 refreshGameSoundButton();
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
 const kind=waterDepthAt(floor,ent.x,ent.y)?'water':
   onPlacedBridge(floor,ent.x,ent.y)||/wood|bridge|madeira/i.test(mat)?'wood':
   highGrassAt(floor,ent.x,ent.y)?'tallGrass':
   /stone|paving|cobble|marble|ceramic/i.test(mat)?'stone':
   /grass|grama/i.test(mat)?'grass':
   /dirt|earth|soil|sand|mud|terra|areia|lama/i.test(mat)?'dirt':null;
 if(kind==='water'){playGameSound(kind,.12);return;}
 if(kind==='tallGrass'){
   playGameSound(kind,running?.12:.10,running?1.18:1);
   if(running)playGameSound('grass-run',.055);
   return;
 }
 if(kind)playGameSound(kind+'-'+(running?'run':'walk'),running?.14:.105);
}
function initGameSound(){
 refreshGameSoundButton();
 document.addEventListener('click',event=>{
   const button=event.target.closest?.('button');
   if(!button||button.id==='gameSoundButton'||button.disabled||button.matches('[data-dice]'))return;
   if(button.matches('.mode-btn, [data-world-action], #gmCreatureAttack'))playGameSound('click',.14);
 });
}
