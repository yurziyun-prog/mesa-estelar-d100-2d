let exposureSeconds=0;
const stressedAttackReady=new WeakMap();
function coldValue(actor){return Math.max(0,Math.min(100,Number(actor.coldExposure)||0));}
function actorIncapacitated(actor){return actor.coldCollapsed===true||actor.fatigueCollapsed===true||coldValue(actor)>=100||fatigueValue(actor)>=140;}
function actorCanSprint(actor){return !actorIncapacitated(actor)&&coldValue(actor)<35&&fatigueValue(actor)<100;}
function actorSpeedFactor(actor){
 const cold=coldValue(actor),fatigue=fatigueValue(actor);
 return Math.min(cold>=75?.52:cold>=35?.76:1,fatigue>=100?.62:fatigue>=75?.83:1);
}
function exertionMessage(actor){
 const zh=siteLanguage==='zh-CN', cold=coldValue(actor);
 if(actor.coldCollapsed||cold>=100)return zh?'因低体温昏倒。':'Desmaiou de frio.';
 if(actor.fatigueCollapsed||fatigueValue(actor)>=140)return zh?'因过度疲劳昏倒。':'Desmaiou de exaustão.';
 if(cold>=35)return zh?'体温过低，无法奔跑。':'Hipotermia. Não é possível correr.';
 return zh?'太累了，休息后才能跑步。':'Cansaço. Descanse antes de correr.';
}
function canStartStressedAttack(actor){
 if(actorIncapacitated(actor))return false;
 const now=performance.now();
 if(now<(stressedAttackReady.get(actor)||0))return false;
 const delay=coldValue(actor)>=75?2700:coldValue(actor)>=35?1650:fatigueValue(actor)>=75?900:0;
 if(delay)stressedAttackReady.set(actor,now+delay);
 return true;
}
function wearingColdProtection(actor){
 return characterItems[actor.equipment?.body]?.data?.coldProtection===true;
}
function nearActiveHeat(floor,actor){
 return (floor.props||[]).some(prop=>{
  const heat=fireplaceDesign(prop.type)||['campfire','braziers','heater','industrialHeater'].includes(prop.type)||
   decorationItems.get(prop.type)?.[2]==='fire';
  return heat&&prop.fireLit!==false&&!prop.decorationOff&&Math.hypot(prop.x-actor.x,prop.y-actor.y)<=105&&
   !crossesWall(floor,actor.x,actor.y,prop.x,prop.y);
 });
}
function coldExposureRate(scene,floor,actor){
 if(nearActiveHeat(floor,actor))return -1.6;
 if(!snowExposed(scene,floor,actor.x,actor.y))return -.72;
 if(wearingColdProtection(actor))return -.52;
 return scene.weather?.kind==='snow'?.83:-.30;
}
function refreshExertionStatus(actor){
 if(!actor)return;
 const node=document.getElementById('coldExposureStatus'), value=coldValue(actor);
 if(!node)return;
 const zh=siteLanguage==='zh-CN';
 node.hidden=!value&&!actorIncapacitated(actor);
 node.textContent=actorIncapacitated(actor)?exertionMessage(actor):
  (zh?'寒冷程度':'Exposição ao frio')+' · '+Math.ceil(value)+'%'+(value>=35?' · '+(zh?'体温过低':'Hipotermia'):'');
}
function updateExposures(elapsed){
 if(guestPage)return;
 exposureSeconds+=elapsed;
 if(exposureSeconds<1)return;
 const duration=exposureSeconds;exposureSeconds=0;
 for(const actor of state.entities){
  const scene=state.scenes[actor.sceneId],floor=scene?.floors[actor.floor];
  if(!floor||actor.hp<=0||actor.type!=='pc')continue;
  const priorCold=coldValue(actor),priorCollapsed=Boolean(actor.coldCollapsed||actor.fatigueCollapsed);
  const next=priorCold>0||scene.weather?.kind==='snow'?Math.max(0,Math.min(100,priorCold+coldExposureRate(scene,floor,actor)*duration)):0;
  if(next!==priorCold)actor.coldExposure=next;
  if(next>=100)actor.coldCollapsed=true;
  else if(next<72&&actor.coldCollapsed)actor.coldCollapsed=false;
  if(fatigueValue(actor)>=140)actor.fatigueCollapsed=true;
  if(actor.fatigueCollapsed){
   changeFatigue(actor,-3*duration);
   if(fatigueValue(actor)<90)actor.fatigueCollapsed=false;
  }
  if(priorCollapsed!==Boolean(actor.coldCollapsed||actor.fatigueCollapsed))saveBank(true);
 }
 refreshExertionStatus(getSelectedEntity());
}
