const gameTracks={
 'sonar-tuning':'Sonar Tuning Electro Track',
 'epic-fall':'Epic Fall',
 '2ndstype-idea':'2ndstype idea',
 'bg-tech-sounds':'bg tech sounds',
 biohazard:'Biohazard',
 dungeon:'dungeon',
 'eg-intro':'EG intro',
 'electronic-victory':'electronic victory',
 'ethereal-realms':'Ethereal Realms',
 'fatal-strike':'Fatal Strike',
 'idea-with-cool-synthandpiano':'Idea with cool synthandpiano',
 'intro-with-brock-piano':'Intro with brock (piano)',
 'map-screen':'Map Screen',
 'moonrise-change-4':'Moonrise (Change 4)',
 'new-s-type-song':'New S-Type song',
 'the-dance-of-battle':'The Dance of Battle',
 'victory-song':'Victory Song'
};
const gameMusicAudio=new Audio();
gameMusicAudio.preload='none';
gameMusicAudio.loop=true;
gameMusicAudio.volume=.38;
const sceneMusic=new Map();
let onlineMusic='';
let currentGameTrack='';
let gameMusicAllowed=localStorage.getItem('mesa_music_disabled')!=='true';
function updateGameMusic(){
 gameMusicAudio.volume=.38*audioLevels.master*audioLevels.music;
 const login=document.getElementById('playerSessionLogin').open;
 const track=login?'sonar-tuning':guestPage?onlineMusic:sceneMusic.get(state?.activeSceneId);
 const valid=gameMusicAudio.volume>0&&(login||gameMusicAllowed&&!soundMuted)&&Object.hasOwn(gameTracks,track);
 if(!valid){gameMusicAudio.pause();return;}
 if(track!==currentGameTrack){
  currentGameTrack=track;
  gameMusicAudio.src='assets/audio/music/'+track+'.ogg';
 }
 if(gameMusicAudio.paused)gameMusicAudio.play().catch(()=>{});
}
function toggleGameMusic(){
 gameMusicAllowed=gameMusicAudio.paused;
 if(gameMusicAllowed&&soundMuted)toggleGameSound();
 localStorage.setItem('mesa_music_disabled',String(!gameMusicAllowed));
 updateGameMusic();
}
function refreshGameMusicButtons(){
 const playing=!gameMusicAudio.paused;
 for(const button of document.querySelectorAll('[data-music-toggle]')){
  button.textContent=sessionLabel(playing?'Pausar música':'Tocar música',playing?'暂停音乐':'播放音乐');
  button.setAttribute('aria-pressed',String(playing));
 }
}
gameMusicAudio.addEventListener('play',refreshGameMusicButtons);
gameMusicAudio.addEventListener('pause',refreshGameMusicButtons);
function setOnlineMusic(track){
 onlineMusic=Object.hasOwn(gameTracks,track)?track:'';
 updateGameMusic();
}
function openGameMusic(){
 const dialog=document.getElementById('gameMusicDialog');
 const picker=document.getElementById('gameMusicSelect');
 const gmControls=document.getElementById('gameMusicGm');
 gmControls.hidden=guestPage||state.mode!=='gm';
 picker.replaceChildren(new Option(sessionLabel('Sem trilha','无背景音乐'),''),...Object.entries(gameTracks).map(([id,name])=>new Option(name,id)));
 picker.value=sceneMusic.get(state.activeSceneId)||'';
 refreshGameMusicButtons();
 dialog.showModal();
}
function setSceneMusic(track){
 if(guestPage||state.mode!=='gm')return;
 if(Object.hasOwn(gameTracks,track)){
  sceneMusic.set(state.activeSceneId,track);
  gameMusicAllowed=true;
  localStorage.removeItem('mesa_music_disabled');
 }else sceneMusic.delete(state.activeSceneId);
 updateGameMusic();
}
function initGameMusic(){
 const login=document.getElementById('playerSessionLogin');
 new MutationObserver(updateGameMusic).observe(login,{attributes:true,attributeFilter:['open']});
 // A trusted interaction unlocks sound if the browser blocked the first play.
 const unlock=()=>{if(login.open&&gameMusicAudio.paused)updateGameMusic();};
 login.addEventListener('pointerdown',unlock);
 login.addEventListener('click',unlock);
 login.addEventListener('keydown',unlock);
 refreshGameMusicButtons();
 updateGameMusic();
}
