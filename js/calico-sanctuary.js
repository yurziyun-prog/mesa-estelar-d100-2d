const CALICO_SANCTUARY='calico_sanctuary';
const sanctuaryKey='Cartão do depósito de Calico';
const sanctuaryPulse='Emissor de repouso';
const sanctuaryCabinet={x:390,y:522};
const CALICO_LIZARD='calico_zoo_lizard';
const CALICO_HAULER='calico_zoo_hauler';
const CALICO_KEEPER='calico_zoo_keeper';
const sanctuarySupplyGate={x:326,y:462};
const sanctuaryRockGate={x:423,y:286};
const sanctuaryRockPen={x:270,y:92,w:308,h:194};
const sanctuaryFeeder={x:460,y:236};
const sanctuaryHaulRoute=[
 {x:600,y:516},{x:575,y:376},{x:423,y:329},{x:423,y:236}
];
const calicoHaulDetours=new WeakMap();
const sanctuaryPoints=[
 {id:'reception',x:200,y:316,pt:'Recepção',zh:'接待处'},
 {id:'rocks',x:498,y:322,pt:'Recinto rochoso',zh:'岩地围场'},
 {id:'marsh',x:864,y:322,pt:'Recinto alagado',zh:'湿地围场'},
 {id:'service',x:564,y:485,pt:'Estação de manejo',zh:'饲养站'}
];
const calicoSurveyStops=sanctuaryPoints.filter(point=>point.id!=='reception');
const calicoObjectiveElement=document.getElementById('calicoObjective');
let calicoNextObjectiveCheck=0;

function mergeCalicoSurvey(actor,visited){
 if(!Array.isArray(visited))return;
 actor.calicoSurvey=calicoSurveyStops.filter(point=>
  actor.calicoSurvey?.includes(point.id)||visited.includes(point.id)).map(point=>point.id);
}

function sanctuaryWall(floor,x1,y1,x2,y2,material,color){
 floor.walls.push({x1,y1,x2,y2,width:12,material,color});
}

function sanctuaryEnclosure(floor,x,y,w,h,opening,material,color,locked=false){
 const bottom=y+h;
 sanctuaryWall(floor,x,y,x+w,y,material,color);
 sanctuaryWall(floor,x,y,x,bottom,material,color);
 sanctuaryWall(floor,x+w,y,x+w,bottom,material,color);
 sanctuaryWall(floor,x,bottom,opening-44,bottom,material,color);
 sanctuaryWall(floor,opening+44,bottom,x+w,bottom,material,color);
 floor.doors.push({x:opening,y:bottom,width:88,orient:'h',mechanism:'sliding',material:'metal',
  style:'futurist',color,open:false,...(locked?{keyId:sanctuaryKey}:{})});
}

function buildCalicoSanctuary(){
 const floor=createEmptyFloor('mesaGrass');
 floor.level=0;
 floor.terrainBounds={x:56,y:48,w:976,h:660};
 floor.bounds={...floor.terrainBounds};
 for(const [x,y,w,h,mat] of [
  [78,347,902,58,'mossJointPaving'],[531,389,68,226,'mossJointPaving'],[294,388,64,76,'mossJointPaving'],
  [312,117,230,142,'patchyBedrock'],[646,102,253,159,'deepGreenGrass'],
  [716,128,134,91,'water'],[212,468,242,142,'scifiMetal'],[631,486,289,145,'mesaDrySoil']
 ])floor.areas.push({x,y,w,h,mat,...(mat==='water'?{water:{color:'#317e77',depth:'shallow',waves:.45}}:{})});
 const pen=sanctuaryRockPen;
 sanctuaryEnclosure(floor,pen.x,pen.y,pen.w,pen.h,sanctuaryRockGate.x,'wallCastle','#7c8b7b');
 sanctuaryEnclosure(floor,624,92,318,194,783,'wallCastle','#698988');
 // The supply room opens north onto the public path.
 sanctuaryWall(floor,207,462,282,462,'wallMetal','#809391');
 sanctuaryWall(floor,370,462,461,462,'wallMetal','#809391');
 sanctuaryWall(floor,207,462,207,615,'wallMetal','#809391');
 sanctuaryWall(floor,461,462,461,615,'wallMetal','#809391');
 sanctuaryWall(floor,207,615,461,615,'wallMetal','#809391');
 floor.doors.push({...sanctuarySupplyGate,width:88,orient:'h',mechanism:'sliding',style:'futurist',
  open:false,keyId:sanctuaryKey,color:'#728d90'});
 floor.chests.push({x:278,y:559,style:'futurist',opened:false,loot:['Binóculos','Analisador Portátil']});
 for(const [x,y,type,scale] of [
  [135,170,'tree',1.22],[116,274,'bush',.9],[503,158,'rock',1.32],[368,182,'rock',.85],
  [885,146,'tree',.95],[665,181,'bush',.8],[820,187,'fishSchool',.75],
  [968,253,'fruitTree',.98],[982,563,'tree',1.27],[116,531,'fruitTree',1.08],
  [708,590,'rock',1.23],[850,543,'bush',1.16],[902,609,'fruitTree',.95],
  [416,565,'cargoContainer',1],[241,507,'futureLightPanel',1]
 ])floor.props.push({x,y,type,scale});
 floor.props.push({x:442,y:412,type:'key',keyId:sanctuaryKey,label:sanctuaryKey});
 return {name:'Santuário de Calico',style:'normal',floors:[floor],
  sanctuaryPassage:{x:104,y:376,destination:'scene_1'}};
}

function installCalicoSanctuary(bank=state){
 if(bank.calicoSanctuaryInstalled||bank.scenes[CALICO_SANCTUARY])return;
 const house=bank.scenes.scene_1,floor=house?.floors[0];
 const bounds=floor?.terrainBounds||floor?.bounds;
 if(!bounds||!house.floors[1])return;
 if(house.sanctuaryPassage?.destination!==CALICO_SANCTUARY){
  if(!floor.doors.some(door=>door.keyId==='chave_dourada'))return;
  const y=bounds.y+bounds.h-44;
  const candidates=[.39,.51,.28,.66].map(fraction=>bounds.x+bounds.w*fraction);
  const x=candidates.find(point=>canMoveTo(0,point,y,false,null,null,null,house));
  if(x===undefined)return;
  house.sanctuaryPassage={x,y,destination:CALICO_SANCTUARY};
 }
 bank.calicoSanctuaryInstalled=true;
 bank.scenes[CALICO_SANCTUARY]=buildCalicoSanctuary();
 const residents=[
  {id:CALICO_KEEPER,name:'Íris Vale',role:'Veterinária',species:'Humano',sex:'Feminino',x:218,y:247,
   appearance:{body:'broad',hairStyle:'short',hair:'#392d36',skin:'#9d6546',clothing:'#749783'},hp:24,
   sanctuaryArt:'keeper',attitude:'Aliado'},
  {id:CALICO_HAULER,name:'Mimo · Robô tratador',role:'Tratador',species:'Robô imperial',x:600,y:516,
   sanctuaryArt:'hauler',hp:30,attitude:'Aliado'},
  {id:CALICO_LIZARD,name:'Lagarto de Basalto',role:'Fera',species:'Réptil de Calico',x:742,y:523,
   creature:{form:'reptile',color:'#586b57',scale:1.55},sanctuaryArt:'lizard',hp:20,attitude:'Neutro',autoCreatureAttack:true},
  {id:'calico_zoo_moth',name:'Mariposa Cinza de Calico',role:'Animal',species:'Artrópode',x:697,y:230,
   creature:{form:'winged',color:'#857e9d',scale:1.1,flying:true},hp:14,attitude:'Neutro'}
 ];
 for(const resident of residents)bank.entities.push({
  type:'npc',sceneId:CALICO_SANCTUARY,floor:0,maxHp:resident.hp,hunger:100,
  autoCreatureAttack:false,inventory:[],attrs:{FOR:12,DES:12,CON:12,TAM:12,INT:10,POD:10,CAR:10},...resident
 });
}

function localExpeditionActor(actor){
 return !playerHostView&&(guestPage?cloudPractice&&!cloudPracticeSwitching:!cloudKnownPositions.has(actor.id));
}

function nearbyExpeditionPassage(actor,scene){
 if(actor?.type!=='pc'||actor.floor!==0||!scene?.floors?.[0])return null;
 return [scene.sanctuaryPassage,scene.investigationPassage].find(entry=>entry&&
  Math.hypot(actor.x-entry.x,actor.y-entry.y)<=39&&
  !crossesWall(scene.floors[0],actor.x,actor.y,entry.x,entry.y))||null;
}

function expeditionLanding(actor,passage){
 const destination=state.scenes[passage.destination];
 const exit=[destination?.sanctuaryPassage,destination?.investigationPassage].find(entry=>entry?.destination===actor.sceneId);
 if(!destination?.floors?.[0]||!exit)return {notice:sessionLabel('A passagem está desativada neste mapa.','这张地图上的通道已关闭。')};
 const eastbound=passage.destination===CALICO_SANCTUARY||passage.destination===RIVER_RUINS;
 const offsets=eastbound?[[48,0],[44,34],[44,-34]]:[[0,-50],[-50,-24],[50,-24]];
 const arrival=offsets.map(([dx,dy])=>({x:exit.x+dx,y:exit.y+dy})).find(({x,y})=>
  canMoveTo(0,x,y,false,null,null,actor,destination)&&!state.entities.some(other=>
   other.id!==actor.id&&other.sceneId===passage.destination&&other.floor===0&&!tokenIsProne(other)&&
   !creatureIsFlying(other)&&Math.hypot(other.x-x,other.y-y)<26));
 return arrival?{arrival}:{notice:sessionLabel('A chegada está bloqueada.','通道出口被挡住了。')};
}

function calicoInteractionRange(actor,floor){
 return (point,range)=>Math.hypot(actor.x-point.x,actor.y-point.y)<=range&&
  !crossesWall(floor,actor.x,actor.y,point.x,point.y);
}

function calicoKeeperInReach(near){
 const keeper=calicoResident(CALICO_KEEPER);
 return keeper?.hp>0&&!tokenIsProne(keeper)&&near(keeper,36)?keeper:null;
}

function showCalicoSurveySign(actor,point){
 const count=actor.calicoSurvey?.length??0;
 if(point.id==='reception'){
  worldNotice(count===3?
   sessionLabel('Ronda concluída. O cartão abre o depósito de equipamentos.','巡查完毕。门卡可以打开设备仓库。'):
   sessionLabel('Ronda de Calico: confira os dois recintos e a estação de manejo. Procure o cartão do depósito junto ao caminho.',
    '卡利科巡查：检查两个围场和饲养站，并沿小路寻找设备仓库的门卡。'));
  return;
 }
 const detail=point.id==='rocks'?
  sessionLabel('O portão rochoso dá acesso ao comedouro do lagarto.','穿过岩地围场门就能到蜥蜴的食槽。'):
  point.id==='marsh'?
   sessionLabel('O recinto alagado é o habitat da mariposa cinza.','湿地围场是灰蛾的栖息地。'):
   sessionLabel('O Mimo é o tratador do santuário. Ele recolhe o lagarto enquanto ele dorme.','米莫是保护区的饲养员，会趁蜥蜴睡着时把它接回来。');
 worldNotice(sessionLabel('Ronda','巡查')+' '+count+'/3 · '+detail);
}

function showCalicoKeeperGuidance(actor,keeper,floor){
 const finished=calicoSurveyStops.every(stop=>actor.calicoSurvey?.includes(stop.id))&&calicoResident(CALICO_LIZARD)?.calicoFed;
 const message=finished?
  sessionLabel('Ronda e resgate registrados.','巡查和救援都已记录。'):
  calicoObjectiveText(actor,floor,true);
 say(keeper,message);
 worldNotice(keeper.name+' · '+message);
}

function readCalicoGuidanceLocally(actor){
 if(actor?.type!=='pc'||actor.sceneId!==CALICO_SANCTUARY||state.activeSceneId!==actor.sceneId||actor.floor!==0||
    actor.hp<=0||actorIncapacitated(actor)||actor.sleepPose||actor.seatPose||actor.stairClimb||
    liftRides.has(actor)||riddenDragon(actor))return false;
 const floor=getScene().floors[0];
 const near=calicoInteractionRange(actor,floor);
 const keeper=calicoKeeperInReach(near);
 if(keeper){
  showCalicoKeeperGuidance(actor,keeper,floor);
  return true;
 }
 if(near(sanctuaryCabinet,35))return false;
 const point=sanctuaryPoints.find(entry=>near(entry,29));
 if(!point||point.id!=='reception'&&!actor.calicoSurvey?.includes(point.id))return false;
 showCalicoSurveySign(actor,point);
 return true;
}

function interactCalicoSanctuary(actor){
 if(actor.type!=='pc'||actor.floor!==0||actor.sceneId!==state.activeSceneId)return null;
 const scene=getScene(),floor=scene.floors[0];
 const near=calicoInteractionRange(actor,floor);
 const passage=nearbyExpeditionPassage(actor,scene);
 if(passage){
  if(!localExpeditionActor(actor)){
   worldNotice(sessionLabel('A travessia precisa ser confirmada na campanha.','联机战役需要确认此次换图。'));
   return false;
  }
  const {arrival,notice}=expeditionLanding(actor,passage);
  if(!arrival){worldNotice(notice);return false;}
  beginEdit();
  Object.assign(actor,arrival,{sceneId:passage.destination,floor:0});
  state.activeSceneId=actor.sceneId;
  state.currentFloor=0;
  if(state.mode==='gm')state.modeScenes.gm=actor.sceneId;
  finishEdit();
  refreshSceneSelect();updateFloorLabel();updateUI();refreshGmFocus();
  if(state.mode==='gm')centerMap(true);else recenterView(true);
  saveBank(true);
  if(passage.destination===RIVER_RUINS){
   const hint=touchPointer.matches?
    sessionLabel('Ruínas do Rio · Toque sobre vestígios próximos.','河畔遗迹 · 点按附近的线索。'):
    sessionLabel('Ruínas do Rio · Clique com o botão direito sobre vestígios próximos.','河畔遗迹 · 右键检查附近的线索。');
   worldNotice(hint);
   if(touchPointer.matches)say(actor,hint);
  }else worldNotice(getScene().name);
  return true;
 }
 if(actor.sceneId!==CALICO_SANCTUARY)return null;
 const keeper=calicoKeeperInReach(near);
 if(keeper){
  showCalicoKeeperGuidance(actor,keeper,floor);
  return true;
 }
 if(near(sanctuaryCabinet,35)){
  if(actor.inventory.includes(sanctuaryPulse)){
   worldNotice(sessionLabel('Equipe o emissor na mão e interaja perto do lagarto.','请将发射器装备到手上，再到蜥蜴附近互动。'));
   return false;
  }
  beginEdit();
  const stored=storeInBackpack(actor,sanctuaryPulse);
  finishEdit();
  if(stored){saveBank(true);updateUI();}
  worldNotice(stored?
   sessionLabel('Emissor de repouso recolhido. Equipe-o na mão e interaja perto do lagarto.','已拾取休眠发射器。请将它装备到手上，再到蜥蜴附近互动。'):
   sessionLabel('Sem espaço na mochila.','背包已满。'));
  // The cabinet remains available to other players. Only this inventory changed.
  return false;
 }
 const point=sanctuaryPoints.find(entry=>near(entry,29));
 // Reading a nearby sign takes priority over handling animals in its vicinity.
 if(!point){
  const care=interactCalicoCare(actor,near,floor);
  return care??sedateCalicoLizard(actor,floor);
 }
 const done=actor.calicoSurvey||[];
 const firstVisit=point.id!=='reception'&&!done.includes(point.id);
 if(firstVisit){
  beginEdit();
  actor.calicoSurvey=[...done,point.id];
  finishEdit();saveBank(true);
 }
 showCalicoSurveySign(actor,point);
 return firstVisit;
}

function sedateCalicoLizard(actor,floor){
 if(!calicoEmitterEquipped(actor))return null;
 const lizard=state.entities.find(ent=>ent.id===CALICO_LIZARD&&ent.sceneId===actor.sceneId&&ent.floor===actor.floor);
 if(!lizard)return null;
 const distance=Math.hypot(actor.x-lizard.x,actor.y-lizard.y);
 if(distance>118||lizard.calicoRecovered||lizard.calicoCargo)return null;
 const door=nearbyInteractableDoor(floor,actor);
 if(door&&(lizard.sleepPose||Math.hypot(actor.x-door.x,actor.y-door.y)<=distance))return null;
 if(lizard.hp<=0||lizard.sleepPose||creatureIsFlying(lizard)){
  worldNotice(sessionLabel('O lagarto precisa estar acordado, vivo e no chão.','蜥蜴必须清醒、存活并且在地面上。'));
  return false;
 }
 if(distance>68||crossesWall(floor,actor.x,actor.y,lizard.x,lizard.y)){
  worldNotice(sessionLabel('Aproxime-se do lagarto por um caminho livre.','请从没有障碍的方向接近蜥蜴。'));
  return false;
 }
 beginEdit();
 clearCreatureAggression(lizard);
 lizard.sleepPose='calicoSedated';
 lizard.calicoWakeAt=Date.now()+90000;
 finishEdit();saveBank(true);
 worldNotice(sessionLabel('O Lagarto de Basalto adormeceu. Chame o Mimo na estação de manejo.','玄武岩蜥蜴睡着了。请到饲养站呼叫米莫。'));
 return true;
}

function calicoResident(id){
 return state.entities.find(ent=>ent.id===id&&ent.sceneId===CALICO_SANCTUARY&&ent.floor===0);
}

function calicoResidentProgress(actor){
 if(actor.sanctuaryArt==='hauler')return {sanctuaryArt:actor.sanctuaryArt,
  calicoHaulStep:actor.calicoHaulStep??null,calicoRouteBlocked:calicoHaulDetours.get(actor)?.blocked===true};
 if(actor.sanctuaryArt==='lizard')return {sanctuaryArt:actor.sanctuaryArt,
  calicoCargo:Boolean(actor.calicoCargo),calicoRecovered:Boolean(actor.calicoRecovered),calicoFed:Boolean(actor.calicoFed),
  calicoWakeAt:actor.calicoWakeAt??null};
 if(actor.sanctuaryArt==='keeper')return {sanctuaryArt:actor.sanctuaryArt};
 return null;
}

function calicoRockGate(floor){
 return floor.doors.find(door=>door.x===sanctuaryRockGate.x&&door.y===sanctuaryRockGate.y&&door.orient==='h');
}

function insideCalicoRockPen(entity){
 return entity.y<sanctuaryRockGate.y&&pointInArchitectArea(sanctuaryRockPen,entity.x,entity.y);
}

function calicoLizardAwaitsFeeding(actor){
 return actor.id===CALICO_LIZARD&&actor.sceneId===CALICO_SANCTUARY&&actor.floor===0&&
  actor.calicoRecovered&&!actor.calicoFed&&insideCalicoRockPen(actor);
}

function calicoEmitterEquipped(actor){
 return actor.equipment?.hand===sanctuaryPulse||actor.equipment?.leftHand===sanctuaryPulse;
}

function calicoFeedingBlocker(floor,lizard,hauler,gate){
 if(gate.open)
  return sessionLabel('Feche o portão rochoso antes de alimentar o lagarto.','喂食前请关闭岩地围场门。');
 if(lizard.sleepPose)
  return sessionLabel('Espere o lagarto acordar antes de servir a ração.','请等蜥蜴醒来后再喂食。');
 if(!insideCalicoRockPen(lizard)||
    Math.hypot(lizard.x-sanctuaryFeeder.x,lizard.y-sanctuaryFeeder.y)>72||
    Math.hypot(hauler.x-sanctuaryFeeder.x,hauler.y-sanctuaryFeeder.y)>70)
  return sessionLabel('O Mimo e o lagarto precisam estar perto do comedouro.','米莫和蜥蜴都需要靠近食槽。');
 if(crossesWall(floor,hauler.x,hauler.y,lizard.x,lizard.y))
  return sessionLabel('Libere a passagem entre o Mimo e o lagarto.','请清理米莫和蜥蜴之间的通道。');
 return '';
}

function calicoHaulGuidance(hauler,gate){
 const step=hauler.calicoHaulStep;
 const blocked=guestPage&&!cloudPractice?hauler.calicoRouteBlocked:calicoHaulDetours.get(hauler)?.blocked;
 if(step===-2&&!gate.open&&hauler.y<gate.y)
  return sessionLabel('Abra o portão rochoso para o Mimo sair do recinto.','打开岩地围场门，让米莫出去。');
 if(step<0){
  if(blocked)return sessionLabel('Libere o caminho do Mimo até o lagarto adormecido.','请让出米莫前往熟睡蜥蜴的通道。');
  return sessionLabel('Mimo está indo buscar o lagarto. Deixe o caminho livre.','米莫正在去接蜥蜴。请让出通道。');
 }
 if(blocked)
  return sessionLabel('Mimo está com o caminho bloqueado. Libere a rota e o espaço junto ao comedouro.','米莫的路线被堵住了。请让出通道和食槽旁的空间。');
 if(!gate.open)return sessionLabel('Abra o portão rochoso e deixe a passagem livre para o Mimo.','打开岩地围场门，为米莫让出通道。');
 return sessionLabel('Deixe o caminho livre para o Mimo levar o lagarto ao recinto.','让出通道，让米莫把蜥蜴送回围场。');
}

function calicoObjectiveText(actor,floor,sharedNotice=false){
 const remaining=calicoSurveyStops.filter(point=>!actor.calicoSurvey?.includes(point.id));
 const survey=sessionLabel('Ronda','巡查')+' '+(calicoSurveyStops.length-remaining.length)+'/'+calicoSurveyStops.length;
 const guide=(pt,zh)=>survey+' · '+sessionLabel(pt,zh);
 const interact=sharedNotice?sessionLabel('Interaja','互动'):
  touchPointer.matches?sessionLabel('Toque em Interagir','点按“互动”'):sessionLabel('Pressione E','按 E');
 const hauler=calicoResident(CALICO_HAULER),lizard=calicoResident(CALICO_LIZARD),gate=calicoRockGate(floor);
 if(lizard?.calicoFed&&!remaining.length)
  return guide('Missão concluída. Lagarto devolvido e alimentado.','任务完成。蜥蜴已回到围场并吃了饲料。');
 if(lizard&&!lizard.calicoFed&&lizard.hp>0&&hauler&&hauler.hp>0&&gate){
  if(lizard.calicoRecovered){
   const blocker=calicoFeedingBlocker(floor,lizard,hauler,gate);
   if(blocker)return survey+' · '+blocker;
   return guide(interact+' no comedouro para o Mimo servir a ração.','在食槽旁'+interact+'，让米莫喂食。');
  }
  if(hauler.calicoHaulStep!=null)return survey+' · '+calicoHaulGuidance(hauler,gate);
  if(lizard.sleepPose==='calicoSedated')
   return guide(interact+' perto do Mimo para ele buscar o lagarto adormecido.','在米莫旁'+interact+'，让它去接睡着的蜥蜴。');
 }
 if(remaining.length){
  const next=remaining[0];
  return guide(interact+' junto à placa: '+next.pt+'.','在标牌旁'+interact+'：'+next.zh+'。');
 }
 if(!lizard||lizard.hp<=0||!hauler||hauler.hp<=0||!gate)
  return guide('Peça ao Mestre para conferir o lagarto, o Mimo e o portão rochoso.','请主持人检查蜥蜴、米莫和岩地围场门。');
 if(calicoEmitterEquipped(actor))
  return guide('Aproxime-se do Lagarto de Basalto com o caminho livre. '+interact+'.','沿无障碍的路线靠近玄武岩蜥蜴，再'+interact+'。');
 if(actor.inventory.includes(sanctuaryPulse))
  return guide('Equipe o Emissor de repouso em uma das mãos.','将休眠发射器装备到任意一只手上。');
 // Published maps mask lock keys, so recognize the supply-room door by its location as well.
 const supplyDoor=floor.doors.find(door=>door.keyId===sanctuaryKey||
  door.keyId==='●'&&door.x===sanctuarySupplyGate.x&&door.y===sanctuarySupplyGate.y&&door.orient==='h');
 if(supplyDoor&&!supplyDoor.open){
  if(actor.inventory.includes(sanctuaryKey))
   return guide('Use o cartão no portão do depósito.','用门卡打开设备仓库门。');
  if(floor.props.some(prop=>prop.type==='key'&&prop.keyId===sanctuaryKey))
   return guide('Procure o cartão do depósito junto ao caminho.','沿小路寻找设备仓库的门卡。');
  return guide('Peça a quem recolheu o cartão para abrir o depósito.','请拿到门卡的角色打开设备仓库门。');
 }
 return guide('Recolha o Emissor de repouso dentro do depósito.','在设备仓库里拾取休眠发射器。');
}

function updateCalicoObjective(now){
 if(state.activeSceneId!==CALICO_SANCTUARY||state.currentFloor!==0||state.mode==='architect'){
  calicoNextObjectiveCheck=0;
  if(!calicoObjectiveElement.hidden){
   calicoObjectiveElement.hidden=true;
   calicoObjectiveElement.textContent='';
   resizeCanvas();
  }
  return;
 }
 // Mission phases change infrequently. Avoid content and layout work while drawing each frame.
 if(now<calicoNextObjectiveCheck)return;
 calicoNextObjectiveCheck=now+240;
 const actor=activeActor();
 const livePlayer=guestPage&&cloudCampaign.active&&!cloudPractice&&!mesaPreviewActor;
 const text=actor?.type==='pc'&&actor.sceneId===CALICO_SANCTUARY&&actor.floor===0&&
  (livePlayer||localExpeditionActor(actor))?calicoObjectiveText(actor,getScene().floors[0]):'';
 if(calicoObjectiveElement.textContent===text)return;
 calicoObjectiveElement.textContent=text;
 calicoObjectiveElement.hidden=!text;
 resizeCanvas();
}

function interactCalicoCare(actor,near,floor){
 const hauler=calicoResident(CALICO_HAULER);
 const atFeeder=near(sanctuaryFeeder,30);
 if(!atFeeder&&(!hauler||!near(hauler,43)))return null;
 if(guestPage&&!localExpeditionActor(actor))return false;
 // Leave the normal interaction available at the gate even when Mimo is waiting nearby.
 const door=nearbyInteractableDoor(floor,actor);
 if(door&&(!atFeeder||Math.hypot(actor.x-door.x,actor.y-door.y)<
    Math.hypot(actor.x-sanctuaryFeeder.x,actor.y-sanctuaryFeeder.y)))return null;
 const lizard=calicoResident(CALICO_LIZARD);
 const gate=calicoRockGate(floor);
 const report=(pt,zh)=>{worldNotice(sessionLabel(pt,zh));return false;};
 if(!gate||!hauler||hauler.hp<=0||!lizard||lizard.hp<=0)
  return report('O resgate precisa do Mimo, do lagarto vivo e do portão rochoso.','救援需要米莫、活着的蜥蜴和岩地围场门。');
 if(lizard.calicoRecovered){
  if(lizard.calicoFed)return report('Manejo concluído. O lagarto está de volta e recebeu a ração.','饲养任务完成。蜥蜴已回到围场并吃了饲料。');
  const blocker=calicoFeedingBlocker(floor,lizard,hauler,gate);
  if(blocker){worldNotice(blocker);return false;}
  if(!atFeeder)return report('Interaja perto do comedouro para pedir a ração ao Mimo.','在食槽旁互动，让米莫喂食。');
  beginEdit();
  lizard.hunger=Math.min(100,(lizard.hunger??100)+25);
  lizard.calicoFed=true;
  finishEdit();saveBank(true);updateUI();
  worldNotice(sessionLabel('Mimo serviu a ração. Manejo concluído!','米莫已投喂饲料。饲养任务完成！'));
  return true;
 }
 if(atFeeder)return null;
 // When the lizard has fled toward the station, interact with the closer target.
 if(calicoEmitterEquipped(actor)&&!lizard.sleepPose&&near(lizard,68)&&
    Math.hypot(actor.x-lizard.x,actor.y-lizard.y)<Math.hypot(actor.x-hauler.x,actor.y-hauler.y))return null;
 if(hauler.calicoHaulStep!=null){
  worldNotice(calicoHaulGuidance(hauler,gate));
  return false;
 }
 if(lizard.sleepPose!=='calicoSedated'||!Number.isFinite(lizard.calicoWakeAt)||lizard.calicoWakeAt<=Date.now())
  return report('Adormeça o lagarto com o emissor antes de chamar o Mimo.','请先用发射器让蜥蜴入睡，再呼叫米莫。');
 beginEdit();
 const leavesPen=insideCalicoRockPen(hauler);
 hauler.calicoHaulStep=leavesPen?-2:-1;
 calicoHaulDetours.delete(hauler);
 finishEdit();saveBank(true);
 worldNotice(leavesPen&&!gate.open?
  calicoHaulGuidance(hauler,gate):
  sessionLabel('Mimo foi buscar o lagarto. Deixe o caminho livre.','米莫去接蜥蜴了。请让出通道。'));
 return true;
}

function calicoHaulSegmentClear(hauler,from,to){
 const distance=Math.hypot(to.x-from.x,to.y-from.y);
 if(distance>360)return false;
 const steps=Math.ceil(distance/8);
 for(let i=1;i<=steps;i++){
  const fraction=i/steps;
  if(!canWalkStep(hauler,from.x+(to.x-from.x)*fraction,from.y+(to.y-from.y)*fraction))return false;
 }
 return true;
}

function findCalicoHaulDetour(hauler,target){
 const dx=target.x-hauler.x,dy=target.y-hauler.y,distance=Math.hypot(dx,dy);
 if(distance<1)return null;
 // Try a single bend on either side of the blocked line before wider detours.
 for(const offset of [38,-38,64,-64,96,-96]){
  for(const progress of [0,.5,1]){
   const bend={x:hauler.x+dx*progress-dy/distance*offset,y:hauler.y+dy*progress+dx/distance*offset};
   if(calicoHaulSegmentClear(hauler,hauler,bend)&&calicoHaulSegmentClear(hauler,bend,target))return bend;
  }
 }
 return null;
}

function moveCalicoHauler(hauler,target,now,elapsed,allowDetour=true){
 const step=hauler.calicoHaulStep;
 let route=calicoHaulDetours.get(hauler);
 if(route?.step!==step||route?.x!==target.x||route?.y!==target.y){
  route={step,x:target.x,y:target.y,retryAt:0};
  calicoHaulDetours.set(hauler,route);
 }
 if(route.bend&&Math.hypot(route.bend.x-hauler.x,route.bend.y-hauler.y)<2)route.bend=null;
 const next=route.bend||target,dx=next.x-hauler.x,dy=next.y-hauler.y;
 const distance=Math.hypot(dx,dy);
 const moved=moveCreatureToward(hauler,dx,dy,distance,elapsed);
 // Axis fallback can move slightly along an obstacle without getting around it.
 if(moved&&distance-Math.hypot(next.x-hauler.x,next.y-hauler.y)>.02){
  route.blocked=false;
  return true;
 }
 if(now>=route.retryAt){
  route.retryAt=now+1200;
  route.bend=allowDetour?findCalicoHaulDetour(hauler,target):null;
  route.blocked=!route.bend;
 }
 return moved;
}

function updateCalicoRescue(now,elapsed){
 if(playerHostView||guestPage&&(!cloudPractice||cloudPracticeSwitching))return;
 const onScreen=state.activeSceneId===CALICO_SANCTUARY;
 if(!onScreen&&(guestPage||!cloudCampaign.id))return;
 const floor=state.scenes[CALICO_SANCTUARY]?.floors[0];
 if(!floor)return;
 const lizard=calicoResident(CALICO_LIZARD);
 const hauler=calicoResident(CALICO_HAULER);
 const report=(pt,zh)=>{if(onScreen)worldNotice(sessionLabel(pt,zh));};
 if(lizard?.sleepPose==='calicoSedated'&&!lizard.calicoCargo&&Number.isFinite(lizard.calicoWakeAt)&&now>=lizard.calicoWakeAt){
  delete lizard.sleepPose;
  delete lizard.calicoWakeAt;
  saveBank(true);
  if(!lizard.calicoRecovered&&lizard.hp>0&&hauler?.calicoHaulStep==null)
   report('O lagarto acordou. Use o emissor para adormecê-lo de novo.','蜥蜴醒了。请再次用发射器让它入睡。');
 }
 if(hauler?.calicoHaulStep==null){
  if(lizard?.calicoCargo){delete lizard.calicoCargo;saveBank(true);}
  if(lizard?.calicoRecovered&&!lizard.calicoFed&&lizard.hp>0&&!insideCalicoRockPen(lizard)){
   delete lizard.calicoRecovered;
   saveBank(true);
   report('O lagarto escapou antes de comer. Use o emissor e chame o Mimo para resgatá-lo de novo.','蜥蜴在进食前逃脱了。请用发射器让它入睡，再呼叫米莫救援。');
  }
  return;
 }
 const step=hauler.calicoHaulStep,gate=calicoRockGate(floor);
 const rescueUnavailable=!gate||hauler.hp<=0||!lizard||lizard.hp<=0;
 if(rescueUnavailable||lizard.sleepPose!=='calicoSedated'){
  delete hauler.calicoHaulStep;
  calicoHaulDetours.delete(hauler);
  if(lizard)delete lizard.calicoCargo;
  saveBank(true);
  if(rescueUnavailable)report('Mimo interrompeu o transporte. Confira o lagarto e o portão.','米莫停止了运输。请检查蜥蜴和围场门。');
  else report('O lagarto acordou antes da coleta. Use o emissor e chame o Mimo novamente.','蜥蜴在被接走前醒了。请再用发射器，然后呼叫米莫。');
  return;
 }
 // On a repeat rescue Mimo leaves through the gate before going after the lizard.
 if(step===-2){
  if(!gate.open&&hauler.y<gate.y){calicoHaulDetours.delete(hauler);return;}
  const target=sanctuaryHaulRoute[2];
  if(Math.hypot(target.x-hauler.x,target.y-hauler.y)>1)moveCalicoHauler(hauler,target,now,elapsed,false);
  else{hauler.calicoHaulStep=-1;calicoHaulDetours.delete(hauler);}
  return;
 }
 const target=step===-1?lizard:sanctuaryHaulRoute[step];
 const dx=target.x-hauler.x,dy=target.y-hauler.y,distance=Math.hypot(dx,dy);
 if(step===-1){
  if(distance>22||crossesWall(floor,hauler.x,hauler.y,lizard.x,lizard.y)){
   moveCalicoHauler(hauler,lizard,now,elapsed);
   return;
  }
  hauler.calicoHaulStep=0;
  calicoHaulDetours.delete(hauler);
  lizard.calicoCargo=true;
  Object.assign(lizard,{x:hauler.x,y:hauler.y});
  saveBank(true);
  report('Mimo recolheu o lagarto no berço de transporte.','米莫已把蜥蜴安放在运输架上。');
  return;
 }
 const crossing=step===sanctuaryHaulRoute.length-1;
 if(crossing&&!gate.open&&hauler.y>=gate.y){calicoHaulDetours.delete(hauler);return;}
 if(distance>1){
  // Keep the crossing aligned with the gate. Detour around obstacles on the open path.
  const moved=moveCalicoHauler(hauler,target,now,elapsed,!crossing);
  if(moved)Object.assign(lizard,{x:hauler.x,y:hauler.y});
  return;
 }
 if(!crossing){
  hauler.calicoHaulStep++;
  calicoHaulDetours.delete(hauler);
  if(hauler.calicoHaulStep===sanctuaryHaulRoute.length-1){
   saveBank(true);
   if(!gate.open)report('Mimo espera pelo portão rochoso. Abra o portão e deixe a passagem livre.','米莫在岩地围场门外等待。请开门并让出通道。');
  }
  return;
 }
 const {x,y}=sanctuaryFeeder;
 if(crossesWall(floor,hauler.x,hauler.y,x,y)||!canWalkStep(lizard,x,y)){
  const route=calicoHaulDetours.get(hauler);
  if(route)route.blocked=true;
  else calicoHaulDetours.set(hauler,{step,x:target.x,y:target.y,retryAt:0,blocked:true});
  return;
 }
 Object.assign(lizard,{x,y,calicoRecovered:true,calicoWakeAt:now+6500});
 delete lizard.calicoCargo;
 delete hauler.calicoHaulStep;
 calicoHaulDetours.delete(hauler);
 clearCreatureAggression(lizard);
 saveBank(true);
 report('Lagarto devolvido. Feche o portão e interaja com o comedouro quando ele acordar.','蜥蜴已回到围场。关门后，等它醒来，再与食槽互动。');
}

function drawSanctuaryPulse(g){
 g.save();
 g.lineJoin='round';
 // Recessed amber capsule between the two padded arms of the emitter.
 avatarShape(g,'#366965',[[-9,-9],[-5,-10],[-4,-6],[4,-6],[5,-10],[9,-9],[8,-1],[5,2],[-5,2],[-8,-1]]);
 g.fillStyle='#f0bd69';g.beginPath();g.roundRect(-3.5,-8,7,5,2);g.fill();
 g.fillStyle='#fff0c0';g.fillRect(-2,-7,4,1);
 avatarShape(g,'#bdd6cb',[[-7,-1],[-4,-3],[4,-3],[7,-1],[5,3],[3,4],[3,9],[-3,9],[-4,4],[-6,3]]);
 g.fillStyle='#415759';g.fillRect(-2.5,3,5,5);
 g.fillStyle='#6b8581';g.fillRect(-1.5,4,3,1);g.fillRect(-1.5,6,3,1);
 g.fillStyle='#254349';g.fillRect(-3,-1.5,6,3);
 g.fillStyle='#98eee1';g.fillRect(-1.8,-.7,3.6,1.3);
 g.restore();
}

function drawSanctuaryCard(g){
 g.save();g.rotate(-.16);
 g.fillStyle='#15373b';g.beginPath();g.roundRect(-13,-8,26,17,3);g.fill();
 g.fillStyle='#f0bd69';g.beginPath();g.roundRect(-12,-7,24,14,2);g.fill();
 g.fillStyle='#396a66';g.fillRect(-10,-5,7,10);
 g.fillStyle='#f8eed3';g.fillRect(0,-4,9,2);g.fillRect(0,0,7,1.5);
 g.fillStyle='#715d42';g.fillRect(7,3,2,2);
 g.restore();
}

const sanctuarySignWidths=new Map();

function drawCalicoSanctuary(scene){
 if(state.currentFloor!==0||!scene.sanctuaryPassage&&!scene.investigationPassage&&state.activeSceneId!==CALICO_SANCTUARY)return;
 const passage=scene.sanctuaryPassage,onSite=state.activeSceneId===CALICO_SANCTUARY;
 const actor=activeActor();
 const {x:cameraX,y:cameraY,zoom}=state.camera;
 const view={left:-cameraX/zoom,top:-cameraY/zoom,right:(canvas.width-cameraX)/zoom,bottom:(canvas.height-cameraY)/zoom};
 ctx.save();ctx.translate(cameraX,cameraY);ctx.scale(zoom,zoom);
 const sign=(point,label,gate=false)=>{
  const {x,y}=point;
  if(y+34<view.top||y-42>view.bottom)return;
  ctx.font='600 12px system-ui';
  let textWidth=sanctuarySignWidths.get(label);
  if(textWidth===undefined){
   textWidth=ctx.measureText(label).width+14;
   if(sanctuarySignWidths.size>=32)sanctuarySignWidths.clear();
   sanctuarySignWidths.set(label,textWidth);
  }
  const halfWidth=Math.max(gate?29:18,textWidth/2+2);
  if(x+halfWidth<view.left||x-halfWidth>view.right)return;
  ctx.fillStyle='#13282750';ctx.beginPath();ctx.ellipse(x,y+5,gate?26:15,7,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#314b48';ctx.lineWidth=gate?6:3;ctx.lineCap='round';
  ctx.beginPath();
  if(gate){ctx.moveTo(x-23,y+4);ctx.lineTo(x-23,y-21);ctx.quadraticCurveTo(x,y-39,x+23,y-21);ctx.lineTo(x+23,y+4);}
  else{ctx.moveTo(x-8,y+5);ctx.lineTo(x-8,y-7);ctx.moveTo(x+8,y+5);ctx.lineTo(x+8,y-7);}
  ctx.stroke();
  const checked=actor?.calicoSurvey?.includes(point.id);
  ctx.fillStyle=checked?'#a5e5bb':'#ecc668';
  ctx.fillRect(x-7,y-(gate?26:11),14,4);
  const close=actor&&Math.hypot(actor.x-x,actor.y-y)<49;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#162a2cde';ctx.beginPath();ctx.roundRect(x-textWidth/2,y+12,textWidth,19,4);ctx.fill();
  ctx.fillStyle=close?'#ffe4a0':'#eef0d7';ctx.fillText(label,x,y+21.5);
 };
 if(passage)sign(passage,onSite?sessionLabel('Voltar à casa','返回双层住宅'):
  sessionLabel('Santuário de Calico','卡利科动物保护区'),true);
 if(scene.investigationPassage){
  const atRuins=state.activeSceneId===RIVER_RUINS;
  sign(scene.investigationPassage,atRuins?sessionLabel('Voltar à casa','返回双层住宅'):sessionLabel('Ruínas do Rio','河畔遗迹'),true);
  if(atRuins)drawRiverRuinsClues(ctx,scene,actor);
 }
 if(onSite){
  for(const point of sanctuaryPoints)sign(point,sessionLabel(point.pt,point.zh));
  const keeper=calicoResident(CALICO_KEEPER);
  if(keeper?.hp>0&&!tokenIsProne(keeper))sign({x:keeper.x,y:keeper.y+18},keeper.name);
  sign(sanctuaryCabinet,sessionLabel('Emissor de repouso','休眠发射器'));
  if(brushPointInView(sanctuaryCabinet,17,view)){
   ctx.save();ctx.translate(sanctuaryCabinet.x,sanctuaryCabinet.y);
   ctx.fillStyle='#3d5659';ctx.strokeStyle='#acc1b4';ctx.lineWidth=2;
   ctx.beginPath();ctx.roundRect(-15,-13,30,26,4);ctx.fill();ctx.stroke();
   ctx.translate(0,2);drawSanctuaryPulse(ctx);ctx.restore();
  }
  sign(sanctuaryFeeder,sessionLabel('Comedouro','食槽'));
  if(brushPointInView(sanctuaryFeeder,19,view)){
   ctx.save();ctx.translate(sanctuaryFeeder.x,sanctuaryFeeder.y);drawSanctuaryFeeder(ctx);ctx.restore();
  }
 }
 ctx.restore();
}

function drawSanctuaryFeeder(g){
 avatarShape(g,'#304b44',[[-17,-7],[17,-7],[14,6],[9,9],[-9,9],[-14,6]]);
 avatarShape(g,'#829384',[[-17,-7],[-13,-11],[13,-11],[17,-7],[12,0],[-12,0]]);
 g.fillStyle='#504634';
 g.beginPath();g.ellipse(0,-5,10,3.8,0,0,Math.PI*2);g.fill();
 g.fillStyle='#cfa965';g.fillRect(-6,-6,3,2);g.fillRect(1,-5,3,2);g.fillRect(5,-7,2,2);
}

function drawSanctuaryCradle(g){
 g.fillStyle='#122726';g.strokeStyle='#7fa89a';g.lineWidth=2;
 g.beginPath();g.roundRect(-39,-12,78,24,7);g.fill();g.stroke();
 g.fillStyle='#475b53';
 g.beginPath();g.roundRect(-32,-9,64,16,5);g.fill();
 g.fillStyle='#efb967';
 for(const x of [-35,29])g.fillRect(x,-9,6,16);
 g.fillStyle='#b3ddd0';g.fillRect(-14,8,28,2);
}

function drawCalicoSleepBadge(g,x,y,cargo){
 g.save();g.translate(x,y);
 g.fillStyle='#172927';g.lineWidth=1.4;g.strokeStyle=cargo?'#efb967':'#a0c9bd';
 g.beginPath();g.arc(0,0,9,0,2*Math.PI);g.fill();g.stroke();
 g.fillStyle=g.strokeStyle;g.fill(basaltMoon);
 g.restore();
}

function drawSanctuaryHauler(g,rear,stride){
 g.save();
 for(const x of [-15,15]){
  g.fillStyle='#223135';g.beginPath();g.roundRect(x-5,-13,10,31,3);g.fill();
  g.fillStyle='#68887e';
  for(let y=-10;y<16;y+=6)g.fillRect(x-3,y+Math.round(stride)%3,6,2);
 }
 const shell=g.createLinearGradient(-14,-18,14,18);
 shell.addColorStop(0,'#e1ddc2');shell.addColorStop(.58,'#bdbda2');shell.addColorStop(1,'#697c73');
 avatarShape(g,shell,[[-13,-15],[-7,-20],[7,-20],[13,-14],[12,14],[7,19],[-7,19],[-12,14]]);
 avatarShape(g,'#416762',[[-10,-2],[10,-2],[9,13],[5,16],[-5,16],[-9,13]]);
 g.fillStyle='#638a7d';g.fillRect(-7,1,14,10);
 g.strokeStyle='#324f4a';g.lineWidth=1;
 for(let x=-5;x<=5;x+=5){g.beginPath();g.moveTo(x,2);g.lineTo(x,10);g.stroke();}
 g.fillStyle=rear?'#e4b45c':'#254a4c';g.fillRect(-8,-14,16,6);
 g.fillStyle=rear?'#f2d394':'#a3ebd7';g.fillRect(-6,-12,12,2);
 g.fillStyle='#edbf66';g.fillRect(-20,5,4,4);g.fillRect(16,5,4,4);
 g.strokeStyle='#b19052';g.lineWidth=2;g.beginPath();
 g.moveTo(-7,17);g.lineTo(-7,23);g.lineTo(-3,23);g.moveTo(7,17);g.lineTo(7,23);g.lineTo(3,23);
 g.stroke();
 g.restore();
}

const basaltMoon=new Path2D('M 2 -5 Q -4 -6 -5 0 Q -5 5 1 5 Q 4 5 5 2 Q -2 4 -1 -2 Q 0 -4 2 -5 Z');
const basaltAwake=new Path2D(
 'M -43 10 C -33 17 -30 4 -22 -3 L -15 -10 L -10 -10 L -6 -13 L 4 -12 L 8 -14 L 17 -10 '+
 'Q 20 -10 23 -15 L 29 -15 L 34 -12 L 36 -7 L 40 -6 L 39 -1 L 34 2 L 26 1 '+
 'Q 22 2 17 7 C 8 13 -9 12 -23 10 Q -36 18 -43 10 Z');
const basaltAsleep=new Path2D(
 'M 19 9 C 21 15 13 20 -2 19 C -25 19 -35 14 -35 4 Q -34 -4 -24 -2 C -23 -12 -10 -16 3 -13 '+
 'Q 12 -15 20 -8 Q 25 -10 28 -4 L 34 -2 L 36 4 L 31 8 L 19 9 Z');
const basaltAwakeScales=new Path2D(
 'M -26 3 L -17 -7 L -9 -6 L -11 0 L -17 3 Z M -10 -6 L -5 -11 L 4 -9 L 1 -3 L -7 0 Z '+
 'M 3 -3 L 7 -10 L 15 -8 L 17 -4 L 12 0 Z M -16 4 L -9 1 L -2 3 L -5 7 L -12 7 Z '+
 'M 0 3 L 7 0 L 13 2 L 10 6 L 2 8 Z M 18 -6 L 25 -12 L 30 -11 L 28 -6 L 21 -3 Z');
const basaltAsleepScales=new Path2D(
 'M -25 1 L -20 -6 L -13 -10 L -9 -6 L -13 -2 L -20 3 Z M -12 -2 L -6 -10 L 1 -11 L 4 -7 L 0 -1 Z '+
 'M 5 -7 L 11 -10 L 18 -6 L 17 -1 L 9 2 Z M -20 4 L -13 1 L -6 3 L -7 7 L -15 8 Z '+
 'M -3 3 L 5 1 L 11 4 L 8 8 L 0 9 Z M 19 1 L 22 -6 L 27 -6 L 29 -2 L 25 1 Z');
const basaltAwakeRidges=new Path2D('M -31 9 L -22 3 M -20 -3 L -14 -7 M -8 -6 L -3 -9 L 1 -8 M 7 -7 L 12 -8 M 22 -8 L 26 -11 M 22 1 L 15 6 L 9 8');
const basaltAsleepRidges=new Path2D('M -28 6 Q -25 15 -4 15 Q 6 15 13 12 M -19 -5 L -14 -8 M -7 -7 L -2 -9 M 8 -6 L 12 -8 M 20 -2 L 24 -5');

function drawBasaltLizardLeg(g,x,y,stride,near){
 g.strokeStyle=near?'#4a544b':'#35413c';
 g.lineWidth=near?5.8:4.7;
 g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-3,y+6,x+stride,y+8);g.stroke();
 g.strokeStyle=near?'#d4c398':'#9d916e';g.lineWidth=1.1;
 g.beginPath();
 g.moveTo(x+stride,y+8);g.lineTo(x+stride+4,y+9);
 g.moveTo(x+stride-1,y+9);g.lineTo(x+stride+2,y+11);g.stroke();
}

function drawBasaltLizard(g,ent,stride,mirrored){
 g.save();
 const scale=creatureRenderScale(ent);
 g.scale(mirrored?-scale:scale,scale);
 const asleep=ent.sleepPose==='calicoSedated';
 const body=asleep?basaltAsleep:basaltAwake;
 g.lineCap='round';g.lineJoin='round';
 if(!asleep){
  drawBasaltLizardLeg(g,-20,4,stride,false);
  drawBasaltLizardLeg(g,17,3,-stride,false);
 }
 const stone=g.createLinearGradient(0,-15,0,20);
 stone.addColorStop(0,'#88938a');stone.addColorStop(.45,'#4e6059');stone.addColorStop(1,'#252e2f');
 g.strokeStyle='#202a27';g.lineWidth=2;g.fillStyle=stone;g.fill(body);g.stroke(body);
 g.fillStyle='#344540';g.fill(asleep?basaltAsleepScales:basaltAwakeScales);
 g.strokeStyle='#b7ad88';g.lineWidth=1.05;g.stroke(asleep?basaltAsleepRidges:basaltAwakeRidges);
 if(!asleep){
  drawBasaltLizardLeg(g,-12,7,-stride,true);
  drawBasaltLizardLeg(g,10,6,stride,true);
 }
 g.strokeStyle='#27332d';g.lineWidth=1.25;g.beginPath();
 if(asleep){
  g.moveTo(26,0);g.quadraticCurveTo(28,2,31,0);g.moveTo(30,5);g.lineTo(34,5);
 }else{
  g.moveTo(29,-2);g.lineTo(38,-3);
 }
 g.stroke();
 if(!asleep){
  g.fillStyle='#ffd38a';g.beginPath();g.ellipse(32,-8,2.9,1.8,-.25,0,2*Math.PI);g.fill();
  g.fillStyle='#242d27';g.fillRect(32,-9.6,1,3.1);
 }
 g.restore();
}
