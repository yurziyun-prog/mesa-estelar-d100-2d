const weatherNames={
 clear:['Limpo','晴朗'],rain:['Chuva','下雨'],snow:['Neve','下雪'],
 breeze:['Brisa','微风'],wind:['Vento forte','大风'],storm:['Tempestade','雷雨'],sandstorm:['Tempestade de areia','沙尘暴'],random:['Aleatório','随机']
};
function sceneWindStrength(scene){
 const kind=scene?.weather?.kind;
 return ({clear:0,breeze:.35,rain:.43,snow:.22,wind:1,storm:1.25,sandstorm:1.4})[kind]??state.windStrength??.35;
}
function settledSnow(weather,now){
 if(!weather)return 0;
 const elapsed=Math.max(0,now-(weather.snowSince||now));
 return Math.max(0,Math.min(1,(weather.snowBase||0)+elapsed*(weather.kind==='snow'?1/145000:weather.kind==='clear'?-1/95000:-1/220000)));
}
function iceProgress(weather,now=Date.now()){
 if(!weather)return 0;
 const elapsed=Math.max(0,now-(weather.iceSince??weather.snowSince??now));
 const rate=weather.kind==='snow'?1/210000:weather.kind==='clear'?-1/140000:-1/300000;
 return Math.max(0,Math.min(1,(weather.iceBase||0)+elapsed*rate));
}
function iceSupportsWalking(progress,depth){
 return depth==='shallow'?progress>=.55:depth==='deep'&&progress>=.85;
}
function winterNoise(x,y,salt){
 const n=Math.sin(x*127.1+y*311.7+salt*47.3)*43758.5453;
 return n-Math.floor(n);
}
function snowExposed(scene,floor,x,y){
 const index=scene.floors.indexOf(floor);
 return index>=0&&(floor.level??index)>=0&&
  !floor.areas.some(area=>isStructuralSlab(area)&&pointInArchitectArea(area,x,y))&&
  !(floor.buildings||[]).some(building=>building.hasFloor&&buildingDistance(x,y,building)<=0)&&
  !scene.floors.slice(index).some(storey=>storey.areas.some(area=>area.roof&&pointInArchitectArea(area,x,y)));
}
let snowFloorCache=new WeakMap();
const SNOW_PATCH_SIZE=128;
function invalidateSettledSnow(){
 snowFloorCache=new WeakMap();
}
function paintSnowPatch(patch,stage){
 patch.canvas??=document.createElement('canvas');
 patch.canvas.width=patch.canvas.height=SNOW_PATCH_SIZE;
 const paint=patch.canvas.getContext('2d'),cover=stage/32;
 paint.fillStyle='rgba(234,246,255,.84)';
 paint.beginPath();
 for(const flake of patch.flakes){
  if(flake.threshold>cover)continue;
  const r=flake.radius*(.8+cover*.65);
  paint.moveTo(flake.x+r,flake.y);paint.ellipse(flake.x,flake.y,r,r*.67,flake.angle,0,Math.PI*2);
 }
 paint.fill();patch.stage=stage;
}
function drawSettledSnow(scene,floor){
 const stage=Math.ceil(settledSnow(scene.weather,Date.now())*32);
 const bounds=floor.terrainBounds;
 if(!stage||!bounds)return;
 const {x:cx,y:cy,zoom}=state.camera;
 if(!Number.isFinite(zoom)||zoom<=0)return;
 const size=SNOW_PATCH_SIZE;
 const left=Math.floor(Math.max(bounds.x,-cx/zoom)/size);
 const top=Math.floor(Math.max(bounds.y,-cy/zoom)/size);
 const right=Math.ceil(Math.min(bounds.x+bounds.w,(canvas.width-cx)/zoom)/size);
 const bottom=Math.ceil(Math.min(bounds.y+bounds.h,(canvas.height-cy)/zoom)/size);
 let patches=snowFloorCache.get(floor);
 if(!patches){patches=new Map();snowFloorCache.set(floor,patches);}
 const deadline=performance.now()+2;
 let remaining=24,repaints=2;
 for(let row=top;row<bottom;row++){
  for(let col=left;col<right;col++){
   const key=row+':'+col;
   let patch=patches.get(key);
   if(!patch){
    if(remaining<=0||performance.now()>=deadline)continue;
    patch={cursor:0,flakes:[],stage:-1};
    if(patches.size>=240)patches.delete(patches.keys().next().value);
    patches.set(key,patch);
   }
   while(patch.cursor<256&&remaining>0&&performance.now()<deadline){
    const index=patch.cursor++,ix=col*16+index%16,iy=row*16+Math.floor(index/16);
    const x=(ix+winterNoise(ix,iy,2))*8,y=(iy+winterNoise(ix,iy,3))*8;
    remaining--;
    if(!pointInArchitectArea(bounds,x,y)||!onPaintedGround(floor,x,y)||liquidWaterDepthAt(floor,x,y)||!snowExposed(scene,floor,x,y))continue;
    patch.flakes.push({x:x-col*size,y:y-row*size,threshold:winterNoise(ix,iy,1),
     radius:.9+2.2*winterNoise(ix,iy,4),angle:winterNoise(ix,iy,5)*Math.PI});
   }
   if(patch.cursor===256&&patch.stage!==stage&&repaints>0&&performance.now()<deadline){
    paintSnowPatch(patch,stage);repaints--;
   }
   if(patch.canvas)ctx.drawImage(patch.canvas,col*size,row*size);
  }
 }
}
function drawPlantSnow(g,x,y,radius,cover,seed){
 g.save();g.fillStyle='#eaf6ff';g.globalAlpha*=.8;g.beginPath();
 const count=Math.max(10,Math.ceil(radius*3));
 for(let i=0;i<count;i++){
  if(winterNoise(seed,i,1)>cover)continue;
  const angle=winterNoise(seed,i,2)*Math.PI*2;
  const distance=Math.sqrt(winterNoise(seed,i,3))*radius*.76;
  const px=x+Math.cos(angle)*distance,py=y+Math.sin(angle)*distance;
  const r=(.8+winterNoise(seed,i,4)*2.4)*(.7+cover*.5);
  g.moveTo(px+r,py);g.ellipse(px,py,r,r*.62,angle,0,Math.PI*2);
 }
 g.fill();g.restore();
}
function setWeatherKind(weather,kind,now){
 weather.iceBase=iceProgress(weather,now);
 weather.iceSince=now;
 weather.snowBase=settledSnow(weather,now);
 weather.snowSince=now;
 weather.kind=kind;
}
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
 const now=Date.now();
 const snowBase=settledSnow(scene.weather,now),iceBase=iceProgress(scene.weather,now);
 scene.weather={mode,kind:mode==='random'?'clear':mode,next:0,snowBase,snowSince:now,iceBase,iceSince:now};
 updateWeatherChoice(scene,Date.now());saveBank();
}
function updateWeatherChoice(scene,now){
 const weather=scene.weather;
 if(guestPage||weather?.mode!=='random'||now<(weather.next||0))return;
 const choices=['clear','breeze','rain','rain','snow','wind','storm','sandstorm'].filter(kind=>kind!==weather.kind);
 setWeatherKind(weather,choices[Math.floor(Math.random()*choices.length)],now);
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
  const volume=({rain:.032,storm:.049,wind:.13,snow:.045,breeze:.04,sandstorm:.18})[kind]*(sheltered?.24:1)*audioLevels.weather;
  activeWeatherSound.gain.gain.setTargetAtTime(volume,audio.currentTime,.25);
 }
}
function playWeatherThunder(sheltered){
 const audio=stepAudioContext;
 if(!audio||audio.state!=='running'||soundMuted||document.hidden)return;
 // Same short crack and low descending rumble as the original Mesa Estelar storm.
 const at=audio.currentTime+.42, gain=audio.createGain();
 const volume=(sheltered?.05:.16)*audioLevels.weather;
 if(volume<=.001)return;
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
 if(kind==='clear'&&!settledSnow(scene.weather,now))return;
 const period=17000,slot=Math.floor(now/period),phase=now%period;
 if(kind==='storm'&&phase<360&&slot!==lastThunderSlot){lastThunderSlot=slot;playWeatherThunder(sheltered);}
 const reduced=terrainMotionPreference.matches;
 const width=canvas.width,height=canvas.height;
 if(!width||!height)return;
 ctx.save();
 if(!interior){
  const {x:cx,y:cy,zoom}=state.camera;
  const floor=scene.floors[state.currentFloor];
  const slabs=floor.areas.filter(isStructuralSlab).concat(floor.buildings||[]);
  for(const area of slabs){
   ctx.beginPath();ctx.rect(0,0,width,height);
   ctx.rect(cx+area.x*zoom,cy+area.y*zoom,area.w*zoom,area.h*zoom);ctx.clip('evenodd');
  }
  if(kind==='sandstorm'){
   ctx.fillStyle='rgba(185,131,68,.25)';ctx.fillRect(0,0,width,height);
  }
  if(!reduced&&kind!=='clear'){
  const count=kind==='storm'?155:kind==='rain'?110:kind==='snow'?90:kind==='sandstorm'?140:kind==='breeze'?16:32;
  const speed=kind==='snow'?34:['wind','breeze','sandstorm'].includes(kind)?56:570;
  const time=(now%3600000)/1000;
  const mod=(v,n)=>((v%n)+n)%n;
  ctx.lineWidth=kind==='storm'?1.35:1;
  const blowing=['wind','breeze','sandstorm'].includes(kind);
  ctx.strokeStyle=kind==='sandstorm'?'#ddae775e':blowing?'#d6dece32':'#cee8ff71';
  ctx.fillStyle='#f3fbffbc';
  ctx.beginPath();
  for(let i=0;i<count;i++){
   const x=mod(i*121.73+time*(blowing?155:kind==='snow'?24:106),width);
   const y=mod(i*83.29+time*speed*(1+(i%7)*.025),height);
   if(kind==='snow'){ctx.moveTo(x+2,y);ctx.arc(x,y,.9+(i%4)*.44,0,Math.PI*2);}
   else{ctx.moveTo(x,y);ctx.lineTo(x+(blowing?26:4),y+(blowing?4:15));}
  }
  if(kind==='snow')ctx.fill();else ctx.stroke();
  }
 }
 if(!reduced&&kind==='storm'&&phase<210){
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
