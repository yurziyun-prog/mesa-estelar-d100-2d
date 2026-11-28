const weatherNames={
 clear:['Limpo','晴朗'],rain:['Chuva','下雨'],snow:['Neve','下雪'],
 wind:['Vento forte','大风'],storm:['Tempestade','雷雨'],random:['Aleatório','随机']
};
let activeWeatherSound=null,lastThunderSlot=-1;
const weatherNoise=new Map();
function syncWeatherControl(){
 const select=document.getElementById('sceneWeather');
 if(!select)return;
 select.replaceChildren(...Object.entries(weatherNames).map(([id,names])=>new Option(names[siteLanguage==='zh-CN'?1:0],id)));
 select.value=getScene()?.weather?.mode||'clear';
}
function setSceneWeather(mode){
 if(guestPage||state.mode!=='gm'||!Object.hasOwn(weatherNames,mode))return;
 const scene=getScene();
 scene.weather={mode,kind:mode==='random'?'clear':mode,next:0};
 updateWeatherChoice(scene,Date.now());saveBank();
}
function updateWeatherChoice(scene,now){
 const weather=scene.weather;
 if(guestPage||weather?.mode!=='random'||now<(weather.next||0))return;
 const choices=['clear','rain','rain','snow','wind','storm'].filter(kind=>kind!==weather.kind);
 weather.kind=choices[Math.floor(Math.random()*choices.length)];
 weather.next=now+45000+Math.random()*75000;
 saveBank(true);
}
function sceneWeatherAudio(kind,sheltered){
 const audio=stepAudioContext;
 if(!audio||audio.state!=='running'||soundMuted||document.hidden||kind==='clear')kind=null;
 if(activeWeatherSound?.kind!==kind){
  if(activeWeatherSound){activeWeatherSound.source.stop();activeWeatherSound=null;}
  if(kind){
   const sound=kind==='storm'?'rain':kind;
   if(!weatherNoise.has(sound)){
    const samples=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
    const data=samples.getChannelData(0);
    let low=0;
    for(let i=0;i<data.length;i++){
     const white=Math.random()*2-1;
     low=low*.998+white*.002;
     data[i]=sound==='rain'?white*.48+low*.52:low*5+white*.035;
    }
    weatherNoise.set(sound,samples);
   }
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   source.buffer=weatherNoise.get(sound);source.loop=true;
   filter.type=sound==='rain'?'highpass':'lowpass';filter.frequency.value=sound==='rain'?500:420;
   source.connect(filter).connect(gain).connect(audio.destination);gain.gain.value=0;source.start();
   activeWeatherSound={kind,source,gain};
  }
 }
 if(activeWeatherSound){
  const volume=({rain:.032,storm:.049,wind:.13,snow:.045})[kind]*(sheltered?.24:1);
  activeWeatherSound.gain.gain.setTargetAtTime(volume,audio.currentTime,.25);
 }
}
function playWeatherThunder(sheltered){
 const audio=stepAudioContext;
 if(!audio||audio.state!=='running'||soundMuted||document.hidden)return;
 // Same short crack and low descending rumble as the original Mesa Estelar storm.
 const at=audio.currentTime+.42, gain=audio.createGain();
 const volume=sheltered?.05:.16;
 gain.gain.setValueAtTime(volume,at);gain.gain.exponentialRampToValueAtTime(.001,at+3.3);
 gain.connect(audio.destination);
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter();
 source.buffer=weatherNoise.get('rain');if(!source.buffer)return;
 source.loop=true;filter.type='lowpass';filter.frequency.setValueAtTime(sheltered?380:2400,at);
 filter.frequency.exponentialRampToValueAtTime(70,at+.22);
 source.connect(filter).connect(gain);source.start(at);source.stop(at+3.4);
 const tone=audio.createOscillator(),toneGain=audio.createGain();
 tone.frequency.setValueAtTime(55,at);tone.frequency.exponentialRampToValueAtTime(32,at+2.4);
 toneGain.gain.value=.3;tone.connect(toneGain).connect(gain);tone.start(at);tone.stop(at+2.4);
}
function drawSceneWeather(scene,interior){
 const now=Date.now();
 updateWeatherChoice(scene,now);
 const kind=scene.weather?.kind||'clear';
 const actor=activeActor();
 const sheltered=Boolean(interior||actor?.sceneId===state.activeSceneId&&scene.floors.slice(actor.floor).some(floor=>
  floor.areas.some(area=>area.roof&&roofCoverageAtActor(area,actor))));
 sceneWeatherAudio(kind,sheltered);
 if(kind==='clear')return;
 const period=17000,slot=Math.floor(now/period),phase=now%period;
 if(kind==='storm'&&phase<360&&slot!==lastThunderSlot){lastThunderSlot=slot;playWeatherThunder(sheltered);}
 if(terrainMotionPreference.matches)return;
 const width=canvas.width,height=canvas.height;
 if(!width||!height)return;
 ctx.save();
 if(!sheltered){
  const count=kind==='storm'?155:kind==='rain'?110:kind==='snow'?90:32;
  const speed=kind==='snow'?34:kind==='wind'?56:570;
  const time=(now%3600000)/1000;
  const mod=(v,n)=>((v%n)+n)%n;
  ctx.lineWidth=kind==='storm'?1.35:1;
  ctx.strokeStyle=kind==='wind'?'#d6dece32':'#cee8ff71';
  ctx.fillStyle='#f3fbffbc';
  ctx.beginPath();
  for(let i=0;i<count;i++){
   const x=mod(i*121.73+time*(kind==='wind'?155:kind==='snow'?24:106),width);
   const y=mod(i*83.29+time*speed*(1+(i%7)*.025),height);
   if(kind==='snow'){ctx.moveTo(x+2,y);ctx.arc(x,y,.9+(i%4)*.44,0,Math.PI*2);}
   else{ctx.moveTo(x,y);ctx.lineTo(x+(kind==='wind'?26:4),y+(kind==='wind'?4:15));}
  }
  if(kind==='snow')ctx.fill();else ctx.stroke();
 }
 if(kind==='storm'&&phase<210){
  ctx.fillStyle='rgba(212,228,255,'+((sheltered?.08:.23)*(1-phase/210))+')';
  ctx.fillRect(0,0,width,height);
  if(!sheltered){
   ctx.strokeStyle='#e7f4ffd9';ctx.lineWidth=2;
   const x=(.18+(slot%7)*.10)*width;
   ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-24,height*.09);ctx.lineTo(x-5,height*.12);
   ctx.lineTo(x-52,height*.23);ctx.stroke();
  }
 }
 ctx.restore();
}
