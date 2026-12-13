let gmCreatureAttack=null;
let gmCreatureOrder=null;
let armedCreatureMove=null;
let displayedCreature=null;
const creatureAttackReady=new WeakMap();
let creatureStrike=null;
const latestCreatureStrikeByScene=new Map();
const recentCloudPlayerActivity=new Map();

const tokenBattleMotion=new WeakMap();
function markBattleMotion(ent,kind,dx=0,dy=0,tentacle=0,started=performance.now()){
 const length=Math.hypot(dx,dy)||1;
 tokenBattleMotion.set(ent,{kind,dx:dx/length,dy:dy/length,tentacle,started});
}
function tokenBattlePose(ent,now){
 const motion=tokenBattleMotion.get(ent);
 if(!motion||terrainMotionPreference.matches)return null;
 const progress=(now-motion.started)/290;
 if(progress<0||progress>=1)return null;
 const extension=Math.sin(progress*Math.PI);
 const force=motion.tentacle?0:extension*(motion.kind==='melee'?8:motion.kind==='fire'?-4:5);
 return {x:motion.dx*force,y:motion.dy*force,kind:motion.kind,tentacle:motion.tentacle,extension,tilt:motion.dx*force*.022};
}

function gmCombatCreature(){
 if(state.mode!=='gm')return null;
 const controlled=getGmControlledEntity();
 const ent=controlled&&combatCreature(controlled)?controlled:gmActors().find(actor=>actor.id===gmPreviewId);
 return ent?.hp>0&&combatCreature(ent)?ent:null;
}
function creatureMoveList(ent){
 const sheet=ent?.mesaSourceSheet;
 const links=Object.fromEntries(String(sheet?.vinculosAtaquesPericias||'').split('|').map(line=>line.split(':')).filter(parts=>parts.length===2));
 const moves=String(sheet?.armasTexto||'').split('|').flatMap(line=>{
   const match=line.trim().match(/^(.+?):\s*(\d+d\d+(?:[+-](?:\d+|MD))?|0)$/i);
   if(!match)return [];
   const [,name,damage]=match;
   return [{name,damage,skill:links[name]}];
 });
 if(!ent||!creatureIsRooted(ent))return moves;
 const bite=moves.find(move=>/mord|dent/i.test(move.name)&&move.damage!=='0');
 return [...moves,...Array.from({length:6},(_,i)=>({
   ...bite,name:sessionLabel('Mordida do tentáculo '+(i+1),'触手 '+(i+1)+' 咬击'),
   damage:bite?.damage||'1d6+MD',tentacle:i+1
 }))];
}
function creatureCombatNotice(message){
 document.getElementById('gmCreatureStatus').textContent=translateSiteText(message);
}
function gmFlightCreature(){
 if(state.mode!=='gm')return null;
 const selected=gmActors().find(actor=>actor.id===(gmPreviewId||gmControlledId||state.selectedEntityId));
 return selected?.hp>0&&creatureCanFly(selected)&&!dragonRider(selected)?selected:null;
}

function refreshCreatureFlightControls(){
 const ent=gmFlightCreature();
 const panel=document.getElementById('gmFlightControls');
 panel.hidden=!ent;
 if(!ent)return;
 const flying=creatureIsFlying(ent);
 const level=floorLevel(getScene(),ent.floor);
 document.getElementById('gmFlightTitle').textContent=sessionLabel('Voo','飞行')+' · '+ent.name;
 const toggle=document.getElementById('gmCreatureFlight');
 toggle.textContent=flying?sessionLabel('Pousar','降落'):sessionLabel('Decolar','起飞');
 toggle.setAttribute('aria-pressed',String(flying));
 toggle.disabled=actorIncapacitated(ent)||Boolean(ent.sleepPose||ent.seatPose);
 const rise=document.getElementById('gmFlightRise'),descend=document.getElementById('gmFlightDescend');
 rise.textContent=sessionLabel('Subir ▲','上升 ▲');
 descend.textContent=sessionLabel('Descer ▼','下降 ▼');
 rise.disabled=!flying||level>=1;
 descend.disabled=!flying||level<=0;
}

function creatureFlightNotice(message){
 document.getElementById('gmFlightStatus').textContent=message;
}

function toggleCreatureFlight(){
 const ent=gmFlightCreature();
 if(!ent||!creatureCanFly(ent)||actorIncapacitated(ent)||ent.sleepPose||ent.seatPose)return;
 const scene=getScene(),landing=creatureIsFlying(ent);
 const floor=scene.floors[ent.floor];
 const possible=landing?
   (floorLevel(scene,ent.floor)<=0||hasBuiltFloorAt(floor,ent.x,ent.y))&&
     !waterDepthAt(floor,ent.x,ent.y)&&canMoveTo(ent.floor,ent.x,ent.y,false,null,null,ent)&&
     !tokenBlocksStep(ent,ent.x,ent.y):
   canFlyAt(ent,scene,ent.floor,ent.x,ent.y);
 if(!possible){
   creatureFlightNotice(landing?sessionLabel('Pouse em terreno livre e seco.','请在空旷的干地上降落。'):
     sessionLabel('Não há espaço para decolar aqui.','这里没有足够空间起飞。'));
   return;
 }
 beginEdit();
 ent.creature={...ent.creature,flying:!landing};
 finishEdit();saveBank();
 creatureFlightNotice('');
 refreshCreatureFlightControls();
}

function combatantInFlight(actor){
 return creatureIsFlying(actor)||Boolean(actor.dragonMountId&&creatureIsFlying(riddenDragon(actor)));
}

function creatureAttackLevelAllowed(attacker,target,ranged=false){
 if(attacker.sceneId!==target.sceneId)return false;
 const scene=state.scenes[attacker.sceneId]||getScene();
 const a=floorLevel(scene,attacker.floor),b=floorLevel(scene,target.floor);
 if(Math.abs(a-b)>1)return false;
 const airborneTarget=b>0&&combatantInFlight(target);
 if(a!==b&&!airborneTarget)return false;
 return !airborneTarget||ranged||creatureIsRooted(attacker)||combatantInFlight(attacker)&&a===b;
}

function creatureAttackLineBlocked(attacker,target,floor){
 const dx=target.x-attacker.x,dy=target.y-attacker.y;
 if(attacker.floor===target.floor)return crossesWall(floor,attacker.x,attacker.y,target.x,target.y);
 const scene=state.scenes[attacker.sceneId]||getScene();
 const targetFloor=scene.floors[target.floor];
 if(!targetFloor)return true;
 const upperIndex=floorLevel(scene,attacker.floor)>floorLevel(scene,target.floor)?attacker.floor:target.floor;
 const upper=scene.floors[upperIndex];
 const x=attacker.x+dx*.5,y=attacker.y+dy*.5;
 return flightRoofAt(scene,upper,x,y)||onStructureTop(scene,upperIndex,x,y)||
   upper.areas.some(area=>isStructuralSlab(area)&&pointInArchitectArea(area,x,y))||
   (upper.buildings||[]).some(room=>room.hasFloor&&buildingDistance(x,y,room)<=0)||
   crossesWall(floor,attacker.x,attacker.y,x,y)||crossesWall(targetFloor,x,y,target.x,target.y);
}

function refreshCreatureCombatControls(){
 const ent=gmCombatCreature();
 const toggle=document.getElementById('gmCreatureAuto');
 document.getElementById('gmCreatureCombat').hidden=!ent;
 refreshCreatureFlightControls();
 if(displayedCreature!==ent){
   displayedCreature=ent;
   const select=document.getElementById('gmCreatureMove');
   select.replaceChildren(new Option(translateSiteText('Ataque básico'),''));
   creatureMoveList(ent).forEach((move,i)=>select.add(new Option(move.name+' · '+move.damage,String(i))));
   const text=ent?.mesaSourceSheet?.habilidadesTexto||'';
   document.getElementById('gmCreatureActivities').hidden=!text;
   document.getElementById('gmCreatureActivityText').textContent=text;
 }
 toggle.checked=Boolean(ent&&creatureAutonomyEnabled(ent));
 document.getElementById('gmCreatureAttack').setAttribute('aria-pressed',String(Boolean(ent&&gmCreatureAttack===ent)));
}
function armCreatureAttack(){
 const ent=gmCombatCreature();
 if(!ent)return;
 const value=document.getElementById('gmCreatureMove').value;
 armedCreatureMove=value===''?null:creatureMoveList(ent)[Number(value)];
 if(armedCreatureMove?.damage==='0'){
   const skill=ent.skillsD100?.find(skill=>skill.name===armedCreatureMove.skill&&Number.isFinite(skill.total));
   const result=skill?' · D100 '+(Math.floor(Math.random()*100)+1)+' / '+skill.total+'%':'';
   const message=ent.name+' · '+armedCreatureMove.name+result;
   creatureCombatNotice(message);logEvent(message);
   return;
 }
 if(gmRestoreArmed)toggleGmRestore();
 setGmRosterPlacement();
 gmCreatureOrder=null;
 gmCreatureAttack=gmCreatureAttack===ent?null:ent;
 refreshCreatureCombatControls();
 creatureCombatNotice(gmCreatureAttack?'Clique no personagem que a criatura vai atacar.':'');
}
function setCreatureAutonomy(enabled){
 const ent=gmCombatCreature();
 if(!ent)return;
 beginEdit();
 ent.autoCreatureAttack=enabled;
 clearCreatureAggression(ent);
 finishEdit();saveBank();
 refreshCreatureCombatControls();
}

function creatureMeleeInReach(attacker,target){
 return Math.hypot(target.x-attacker.x,target.y-attacker.y)<=creatureAttackReach(attacker);
}
function creatureMeleeObstacle(attacker,target,floor){
 if(!creatureAttackLevelAllowed(attacker,target))return 'level';
 if(!creatureMeleeInReach(attacker,target))return 'reach';
 return creatureAttackLineBlocked(attacker,target,floor)?'cover':null;
}
function creatureMeleeAttack(attacker,target,floor,now,move=null,hunt=false){
 if(attacker.hp<=0||target.hp<=0||creatureMeleeObstacle(attacker,target,floor))return false;
 return resolveCreatureMeleeAttack(attacker,target,floor,now,move,hunt);
}
function resolveCreatureMeleeAttack(attacker,target,floor,now,move,hunt){
 if((creatureAttackReady.get(attacker)||0)>now||!canStartStressedAttack(attacker))return false;
 creatureAttackReady.set(attacker,now+1800);
 const chance=Math.max(5,Math.min(95,attacker.skillsD100?.find(s=>(move?.skill?s.name===move.skill:/combate desarmado/i.test(s.name))&&Number.isFinite(s.total))?.total||
   (attacker.attrs.FOR+attacker.attrs.DES)));
 const roll=Math.floor(Math.random()*100)+1;
 const targetFloor=attacker.floor===target.floor?null:state.scenes[target.sceneId].floors[target.floor];
 const dx=target.x-attacker.x,dy=target.y-attacker.y;
 const facing=Math.atan2(dy/.85,dx)-(attacker.facingY<0?Math.PI:0);
 const tentacle=creatureIsRooted(attacker)?move?.tentacle||1+(Math.round(facing/(Math.PI/3))+6)%6:0;
 const strike={x0:attacker.x,y0:attacker.y,x:target.x,y:target.y,hit:roll<=chance,
   energy:Boolean(move?.energy),attackerId:attacker.id,targetId:target.id,tentacle,nonce:crypto.randomUUID()};
 creatureStrike={...strike,floor,targetFloor,until:now+270};
 latestCreatureStrikeByScene.set(attacker.sceneId,{...strike,floor:attacker.floor,...(targetFloor?{targetFloor:target.floor}:{}),
   kind:'melee',at:Date.now()});
 if(target.type==='pc'&&now-(recentCloudPlayerActivity.get(target.id)??-Infinity)<cloudPlayerActivityWindow)
   prioritizeCloudCreatureStrike(attacker.sceneId,strike.nonce);
 playGameSound(move?.energy?'energy':'melee',.29);
 if(strike.hit)playGameSound('hit',.24);
 markBattleMotion(attacker,'melee',dx,dy,tentacle);
 if(roll<=chance){
   markBattleMotion(target,'hit',target.x-attacker.x,target.y-attacker.y);
   const profile=move?.damage?.match(/^(\d+)d(\d+)(?:([+-])(\d+|MD))?$/i);
   const bonus=Math.max(0,Math.floor((attacker.attrs.FOR-10)/5));
   let damage=0;
   for(let i=0;i<Number(profile?.[1]||1);i++)damage+=1+Math.floor(Math.random()*Number(profile?.[2]||6));
   if(!profile||profile[4]?.toUpperCase()==='MD')damage+=bonus;
   else if(profile[4])damage+=Number(profile[3]+profile[4]);
   damage=damageAfterArmor(target,Math.max(0,damage),move?.penetration||0);
   beginEdit();target.hp=Math.max(0,target.hp-damage);
   noteCreatureAttacked(target,attacker,damage);
   if(hunt&&target.hp<=0)attacker.hunger=Math.min(100,attacker.hunger+55);
   finishEdit();updateUI();saveBank();
 }
 if(roll>chance)noteCreatureAttacked(target,attacker);
 const message=attacker.name+(move?' · '+move.name:'')+' → '+target.name+' · '+translateSiteText(roll<=chance?'Acertou.':'Errou.')+' D100 '+roll+'/'+chance+'% · '+target.hp+'/'+target.maxHp+' PV';
 if(state.mode==='player')worldNotice(message);else creatureCombatNotice(message);
 return true;
}
function creatureAttackReach(attacker){
 return creatureIsRooted(attacker)?40*creatureRenderScale(attacker):32+(attacker.creature?creatureMapWidth(attacker)*.22:8);
}
function handleCreatureAttackClick(x,y){
 const attacker=gmCreatureAttack;
 if(!attacker)return false;
 const target=state.entities.filter(ent=>ent!==attacker&&ent.hp>0&&creatureAttackLevelAllowed(attacker,ent)&&(ent.type==='pc'||ent.type==='npc'||combatCreature(ent))&&
   (Math.hypot(ent.x-x,ent.y-y)<24||Math.hypot(ent.x-x,ent.y-creatureHoverHeight(ent,performance.now())-y)<22))
   .sort((a,b)=>Math.hypot(a.x-x,a.y-7-y)-Math.hypot(b.x-x,b.y-7-y))[0];
 if(!gmActors().includes(attacker)||!target){
   creatureCombatNotice('Clique em um alvo vivo: personagem, NPC ou criatura.');
   return true;
 }
 gmCreatureAttack=null;
 gmCreatureOrder={attacker,target,move:armedCreatureMove};
 refreshCreatureCombatControls();
 creatureCombatNotice(translateSiteText('Alvo selecionado.')+' '+target.name);
 return true;
}
function advanceCreatureAttack(attacker,target,floor,now,elapsed,move=null,hunt=false){
 if(!creatureAttackLevelAllowed(attacker,target)||creatureAttackLineBlocked(attacker,target,floor))return 'blocked';
 return advanceVisibleCreatureAttack(attacker,target,floor,now,elapsed,move,hunt);
}
function advanceVisibleCreatureAttack(attacker,target,floor,now,elapsed,move=null,hunt=false){
 if(attacker.hp<=0||target.hp<=0)return 'blocked';
 const dx=target.x-attacker.x,dy=target.y-attacker.y,distance=Math.hypot(dx,dy);
 if(distance<=creatureAttackReach(attacker)){
   return resolveCreatureMeleeAttack(attacker,target,floor,now,move,hunt)?'done':'waiting';
 }
 return attacker.floor===target.floor&&!creatureIsRooted(attacker)&&moveCreatureToward(attacker,dx,dy,distance,elapsed)?'moving':'blocked';
}
function tryCreatureStep(attacker,x,y){
 const dx=x-attacker.x,dy=y-attacker.y;
 const distance=Math.hypot(dx,dy);
 if(!distance||!canWalkStep(attacker,x,y))return false;
 attacker.x=x;attacker.y=y;
 attacker.facingX=dx/distance;attacker.facingY=dy/distance;
 markEntityWalking(attacker,130);
 return true;
}
function creatureTravelStep(actor,elapsed,speed){
 const step=Math.min(4,elapsed*speed);
 if(creatureIsFlying(actor))return step;
 const floor=state.scenes[actor.sceneId]?.floors[actor.floor];
 if(!floor)return 0;
 const {grass,water}=terrainFootingAt(floor,actor.x,actor.y);
 return step*groundFootingSpeedFactor(actor,grass,water);
}
function moveCreatureToward(attacker,dx,dy,distance,elapsed){
 const speed=Math.min(distance,creatureTravelStep(attacker,elapsed,65));
 if(!(speed>0))return false;
 const stepX=dx/distance*speed,stepY=dy/distance*speed;
 for(const [x,y] of [[attacker.x+stepX,attacker.y+stepY],[attacker.x+stepX,attacker.y],[attacker.x,attacker.y+stepY]]){
   if(tryCreatureStep(attacker,x,y))return true;
 }
 return false;
}
const creatureBehaviour=new WeakMap();
const creatureLastSeen=new WeakMap();
const creatureHungerClock=new WeakMap();
const creatureSearchTimeout=2500;
const creaturePursuitRadius=300;

function clearCreatureAggression(creature){
 creatureBehaviour.delete(creature);
 creatureLastSeen.delete(creature);
}

function rememberCreatureTarget(creature,target,floor,until){
 const seen=creatureLastSeen.get(creature)||{};
 seen.target=target;seen.x=target.x;seen.y=target.y;
 seen.floor=floor;seen.attitude=creature.attitude;seen.until=until;
 creatureLastSeen.set(creature,seen);
}

function noteCreatureAttacked(creature,attacker,damage=0){
 if(!combatCreature(creature)||creature===attacker)return;
 const now=performance.now();
 const previous=creatureBehaviour.get(creature);
 if(creatureLastSeen.get(creature)?.target!==attacker)creatureLastSeen.delete(creature);
 const injured=creature.hp>0&&damage>0&&(creature.hp<=creature.maxHp*.25||damage>=creature.maxHp*.4);
 const fleeUntil=creature.attitude==='Hostil'?0:injured?now+6500:
   (previous?.target===attacker?previous.fleeUntil:0);
 creatureBehaviour.set(creature,{target:attacker,provokedUntil:now+11000,fleeUntil});
 if(fleeUntil>now){
   creatureLastSeen.delete(creature);
   return;
 }
 // The attacker can leave sight before the next autonomy update.
 const floor=state.scenes[creature.sceneId]?.floors[creature.floor];
 if(floor&&creatureAutonomyEnabled(creature)&&!creatureIsRooted(creature)&&creature.floor===attacker.floor&&
    creatureAttackLevelAllowed(creature,attacker)&&
    Math.hypot(attacker.x-creature.x,attacker.y-creature.y)<=creaturePursuitRadius&&
    !creatureAttackLineBlocked(creature,attacker,floor))
   rememberCreatureTarget(creature,attacker,floor,now+creatureSearchTimeout);
}

function creatureSpeciesKey(ent){
 const sheet=ent.mesaSourceSheet;
 return String(sheet?.especie||sheet?.raca||ent.spawnedFrom||ent.species||ent.name)
   .normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
}

function creatureIsOrganic(ent){
 if(mesaCreatureProfiles[creatureArtKey(ent)]?.organic===false)return false;
 const species=creatureSpeciesKey(ent);
 return !/^(robo|maquina|sentinela|drone)/.test(species);
}

function creaturePower(ent){
 return (ent.attrs?.FOR||10)+(ent.attrs?.TAM||10)+ent.hp;
}

function closestCreatureTarget(attacker,candidates,floor,range){
 let closest=null,best=range;
 for(const target of candidates){
   const distance=Math.hypot(target.x-attacker.x,target.y-attacker.y);
   if(distance>best)continue;
   const blocked=target.sceneId===attacker.sceneId&&target.floor!==attacker.floor?
     creatureAttackLineBlocked(attacker,target,floor):crossesWall(floor,attacker.x,attacker.y,target.x,target.y);
   if(blocked)continue;
   closest=target;best=distance;
 }
 return closest;
}
function fleeCreature(attacker,threat,elapsed){
 const dx=attacker.x-threat.x,dy=attacker.y-threat.y;
 const angle=Math.atan2(dy,dx);
 const speed=creatureTravelStep(attacker,elapsed,98);
 if(speed<=0)return false;
 for(const turn of [0,.6,-.6,1.15,-1.15]){
   const x=attacker.x+Math.cos(angle+turn)*speed,y=attacker.y+Math.sin(angle+turn)*speed;
   if(tryCreatureStep(attacker,x,y))return true;
 }
 return false;
}
function creatureAutonomyEnabled(actor){
 return actor.autoCreatureAttack??['Hostil','Neutro'].includes(actor.attitude);
}

function creatureHasNearbyCompanion(target,players){
 const floor=state.scenes[target.sceneId]?.floors[target.floor];
 if(!floor)return false;
 return players.some(other=>other!==target&&!tokenIsProne(other)&&other.sceneId===target.sceneId&&other.floor===target.floor&&
   Math.hypot(target.x-other.x,target.y-other.y)<=120&&
   !crossesWall(floor,target.x,target.y,other.x,other.y));
}

function chooseCreatureBehaviour(attacker,actors,players,floor,now){
 const memory=creatureBehaviour.get(attacker);
 const threat=memory?.target;
 const neutral=attacker.attitude==='Neutro';
 if(threat&&!tokenIsProne(threat)&&memory.provokedUntil>now&&
    (threat.type==='pc'?players.includes(threat):state.entities.includes(threat))&&
    creatureAttackLevelAllowed(attacker,threat)){
   const distance=Math.hypot(threat.x-attacker.x,threat.y-attacker.y);
   const canRetreat=!creatureIsRooted(attacker)&&attacker.floor===threat.floor;
   const maxDistance=canRetreat?creaturePursuitRadius:creatureAttackReach(attacker);
   if(distance<=maxDistance&&!creatureAttackLineBlocked(attacker,threat,floor)){
     const frightened=attacker.attitude!=='Hostil'&&memory.fleeUntil>now;
     const flee=canRetreat&&(frightened||
       neutral&&threat.type==='pc'&&creatureHasNearbyCompanion(threat,players));
     return {target:threat,flee};
   }
   // A neutral creature keeps its attention on the provocation while the
   // threat is still eligible. The caller can follow its last seen position.
   if(neutral)return null;
 }
 if(attacker.attitude==='Hostil'){
   const candidates=players.filter(player=>!tokenIsProne(player)&&creatureAttackLevelAllowed(attacker,player));
   const target=closestCreatureTarget(attacker,candidates,floor,creatureIsRooted(attacker)?creatureAttackReach(attacker):170);
   if(target)return {target};
 }
 if(!neutral||!creatureIsOrganic(attacker)||(attacker.hunger??100)>30)return null;
 // A returned lizard waits for the keeper's ration. Threat response still takes priority.
 if(calicoLizardAwaitsFeeding(attacker))return null;

 const fruit=closestCreatureTarget(attacker,floor.props.filter(prop=>
   prop.type==='fruitTree'&&prop.harvestDay!==worldDay()),floor,160);
 if(fruit)return {fruit};
 const species=creatureSpeciesKey(attacker);
 const prey=actors.filter(target=>target!==attacker&&!tokenIsProne(target)&&creatureIsOrganic(target)&&
   (target.type!=='pc'||players.includes(target))&&creatureAttackLevelAllowed(attacker,target)&&
   creatureSpeciesKey(target)!==species&&creaturePower(target)<creaturePower(attacker)*.82);
 const animal=closestCreatureTarget(attacker,prey.filter(target=>target.type!=='pc'&&combatCreature(target)),floor,120);
 if(animal)return {target:animal,hunt:true};
 const lonePlayer=closestCreatureTarget(attacker,prey.filter(target=>target.type==='pc'&&
   !creatureHasNearbyCompanion(target,players)),floor,120);
 return lonePlayer?{target:lonePlayer,hunt:true}:null;
}

function forageCreature(attacker,fruit,elapsed){
 const dx=fruit.x-attacker.x,dy=fruit.y-attacker.y,distance=Math.hypot(dx,dy);
 if(distance>42){
   moveCreatureToward(attacker,dx,dy,distance,elapsed);
   return;
 }
 fruit.harvestDay=worldDay();
 attacker.hunger=Math.min(100,attacker.hunger+35);
 saveBank(true);
}

function followLastSeenCreatureTarget(attacker,actors,players,floor,now,elapsed){
 const seen=creatureLastSeen.get(attacker);
 if(!seen)return;
 const {target,x,y}=seen,dx=x-attacker.x,dy=y-attacker.y,distance=Math.hypot(dx,dy);
 if(now>=seen.until||distance<=4||seen.floor!==floor||seen.attitude!==attacker.attitude||
    tokenIsProne(target)||!actors.includes(target)||target.type==='pc'&&!players.includes(target)||
    !creatureAttackLevelAllowed(attacker,target)||
    attacker.attitude==='Neutro'&&target.type==='pc'&&creatureHasNearbyCompanion(target,players)){
   creatureLastSeen.delete(attacker);
   return;
 }
 // Walk to the last observed position without aiming at or attacking the hidden target.
 moveCreatureToward(attacker,dx,dy,distance,elapsed);
}

function updateCreatureAutonomy(elapsed){
 const liveHost=!guestPage&&Boolean(cloudCampaign.id);
 if(!liveHost&&(state.mode==='architect'||document.querySelector('dialog[open]')))return;
 const now=performance.now();
 const activeFloor=getScene().floors[state.currentFloor];
 const activeActors=!liveHost||gmCreatureOrder?gmActors():null;
 const localCombat=state.mode!=='architect'&&!document.querySelector('dialog[open]');
 const availablePlayer=ent=>ent.type==='pc'&&ent.hp>0&&(
   !liveHost||now-(recentCloudPlayerActivity.get(ent.id)??-Infinity)<cloudPlayerActivityWindow||
   localCombat&&ent.sceneId===state.activeSceneId&&ent.floor===state.currentFloor
 );
 const orderedAttacker=gmCreatureOrder?.attacker;
 if(gmCreatureOrder){
   const {attacker,target,move}=gmCreatureOrder;
   if(state.mode!=='gm'||attacker.hp<=0||!activeActors.includes(attacker)||!state.entities.includes(target)||!creatureAttackLevelAllowed(attacker,target)||target.hp<=0)gmCreatureOrder=null;
   else {
     const result=advanceCreatureAttack(attacker,target,activeFloor,now,elapsed,move);
     if(result==='done'||result==='blocked')gmCreatureOrder=null;
     if(result==='blocked')creatureCombatNotice('O caminho ou a linha de ataque está bloqueada.');
   }
 }
 const controlled=state.mode==='gm'?getGmControlledEntity():activeActor();
 const occupiedFloors=new Set();
 if(localCombat)occupiedFloors.add(state.activeSceneId+'/'+state.currentFloor);
 const aerialPlayersByLevel=new Map();
 for(const player of liveHost?state.entities:activeActors){
   if(!availablePlayer(player))continue;
   const scene=state.scenes[player.sceneId];
   if(!scene?.floors[player.floor])continue;
   occupiedFloors.add(player.sceneId+'/'+player.floor);
   if(!combatantInFlight(player))continue;
   const level=floorLevel(scene,player.floor);
   if(level<=0)continue;
   // Only rooted creatures can reach an airborne target on an adjacent level.
   for(const adjacent of [level-1,level+1]){
     const key=player.sceneId+'/'+adjacent;
     if(!aerialPlayersByLevel.has(key))aerialPlayersByLevel.set(key,[]);
     aerialPlayersByLevel.get(key).push(player);
   }
 }
 const groups=new Map();
 // Local play normally simulates only the visible floor. Include nearby rooted
 // attackers when an airborne player can be reached from an adjacent floor.
 const candidates=liveHost||aerialPlayersByLevel.size?state.entities:activeActors;
 for(const actor of candidates){
   const floor=state.scenes[actor.sceneId]?.floors[actor.floor];
   if(!floor)continue;
   const key=actor.sceneId+'/'+actor.floor;
   if(!occupiedFloors.has(key)&&!aerialPlayersByLevel.has(actor.sceneId+'/'+floor.level))continue;
   if(!liveHost&&actor.floor!==state.currentFloor&&!creatureIsRooted(actor))continue;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(actor);
 }
 for(const actors of groups.values()){
   const players=actors.filter(availablePlayer);
   const {sceneId,floor:index}=actors[0];
   const scene=state.scenes[sceneId],floor=scene.floors[index];
   const onActiveFloor=occupiedFloors.has(sceneId+'/'+index);
   const aerialPlayers=aerialPlayersByLevel.size?aerialPlayersByLevel.get(sceneId+'/'+floorLevel(scene,index)):null;
   if(!onActiveFloor&&!aerialPlayers)continue;
   const rootedPlayers=aerialPlayers?players.concat(aerialPlayers):players;
   for(const attacker of actors){
     if(!creatureAutonomyEnabled(attacker)||attacker.hp<=0||attacker===orderedAttacker||attacker===controlled||
        dragonRider(attacker)||attacker===draggingEntity||attacker===gmCreatureAttack||attacker.sleepPose||actorIncapacitated(attacker)||!combatCreature(attacker))continue;
     const rooted=creatureIsRooted(attacker);
     if(!onActiveFloor&&!rooted)continue;
     if(creatureIsOrganic(attacker)){
       const seconds=(creatureHungerClock.get(attacker)||0)+elapsed;
       if(seconds>=30){attacker.hunger=Math.max(0,(attacker.hunger??100)-1);creatureHungerClock.set(attacker,seconds-30);}
       else creatureHungerClock.set(attacker,seconds);
     }
     const behaviour=chooseCreatureBehaviour(attacker,actors,rooted?rootedPlayers:players,floor,now);
     if(!behaviour){
       if(!rooted)followLastSeenCreatureTarget(attacker,actors,players,floor,now,elapsed);
       continue;
     }
     const {target}=behaviour;
     const hostile=attacker.attitude==='Hostil';
     const provoked=creatureBehaviour.get(attacker)?.provokedUntil??now;
     const searchUntil=hostile?now+creatureSearchTimeout:Math.min(provoked,now+creatureSearchTimeout);
     if(!rooted&&target?.floor===index&&!behaviour.flee&&!behaviour.hunt&&searchUntil>now){
       rememberCreatureTarget(attacker,target,floor,searchUntil);
     }else creatureLastSeen.delete(attacker);
     if(behaviour.fruit)forageCreature(attacker,behaviour.fruit,elapsed);
     else if(behaviour.flee){
       if(!fleeCreature(attacker,behaviour.target,elapsed))
         creatureMeleeAttack(attacker,behaviour.target,floor,now);
     }
     // Target selection has already checked floor and cover for this update.
     else advanceVisibleCreatureAttack(attacker,target,floor,now,elapsed,null,behaviour.hunt);
   }
 }
}
function drawCreatureStrike(floor){
 if(creatureStrike?.floor!==floor&&creatureStrike?.targetFloor!==floor)return;
 const {x0,y0,x,y,hit,energy,until}=creatureStrike;
 const remaining=(until-performance.now())/270;
 if(remaining<=0)return;
 const angle=Math.atan2(y-y0,x-x0);
 ctx.save();ctx.translate(x,y-4);ctx.rotate(angle);
 ctx.globalAlpha=remaining;ctx.strokeStyle=hit?'#ffc097':'#c5c8c4';ctx.lineWidth=2;
 if(energy){
  for(const [width,color] of [[12,'#38dfff48'],[7,'#4ee8fdbb'],[2.5,'#edffff']]){
   ctx.lineWidth=width;ctx.strokeStyle=color;ctx.beginPath();
   ctx.moveTo(-23,-17+9*(1-remaining));
   ctx.quadraticCurveTo(5,-19,12,13);ctx.stroke();
  }
  ctx.restore();return;
 }
 for(const offset of [-4,0,4]){
   ctx.beginPath();ctx.moveTo(-16,offset-7);ctx.quadraticCurveTo(-2,offset-5,3,offset+4);ctx.stroke();
 }
 ctx.restore();
}
