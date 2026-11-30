let gmControlledId=null,gmPreviewId=null;
function getGmControlledEntity(){return gmControlledId?state.entities.find(e=>e.id===gmControlledId&&e.sceneId===state.activeSceneId&&e.floor===state.currentFloor):null;}
function activeActor(){return state.mode==='gm'?getGmControlledEntity():state.mode==='player'?getSelectedEntity():null;}
function gmRemoveEntityFromScene(){
 if(state.mode!=='gm')return false;
 const ent=state.entities.find(e=>e.id===(gmPreviewId||gmControlledId||state.selectedEntityId)
  &&e.sceneId===state.activeSceneId&&e.floor===state.currentFloor);
 if(!ent)return false;
 beginEdit();
 // 保留角色及其人物卡，只从当前场景移走，方便主持人下次重新放置。
 ent.sceneId=null;ent.floor=-999;
 gmControlledId=null;gmPreviewId=null;
 if(state.selectedEntityId===ent.id)state.selectedEntityId=null;
 finishEdit();
 if(typeof renderGmPullList==='function')renderGmPullList();
 refreshGmFocus();updateUI();
 logEvent('📤 '+ent.name+' 已从场景移除（人物卡保留）。Ctrl+Z 可撤销。');
 return true;
}
function gmActors(){return state.entities.filter(e=>e.sceneId===state.activeSceneId&&e.floor===state.currentFloor);}
function gmCycle(){
 const actors=gmActors();if(!actors.length){logEvent('Sem personagens neste andar.');return;}
 const at=actors.findIndex(e=>e.id===gmPreviewId);
 gmPreviewId=actors[(at+1)%actors.length].id;
 refreshGmFocus();
}
function gmConfirm(){
 if(!gmPreviewId)return;gmControlledId=gmPreviewId;
 cameraFollowsActor=true;
 state.selectedEntityId=gmControlledId;refreshGmFocus();updateUI();
 logEvent('👑 Controlando '+(getGmControlledEntity()?.name||'personagem'));
}
function gmRelease(){
 gmControlledId=null;gmPreviewId=null;
 cameraFollowsActor=false;
 refreshGmFocus();updateUI();logEvent('👑 Mestre: câmera livre.');
}
function refreshGmFocus(){
 refreshCreatureCombatControls();
 const controlled=getGmControlledEntity(),preview=state.entities.find(e=>e.id===gmPreviewId);
 const hint=document.getElementById('gmControlHint');
 if(hint)hint.textContent=controlled?'Controlando '+controlled.name+' · Esc libera':preview?'Enter para controlar '+preview.name+' · Tab muda':'Tab escolhe · Enter controla · Esc libera';
 const sheet=document.getElementById('characterSheetPanel');if(sheet)sheet.classList.toggle('hidden',state.mode==='architect'||(state.mode==='gm'&&!controlled));
 const empty=document.getElementById('gmNoCharacter');if(empty)empty.classList.toggle('hidden',state.mode!=='gm');
 const tools=document.getElementById('rightPlayerControls');if(tools)tools.classList.toggle('hidden',state.mode!=='gm'||!controlled);
 const stats=document.getElementById('gmSessionStats');if(stats){const actors=gmActors(),pcs=actors.filter(e=>e.type==='pc');stats.textContent='Personagens: '+pcs.length+' · NPCs/criaturas: '+(actors.length-pcs.length)+' · Total no banco: '+state.entities.length+' · Cenário: '+getScene().name;}
}
function setMode(mode) {
  if(guestPage)mode='player';
  else if(personalWorkshop)mode='architect';
  const priorMode=state.mode;
  if(mode!==priorMode){gmCreatureAttack=null;gmCreatureOrder=null;}
  if(priorMode==='gm'&&mode!=='gm'&&gmRestoreArmed)toggleGmRestore();
  if(mode!==priorMode&&typeof clearTransientStairClimbs==='function')clearTransientStairClimbs(state.entities);
  if(state.scenes && state.activeSceneId){
    migrateModeScenes();
    if(priorMode==='architect'||priorMode==='gm')state.modeScenes[priorMode]=state.activeSceneId;
  }
  state.mode=mode;
  document.getElementById('masterPlayerMarketTab').hidden=guestPage||mode==='architect';
  setMapPanTool(false);
  document.getElementById('mapPanButton').classList.toggle('hidden',mode==='player');
  document.getElementById('recenterButton').classList.toggle('hidden',mode!=='player');
  if(worldAction)chooseWorldAction(worldAction);
  if(mode==='architect'||mode==='gm'){
    state.activeSceneId=state.modeScenes[mode]||state.activeSceneId;
    state.currentFloor=0;updateFloorLabel();
  }else if(mode==='player'){
    const pc=state.entities.find(e=>e.id===state.selectedEntityId&&e.type==='pc')||state.entities.find(e=>e.type==='pc');
    if(pc&&state.scenes[pc.sceneId]){state.selectedEntityId=pc.id;state.activeSceneId=pc.sceneId;state.currentFloor=pc.floor;updateFloorLabel();}
  }
  gmControlledId=null;gmPreviewId=null;
  if(mode==='player' && getSelectedEntity()?.type!=='pc') {
    const pc=state.entities.find(e=>e.type==='pc');
    if(pc&&state.scenes[pc.sceneId]){state.selectedEntityId=pc.id;state.activeSceneId=pc.sceneId;state.currentFloor=pc.floor;updateFloorLabel();}
  }
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  document.getElementById('architectTools').classList.toggle('hidden', mode !== 'architect');
  document.getElementById('gmTools').classList.toggle('hidden', mode !== 'gm');
  document.getElementById('playerTools').classList.toggle('hidden', mode !== 'player');
  document.getElementById('gmEntityControls').classList.toggle('hidden', mode !== 'gm');
  document.getElementById('characterSheetPanel').classList.toggle('hidden', mode === 'architect' || mode === 'gm');
  document.getElementById('architectLibraryPanel').classList.toggle('hidden', mode !== 'architect');
  if(mode==='architect')renderArchitectLibrary();

  document.getElementById('sceneBankCard').classList.toggle('hidden', mode === 'player');
  document.getElementById('architectSceneControls').classList.toggle('hidden', mode !== 'architect');
  document.getElementById('deleteMapButton').classList.toggle('hidden',mode!=='architect');
  document.getElementById('gmSceneControls').classList.toggle('hidden', mode !== 'gm');

  const hud = document.getElementById('hudStatus');
  if (mode === 'architect') hud.textContent = 'Modo Arquiteto • Paredes retas alinhadas • Porta/Janela abre vão na parede • R: Rotacionar';
  if (mode === 'gm') hud.textContent = 'Modo Mestre • Escolha personagens prontos ou marque existentes e clique em Colocar • Arraste no mapa';
  if (mode === 'player') hud.textContent = 'Modo Jogador • WASD/Setas: Mover • E ou Clique próximo: Portas, baús e escadas';

  refreshSceneSelect();
  refreshGmSpawnList();
  updateUI();
  refreshGmFocus();
  updateDaylightControls();
  recenterView(false);
  refreshRollSharing();
  showRollResults();
}

function onPaintedGround(floor, x, y) {
  if(caveEntranceGround(floor,x,y))return true;
  const hit = (a) => x >= a.x && x <= a.x+a.w && y >= a.y && y <= a.y+a.h;
  const surface=topMapSurfaceAt(floor,x,y);
  if(surface?.points||isBridgeMaterial(surface?.mat))return !terrainIsBlocked(surface.mat);
  const cave=(floor.caves||[]).findLast(c=>insideCave(c,x,y));
  if(cave)return !terrainIsBlocked(cave.ground);
  const building=(floor.buildings||[]).findLast(b=>b.hasFloor&&buildingDistance(x,y,b)<=0);
  if(building)return !terrainIsBlocked(building.floorMaterial);
  const painted = floor.areas.findLast(a=>!isStackedArea(a)&&hit(a))||surface;
  if(painted?.roof){
    const pitch=roofPitchFor(painted.mat,painted.roofPitch);
    if(pitch==='flat')return true;
    // 斜屋顶不充当水平楼板，仅允许显式铺设的阁楼活动区域。
    const attic=(floor.areas||[]).some(a=>a.attic&&hit(a)&&(a.atticRoofId===painted.roofId||!painted.roofId));
    return attic&&atticHeadroomAt(painted,x,y)>=1.8;
  }
  if (painted) return !terrainIsBlocked(painted.mat);
  const b = floor.terrainBounds || floor.bounds;
  if(floor.stairs?.some(s=>Math.abs(s.x-x)<18&&Math.abs(s.y-y)<25))return true;
  return Boolean(floor.baseTerrain && b && hit(b) && !terrainIsBlocked(floor.baseTerrain));
}
function onPlacedBridge(floor, x, y) {
  return floor.props.some(p => {
    if (p.type !== 'log') return false;
    const horizontal = (p.rot || 0) % 2 === 0;
    return horizontal ? Math.abs(y-p.y) <= 13 && Math.abs(x-p.x) <= 70
      : Math.abs(x-p.x) <= 13 && Math.abs(y-p.y) <= 70;
  });
}
function walkableFloor(floor, x, y) {
  return onPaintedGround(floor, x, y) || onPlacedBridge(floor, x, y);
}
function openedDoorLeaf(d){
  const mechanism=d.mechanism||(d.style==='futurist'?'sliding':'hinged');
  if(mechanism==='sliding'||!d.open)return null;
  const side=d.hingeSide==='right'?1:-1;
  const half=(d.width||68)/2;
  const swing=d.swing==='out'?1:-1;
  if(d.orient==='v'){
    const hy=d.y+side*half;
    return {x1:d.x,y1:hy,x2:d.x-2*half*swing,y2:hy};
  }
  const hx=d.x+side*half;
  return {x1:hx,y1:d.y,x2:hx,y2:d.y+2*half*swing};
}
const CLOSED_DOOR_RADIUS=24;
function doorOccupants(entity){
 return state.entities.filter(other=>other.sceneId===entity.sceneId&&other.floor===entity.floor);
}
function clearDoorForClosing(door,entity,floor){
 const occupants=doorOccupants(entity).filter(other=>
  Math.hypot(other.x-door.x,other.y-door.y)<CLOSED_DOOR_RADIUS||
  openDoorPassageAt(door,other.x,other.y));
 if(!occupants.length)return true;
 const vertical=door.orient==='v';
 const point=(across,along)=>vertical?{x:door.x+across,y:door.y+along}:{x:door.x+along,y:door.y+across};
 const indoors=({x,y})=>floor.areas.some(area=>isStructuralSlab(area)&&pointInArchitectArea(area,x,y))||
  (floor.buildings||[]).some(room=>room.hasFloor&&buildingDistance(x,y,room)<0);
 const positiveInside=indoors(point(40,0)),negativeInside=indoors(point(-40,0));
 const moved=[];
 const occupied=(actor,x,y)=>doorOccupants(entity).some(other=>other!==actor&&Math.hypot(x-other.x,y-other.y)<25);
 for(const actor of occupants){
  const across=vertical?actor.x-door.x:actor.y-door.y;
  const along=vertical?actor.y-door.y:actor.x-door.x;
  const preference=actor===entity&&positiveInside!==negativeInside?(positiveInside?-1:1):Math.sign(across)||1;
  let landing=null;
  for(const side of [preference,-preference]){
   for(const distance of [30,38,46,54]){
    const {x,y}=point(side*distance,along);
    if(waterDepthAt(floor,x,y)==='deep'||occupied(actor,x,y)||crossesWall(floor,actor.x,actor.y,x,y))continue;
    door.open=false;
    let safe;
    try{safe=canMoveTo(actor.floor,x,y);}finally{door.open=true;}
    if(safe){landing={x,y};break;}
   }
   if(landing)break;
  }
  if(!landing){
   for(const [other,x,y] of moved)Object.assign(other,{x,y});
   return false;
  }
  moved.push([actor,actor.x,actor.y]);
  Object.assign(actor,landing);
 }
 return true;
}
// Let old saves escape a closed door only by moving away on the same side.
function escapingClosedDoor(door,x,y,walker){
 if(door.open||!walker||Math.hypot(walker.x-door.x,walker.y-door.y)>=CLOSED_DOOR_RADIUS)return false;
 const vertical=door.orient==='v';
 const offset=vertical?walker.x-door.x:walker.y-door.y;
 const next=vertical?x-door.x:y-door.y;
 return Math.abs(next)>Math.abs(offset)&&next*offset>=0;
}
function closedDoorBlocksStep(door,x,y,walker){
 return !door.open&&Math.hypot(x-door.x,y-door.y)<CLOSED_DOOR_RADIUS&&!escapingClosedDoor(door,x,y,walker);
}
function creaturePassageRadius(actor){
 if(!actor?.creature)return 0;
 const scale=creatureRenderScale(actor);
 // Broad creatures need room for their torso, independent of sprite height or tail length.
 return scale>=1.5?20*scale:0;
}
function narrowDoorBlocksCreature(door,x,y,actor){
 const radius=creaturePassageRadius(actor);
 const half=(door.width||68)/2;
 if(radius<half)return false;
 const along=door.orient==='v'?y-door.y:x-door.x;
 const across=door.orient==='v'?x-door.x:y-door.y;
 return Math.abs(along)<half+radius&&Math.abs(across)<radius;
}
function wallBlocksCharacter(wall,x,y,clearance=10){
 return distToSegment(x,y,wall.x1,wall.y1,wall.x2,wall.y2)<clearance+(wall.width||16)/2;
}
function openDoorPassageAt(door,x,y,clearance=0,depth=26,walker=null){
 if(!door.open&&!escapingClosedDoor(door,x,y,walker))return false;
 const along=door.orient==='v'?y-door.y:x-door.x;
 const across=door.orient==='v'?x-door.x:y-door.y;
 const bodyRadius=creaturePassageRadius(walker);
 const half=(door.width||68)/2;
 if(bodyRadius>=half)return false;
 return Math.abs(along)<Math.max(2,half-Math.max(clearance,bodyRadius))&&
   Math.abs(across)<=Math.max(depth,bodyRadius+12);
}
function wallBlocksAtOpening(floor,wall,x,y,clearance,walker=null){
 if(!wallBlocksCharacter(wall,x,y,Math.max(10,creaturePassageRadius(walker))))return false;
 if(wall.extendedUp)return true;
 const vertical=Math.abs(wall.x2-wall.x1)<Math.abs(wall.y2-wall.y1);
 return !(floor.doors||[]).some(door=>(door.orient==='v')===vertical&&
   Math.abs(vertical?door.x-wall.x1:door.y-wall.y1)<=(wall.width||16)/2+5&&
   openDoorPassageAt(door,x,y,clearance,26,walker));
}
function crossesWall(floor,x1,y1,x2,y2,extensionsOnly=false){
 const walls=extensionsOnly?floor.walls.filter(wall=>wall.extendedUp):floor.walls;
 const steps=Math.max(1,Math.ceil(Math.hypot(x2-x1,y2-y1)/4));
 for(let step=1;step<=steps;step++){
   const t=step/steps,x=x1+(x2-x1)*t,y=y1+(y2-y1)*t;
   if(caveWallBlocks(floor,x,y)||buildingWallBlocks(floor,x,y)||walls.some(wall=>wallBlocksAtOpening(floor,wall,x,y,0)))return true;
 }
 return false;
}
const swimPermission=new WeakMap();
const swimHintAt=new WeakMap();
const SWIM_TARGET_RANGE=66;

function validSwimTarget(ent,floor,x,y){
 return Math.hypot(x-ent.x,y-ent.y)<=SWIM_TARGET_RANGE&&waterDepthAt(floor,x,y)==='deep'&&
   !crossesWall(floor,ent.x,ent.y,x,y);
}

function trySwimmingTest(ent,point=null){
 const floor=getScene().floors[ent.floor];
 if(!floor||ent.sceneId!==state.activeSceneId)return false;
 if(point&&!validSwimTarget(ent,floor,point.x,point.y))return false;
 const points=point?[point]:[{x:ent.x,y:ent.y}];
 if(!point)for(const distance of [12,28,44,64])for(let i=0;i<24;i++){
   const a=i*Math.PI/12;points.push({x:ent.x+Math.cos(a)*distance,y:ent.y+Math.sin(a)*distance});
 }
 const target=points.find(p=>validSwimTarget(ent,floor,p.x,p.y));
 if(!target)return false;
 const skill=ent.skillsD100?.find(isSwimmingSkill);
 const passed=rollD100Skill(ent,skill);
 swimPermission.delete(ent);
 if(passed===true)swimPermission.set(ent,{floor,x:target.x,y:target.y,until:performance.now()+10000});
 if(passed!==null)skillMapNotice(passed?'Travessia a nado bem-sucedida.':'Falha na travessia a nado.');
 return true;
}

function tokenIsProne(token){
 return token.hp<=0||Boolean(token.sleepPose)||actorIncapacitated(token);
}

function proneTokenAt(ent,x,y){
 return state.entities.some(other=>{
   if(other===ent||other.sceneId!==ent.sceneId||other.floor!==ent.floor||!tokenIsProne(other))return false;
   const scale=other.creature?creatureRenderScale(other):1;
   return ((x-other.x)/(24*scale))**2+((y-other.y)/(15*scale))**2<1;
 });
}

// Narrow horizontal footprint leaves room to skirt a token near a doorway.
function tokenBlocksStep(ent,x,y){
 const scale=ent.creature?creatureRenderScale(ent):1;
 for(const other of state.entities){
   if(other===ent||(ent.id&&other.dragonMountId===ent.id)||other.sceneId!==ent.sceneId||other.floor!==ent.floor||tokenIsProne(other)||creatureIsFlying(other))continue;
   const otherScale=other.creature?creatureRenderScale(other):1;
   const size=(scale+otherScale)/2;
   const side=15*size,depth=24*size;
   const next=((x-other.x)/side)**2+((y-other.y)/depth)**2;
   if(next>=1)continue;
   const current=((ent.x-other.x)/side)**2+((ent.y-other.y)/depth)**2;
   // Older maps may start with overlapping tokens. Let them separate.
   if(next<=current+1e-8)return true;
 }
 return false;
}
function flightRoofAt(scene,floor,x,y){
 return (floor.areas||[]).some(area=>(area.roof||isRoofMaterial(area.mat))&&
   pointInArchitectArea(effectiveRoofBounds(scene,floor,area),x,y,4));
}

function canFlyAt(ent,scene,index,x,y){
 const floor=scene.floors[index];
 if(!floor)return false;
 const level=floorLevel(scene,index);
 const inMap=scene.floors.some((layer,i)=>floorLevel(scene,i)<=level&&
   [layer.terrainBounds,layer.bounds,...layer.areas,...(layer.buildings||[])].some(area=>area&&pointInArchitectArea(area,x,y)));
 if(!inMap||flightRoofAt(scene,floor,x,y)||onStructureTop(scene,index,x,y)||chimneyBlocksMovement(scene,index,x,y,7))return false;
 if(caveWallBlocks(floor,x,y)||buildingWallBlocks(floor,x,y,ent)||
    floor.walls.some(wall=>wallBlocksAtOpening(floor,wall,x,y,7,ent))||
    floor.doors.some(door=>closedDoorBlocksStep(door,x,y,ent)||narrowDoorBlocksCreature(door,x,y,ent)))return false;
 if(floor.windows.some(win=>win.orient==='v'?
   Math.abs(x-win.x)<16&&Math.abs(y-win.y)<(win.width||40)/2+6:
   Math.abs(y-win.y)<16&&Math.abs(x-win.x)<(win.width||40)/2+6))return false;
 return !scene.floors.some((layer,i)=>{
   const below=level-floorLevel(scene,i);
   return below>=0&&below<=1&&layer.props.some(p=>{
     if(!isSizedTree(p.type)||below&&p.treeSize!=='large')return false;
     const radius=plantTypes.get(p.type)[2]*.79*(p.scale||1)*treeSizeFactor(p);
     return Math.hypot(x-p.x,y-p.y)<radius;
   });
 });
}

function changeCreatureFlightFloor(ent,scene,next){
 const current=scene.floors[ent.floor];
 const target=scene.floors[next];
 if(!current||!target||!canFlyAt(ent,scene,next,ent.x,ent.y))return false;
 const upper=target.level>current.level?target:current;
 if(flightRoofAt(scene,upper,ent.x,ent.y)||onStructureTop(scene,scene.floors.indexOf(upper),ent.x,ent.y)||
    (upper.buildings||[]).some(room=>room.hasFloor&&buildingDistance(ent.x,ent.y,room)<=0)||
    upper.areas.some(a=>isStructuralSlab(a)&&pointInArchitectArea(a,ent.x,ent.y)))return false;
 ent.floor=next;
 return true;
}

function canWalkStep(ent,x,y){
 if(creatureIsRooted(ent))return false;
 const scene=getScene();
 if(creatureIsFlying(ent))return canFlyAt(ent,scene,ent.floor,x,y);
 const floor=scene.floors[ent.floor];
 if(Math.abs(reliefAt(floor,x,y)-reliefAt(floor,ent.x,ent.y))>.25)return false;
 const depth=waterDepthAt(floor,x,y);
 if(tokenBlocksStep(ent,x,y)||!canMoveTo(ent.floor,x,y,false,depth,null,ent))return false;
 if(depth!=='deep'||waterDepthAt(floor,ent.x,ent.y)==='deep')return true;
 const grant=swimPermission.get(ent),now=performance.now();
 if(grant?.floor===floor&&grant.until>now&&Math.hypot(grant.x-x,grant.y-y)<=SWIM_TARGET_RANGE){
   swimPermission.delete(ent);return true;
 }
 if(now>=(swimHintAt.get(ent)||0)){
   swimHintAt.set(ent,now+1800);
   skillMapNotice('Role Natação na perícia ou clique com o botão direito na água profunda próxima.');
 }
 return false;
}
function findUnsupportedFloorCorrection(actor,scene){
 const floor=scene?.floors[actor.floor];
 if(!floor||riddenDragon(actor)||creatureIsRooted(actor)||creatureIsFlying(actor)||actor.stairClimb||actor.sleepPose||actor.seatPose||liftRides.has(actor))return null;
 const {x,y}=actor;
 const level=floorLevel(scene,actor.floor);
 if(level<=0||floor.stairs.some(stair=>Math.hypot(x-stair.x,y-stair.y)<72)||
    hasBuiltFloorAt(floor,x,y)||onStructureTop(scene,actor.floor,x,y)||
    canMoveTo(actor.floor,x,y,false,waterDepthAt(floor,x,y),null,actor,scene))return null;
 const lower=scene.floors.map((_,index)=>index)
  .filter(index=>floorLevel(scene,index)<level)
  .sort((a,b)=>floorLevel(scene,b)-floorLevel(scene,a));
 for(const index of lower){
  const candidate=scene.floors[index];
  if(canMoveTo(index,x,y,false,waterDepthAt(candidate,x,y),null,actor,scene))return index;
 }
 return null;
}
function correctLocalUnsupportedFloor(actor){
 if(guestPage&&!mesaPreviewActor)return false;
 const scene=state.scenes[actor.sceneId];
 const target=findUnsupportedFloorCorrection(actor,scene);
 if(target===null)return false;
 actor.floor=target;
 if(actor===activeActor()){
  state.currentFloor=target;updateFloorLabel();
 }
 saveBank(true);
 return true;
}

const walkingRecoveryAt=new WeakMap();
function recoverBlockedWalkingStart(actor){
 const floor=getScene().floors[actor.floor];
 if(!floor||creaturePassageRadius(actor)||creatureIsRooted(actor)||creatureIsFlying(actor)||actor.hp<=0||actorIncapacitated(actor)||actor.sleepPose||actor.seatPose||actor.stairClimb)return false;
 const now=performance.now();
 if(now<(walkingRecoveryAt.get(actor)||0))return false;
 walkingRecoveryAt.set(actor,now+750);
 const {x,y}=actor;
 const depth=waterDepthAt(floor,x,y);
 const standable=canMoveTo(actor.floor,x,y,false,depth,null,actor);
 const height=reliefAt(floor,x,y);
 const nearby=(dx,dy)=>{
  const nx=x+dx,ny=y+dy;
  return Math.abs(reliefAt(floor,nx,ny)-height)<=.25&&
    (depth==='deep'||waterDepthAt(floor,nx,ny)!=='deep')&&
    canMoveTo(actor.floor,nx,ny,false,waterDepthAt(floor,nx,ny),null,actor)&&!tokenBlocksStep(actor,nx,ny);
 };
 if([[4,0],[-4,0],[0,4],[0,-4],[3,3],[-3,3],[3,-3],[-3,-3]].some(([dx,dy])=>nearby(dx,dy)))return false;
 for(const radius of [8,16,24,32,42,54]){
  for(let i=0;i<16;i++){
   const angle=i*Math.PI/8,dx=Math.cos(angle)*radius,dy=Math.sin(angle)*radius,nx=x+dx,ny=y+dy;
   if(!nearby(dx,dy)||waterDepthAt(floor,nx,ny)==='deep')continue;
   if(crossesWall(floor,standable?x:x+dx/2,standable?y:y+dy/2,nx,ny))continue;
   if(floor.doors.some(door=>!door.open&&distToSegment(door.x,door.y,x,y,nx,ny)<CLOSED_DOOR_RADIUS&&
      Math.hypot(x-door.x,y-door.y)>=CLOSED_DOOR_RADIUS))continue;
   Object.assign(actor,{x:nx,y:ny});
   return true;
  }
 }
 return false;
}
function canMoveTo(floorIdx, nx, ny, jumpLanding = false, waterAccess = null, ignoredProp = null, walker = null, scene = getScene()) {
  const source = scene.floors[floorIdx];
  const floor = source && ignoredProp ? {...source,props:source.props.filter(prop=>prop!==ignoredProp)} : source;
  if (!floor) return false;
  const r = Math.max(12,creaturePassageRadius(walker));
  if(chimneyBlocksMovement(scene,floorIdx,nx,ny,r))return false;
  if(caveWallBlocks(floor,nx,ny)||buildingWallBlocks(floor,nx,ny,walker))return false;

  if(floor.walls.some(wall=>wallBlocksAtOpening(floor,wall,nx,ny,10,walker)))return false;

  if (floor.doors.some(d=>closedDoorBlocksStep(d,nx,ny,walker)||narrowDoorBlocksCreature(d,nx,ny,walker))) return false;
  if (floor.doors.some(d=>{const leaf=openedDoorLeaf(d);return leaf&&distToSegment(nx,ny,leaf.x1,leaf.y1,leaf.x2,leaf.y2)<r+2;}))return false;
  if (floor.windows.some(win => win.orient==='v'?(Math.abs(nx-win.x)<r+9&&Math.abs(ny-win.y)<(win.width||40)/2+r):(Math.abs(ny-win.y)<r+9&&Math.abs(nx-win.x)<(win.width||40)/2+r))) return false;
  if (floor.chests.some(c => Math.hypot(c.x - nx, c.y - ny) < r + 14)) return false;

  if(floor.props.some(p=>REST_SEATS[p.type]&&seatBlocksPoint(p,nx,ny,r)))return false;
  if(floor.props.some(p=>!REST_SEATS[p.type]&&(catalogPropIsSolid(p.type)||mesaFurnitureById.has(p.type)||furnitureFinishById.has(p.type))&&Math.hypot(p.x-nx,p.y-ny)<r+19*(p.scale||1)))return false;
  if(floor.props.some(p=>plantTrunkRadius(p.type)&&Math.hypot(p.x-nx,p.y-ny)<r+plantTrunkRadius(p.type)*(p.scale||1)*treeSizeFactor(p)))return false;
  if(floor.props.some(p=>geologyPropRadius(p.type)&&Math.hypot(p.x-nx,p.y-ny)<r+geologyPropRadius(p.type)*(p.scale||1)))return false;
  if(floor.props.some(p=>!REST_SEATS[p.type]&&fixtureRadius(p.type)&&Math.hypot(p.x-nx,p.y-ny)<r+fixtureRadius(p.type)*(p.scale||1)))return false;
  if(floor.props.some(p=>scenerySolidRadius(p.type)&&Math.hypot(p.x-nx,p.y-ny)<r+scenerySolidRadius(p.type)*(p.scale||1)))return false;
  const solidProps = ['table','chair','bench','desk','lowTable','crate','screen','bookshelf','barrel','cabinet','sofa','sofaBlue','sofaRed','sofaGreen','fountain'];
  if (floor.props.some(p => !REST_SEATS[p.type]&&(solidProps.includes(p.type)||fireplaceDesign(p.type)) && Math.hypot(p.x - nx, p.y - ny) < r + 14*(p.scale||1))) return false;
  if (floor.props.some(p => isKenneyObject(p.type) && KENNEY_OBJECTS[p.type].solid && Math.hypot(p.x-nx,p.y-ny)<r+17*(p.scale||1)))return false;
  if (floor.props.some(p => isKenneyRoguelikeObject(p.type) && KENNEY_ROGUELIKE_OBJECTS[p.type].solid && Math.hypot(p.x-nx,p.y-ny)<r+17*(p.scale||1)))return false;
  // As camas têm colisão retangular proporcional ao seu tamanho.
  if(floor.props.some(p=>isSleepingFurniture(p)&&p.type!=='sleepingBag' && !TENT_TYPES.has(p.type) && Math.abs(nx-p.x)<sleepFurnitureSize(p).w*(p.scale||1)/2+r-4 && Math.abs(ny-p.y)<sleepFurnitureSize(p).h*(p.scale||1)/2+r-4))return false;

  // 平屋顶上的玻璃天窗不是安全行走区域；连接楼梯的出入口仍交给楼梯系统。
  if((floor.roofOpenings||[]).some(o=>o.type==='skylight' &&
    Math.abs(nx-o.x)<o.w/2+r&&Math.abs(ny-o.y)<o.h/2+r &&
    floor.areas.some(a=>a.roof&&roofPitchFor(a.mat,a.roofPitch)==='flat' &&
      nx>=a.x&&nx<=a.x+a.w&&ny>=a.y&&ny<=a.y+a.h)))return false;
  const lift=[...floor.props.filter(p=>p.type==='hoverLift'),...remoteLifts(scene,floorIdx).map(x=>x.prop)]
    .some(p=>Math.hypot(p.x-nx,p.y-ny)<26*(p.scale||1));
  if (!(waterAccess||waterDepthAt(floor,nx,ny)==='shallow'||frozenWaterAt(floor,nx,ny))&&!walkableFloor(floor,nx,ny)&&!reliefAt(floor,nx,ny)&&
      !onStructureTop(scene,floorIdx,nx,ny)&&!lift) return false;

  return true;
}

const TENT_TYPES=new Set(['tent','campTent','roundPavilion']);
const SLEEP_TYPES=new Set(['bed','bedDouble','sleepingBag','capsuleBed',...TENT_TYPES]);
function isSleepingFurniture(item){return Boolean(item&&SLEEP_TYPES.has(item.type));}
function sleepFurnitureSize(item) {
  const sizes={bed:{w:44,h:84},bedDouble:{w:78,h:90},sleepingBag:{w:32,h:76},capsuleBed:{w:66,h:100}};
  const s=sizes[item.type]||sizes.bed;
  return (item.rot||0)%2?{w:s.h,h:s.w}:s;
}
function awakenEntity(ent){
  if(!ent.sleepPose)return;
  const rest=ent.sleepRest;
  if(rest){ent.x=rest.x;ent.y=rest.y;}
  ent.sleepPose=null;ent.sleepRest=null;ent.sleepBed=null;ent.sleepMinutes=0;
  logEvent('☀️ '+ent.name+' levantou.');
}
function startEntitySleep(ent,bed){
  if(bed.type!=='ground'&&state.entities.some(other=>other!==ent&&other.sleepPose&&other.sceneId===ent.sceneId&&
    other.floor===ent.floor&&other.sleepBed?.x===bed.x&&other.sleepBed?.y===bed.y))return;
  ent.sleepRest={x:ent.x,y:ent.y};
  ent.sleepBed={x:bed.x,y:bed.y,type:bed.type,rot:bed.rot||0,portable:Boolean(bed.portable)};
  ent.x=bed.x;ent.y=bed.y;
  ent.sleepPose='sleeping';ent.sleepMinutes=0;
  logEvent('💤 '+ent.name+' está dormindo.');
}
function interactWithBed(ent,bed){
  if(ent.sleepPose||state.entities.some(other=>other!==ent&&other.sleepPose&&other.sceneId===ent.sceneId&&other.floor===ent.floor&&other.sleepBed?.x===bed.x&&other.sleepBed?.y===bed.y))return;
  if(confirm(clockLabel('Dormir agora?'))){startEntitySleep(ent,bed);saveBank();}
}
function collectMapFood(entity,floor){
 const now=worldDay();
 const candidates=floor.props.filter(prop=>{
  const distance=Math.hypot(prop.x-entity.x,prop.y-entity.y);
  return prop.type==='fruitTree'&&distance<=86||
   prop.type==='fishSchool'&&distance<=96&&liquidWaterDepthAt(floor,prop.x,prop.y);
 }).sort((a,b)=>Math.hypot(a.x-entity.x,a.y-entity.y)-Math.hypot(b.x-entity.x,b.y-entity.y));
 const prop=candidates[0];
 if(!prop)return false;
 const fishing=prop.type==='fishSchool';
 if(prop.harvestDay===now){
  say(entity,fishing?sessionLabel('Os peixes voltam amanhã.','明天可以再来钓鱼。'):
   sessionLabel('Ainda não há frutas maduras.','暂时没有成熟的果实。'));
  return true;
 }
 beginEdit();
 if(!storeInBackpack(entity,fishing?'Peixe pescado':'Fruta colhida')){
  finishEdit();
  say(entity,sessionLabel('Sem espaço no inventário.','背包没有空位。'));
  return true;
 }
 prop.harvestDay=now;
 finishEdit();saveBank(true);updateUI();
 say(entity,fishing?sessionLabel('Peixe guardado na mochila.','鱼已放入背包。'):
  sessionLabel('Fruta guardada na mochila.','水果已放入背包。'));
 return true;
}

const dragonHandlingRetry=new WeakMap();

function dragonRider(dragon){
 return state.entities.find(actor=>actor.dragonMountId===dragon.id&&actor.sceneId===dragon.sceneId&&actor.floor===dragon.floor&&actor.hp>0);
}

function riddenDragon(actor){
 if(!actor?.dragonMountId||actor.hp<=0)return null;
 return state.entities.find(dragon=>dragon.id===actor.dragonMountId&&dragon.sceneId===actor.sceneId&&
   dragon.floor===actor.floor&&dragon.hp>0&&!actorIncapacitated(dragon)&&!dragon.sleepPose&&
   trumpetDragonVariant(creatureArtKey(dragon))?.tame)||null;
}

function nearbyRideableDragon(actor){
 if(!actor)return null;
 const floor=state.scenes[actor.sceneId]?.floors[actor.floor];
 if(!floor)return null;
 return state.entities.filter(dragon=>dragon.creature&&dragon.sceneId===actor.sceneId&&dragon.floor===actor.floor&&
   dragon.hp>0&&!actorIncapacitated(dragon)&&!dragon.sleepPose&&!creatureIsFlying(dragon)&&!dragonRider(dragon)&&
   trumpetDragonVariant(creatureArtKey(dragon))?.tame&&Math.hypot(actor.x-dragon.x,actor.y-dragon.y)<=60&&
   !crossesWall(floor,actor.x,actor.y,dragon.x,dragon.y))
   .sort((a,b)=>Math.hypot(actor.x-a.x,actor.y-a.y)-Math.hypot(actor.x-b.x,actor.y-b.y))[0]||null;
}

function copyDragonPosition(from,to){
 Object.assign(to,{x:from.x,y:from.y,floor:from.floor,facingX:from.facingX||0,facingY:from.facingY||0});
}

function refreshDragonRidingControls(){
 const actor=activeActor(),dragon=riddenDragon(actor);
 const panel=document.getElementById('dragonRiding');
 panel.hidden=state.mode!=='player'||actor?.type!=='pc';
 if(panel.hidden)return;
 const mount=document.getElementById('dragonRideToggle');
 mount.textContent=dragon?sessionLabel('Desmontar','下坐骑'):sessionLabel('Montar dragão','骑龙');
 const winged=dragon&&creatureCanFly(dragon),flying=winged&&creatureIsFlying(dragon);
 document.getElementById('dragonRideFlight').hidden=!winged;
 document.getElementById('dragonRideFlight').textContent=flying?sessionLabel('Pousar','降落'):sessionLabel('Decolar','起飞');
 const level=dragon?floorLevel(getScene(),dragon.floor):0;
 document.getElementById('dragonRideUp').hidden=!flying||level>=1;
 document.getElementById('dragonRideDown').hidden=!flying||level<=0;
 const bite=document.getElementById('dragonRideAttack');
 bite.hidden=!dragon;
 bite.textContent=sessionLabel('Mandar morder','命令咬击');
 document.getElementById('dragonRideUp').textContent=sessionLabel('Subir ▲','上升 ▲');
 document.getElementById('dragonRideDown').textContent=sessionLabel('Descer ▼','下降 ▼');
}

function requestDragonRiding(operation){
 const actor=activeActor();if(!actor)return;
 const target=operation==='bite'?selectedCombatCreature(actor)?.id:null;
 if(operation==='bite'&&!target){
   chooseWorldAction('dragonBite');
   worldNotice(sessionLabel('Clique no alvo da mordida.','点击要让龙咬的目标。'));
   return;
 }
 if(guestPage&&!cloudPractice&&!mesaPreviewActor&&cloudCampaignEnabled){
   if(guestToken&&cloudWorldActionsReady)submitCloudWorldAction('interact',{riding:operation,...(target?{target}:{})});
   else worldNotice(sessionLabel('Aguarde a conexão com o Mestre.','请等待与主持人连接。'));
   return;
 }
 if(!guestCommand('interact',{riding:operation,...(target?{target}:{})}))performDragonRiding(actor,operation,target);
}

function performDragonRiding(actor,operation,targetId){
 if(actor.type!=='pc'||actor.hp<=0||actorIncapacitated(actor)||actor.sleepPose||actor.seatPose||
    actor.stairClimb||liftRides.has(actor))return;
 const scene=getScene(),dragon=riddenDragon(actor),floor=scene.floors[actor.floor];
 if(operation==='toggle'&&!dragon){
   const target=nearbyRideableDragon(actor);
   if(!target){worldNotice(sessionLabel('Aproxime-se de um dragão-trombeta domesticado livre.','请靠近一只空闲的家养号角龙。'));return;}
   const now=performance.now();
   if(now<(dragonHandlingRetry.get(actor)||0))return;
   dragonHandlingRetry.set(actor,now+2200);
   const configured=actor.skillsD100?.find(skill=>skill.id==='adestramento'||/^(adestramento|domestica[cç][aã]o)( de animais)?$/i.test(skill.name));
   const base=mesaSkillBase('CAR+POD',actor.attrs);
   const total=Number.isFinite(configured?.total)?configured.total:base;
   const skill={...configured,name:'Adestramento',total:Math.max(1,Math.min(95,total))};
   if(!rollD100Skill(actor,skill)){worldNotice(sessionLabel('Falha em Adestramento. O dragão recusou o comando.','驯兽检定失败，龙拒绝服从。'));return;}
   beginEdit();actor.dragonMountId=target.id;copyDragonPosition(target,actor);finishEdit();saveBank();updateUI();
   worldNotice(sessionLabel('Adestramento bem-sucedido. Você montou em '+target.name+'.','驯兽检定成功。你骑上了 '+target.name+'。'));
   return;
 }
 if(!dragon)return;
 if(operation==='bite'){
   const target=state.entities.find(ent=>ent.id===targetId&&ent!==dragon&&ent!==actor&&ent.sceneId===actor.sceneId);
   if(!target){worldNotice(sessionLabel('Selecione um alvo para o dragão atacar.','请先选择龙要攻击的目标。'));return;}
   if(!creatureMeleeAttack(dragon,target,floor,performance.now()))
     worldNotice(sessionLabel('O dragão precisa estar ao alcance e pronto para atacar.','龙需要靠近目标，并准备好下一次攻击。'));
   return;
 }
 if(operation==='toggle'){
   if(creatureIsFlying(dragon)){worldNotice(sessionLabel('Pouse antes de desmontar.','请先降落再下来。'));return;}
   const distance=creaturePassageRadius(dragon)+18;
   const position=[[-distance,0],[distance,0],[0,distance],[0,-distance]]
     .map(([dx,dy])=>({x:actor.x+dx,y:actor.y+dy}))
     .find(({x,y})=>!crossesWall(floor,actor.x,actor.y,x,y)&&
       !waterDepthAt(floor,x,y)&&canMoveTo(actor.floor,x,y,false,null,null,actor)&&!tokenBlocksStep(actor,x,y));
   if(!position){worldNotice(sessionLabel('Leve o dragão a um local livre para desmontar.','请把龙带到空地再下来。'));return;}
   beginEdit();delete actor.dragonMountId;Object.assign(actor,position);finishEdit();
 }else if(operation==='flight'&&creatureCanFly(dragon)){
   const flying=creatureIsFlying(dragon);
   if(flying?waterDepthAt(floor,dragon.x,dragon.y)||
       (floorLevel(scene,dragon.floor)>0&&!hasBuiltFloorAt(floor,dragon.x,dragon.y))||
       !canMoveTo(dragon.floor,dragon.x,dragon.y,false,null,null,dragon)||tokenBlocksStep(dragon,dragon.x,dragon.y):
       !canFlyAt(dragon,scene,dragon.floor,dragon.x,dragon.y)){
     worldNotice(sessionLabel('Não há espaço seguro para decolar ou pousar aqui.','这里没有安全的起降空间。'));return;
   }
   beginEdit();dragon.creature.flying=!flying;finishEdit();
 }else if((operation==='up'||operation==='down')&&creatureIsFlying(dragon)){
   const level=floorLevel(scene,dragon.floor)+(operation==='up'?1:-1);
   if(level<0||level>1)return;
   const count=scene.floors.length;
   beginEdit();
   const next=floorIndexForLevel(scene,level,level===1,dragon);
   if(!changeCreatureFlightFloor(dragon,scene,next)){
     if(scene.floors.length>count)scene.floors.pop();
     finishEdit();worldNotice(sessionLabel('Passagem aérea bloqueada.','这里无法升降。'));return;
   }
   copyDragonPosition(dragon,actor);showMapFloor(next);finishEdit();
 }else return;
 saveBank();updateUI();
}

function interactNearby(entity,clickedSeat=null,remote=false) {
  const floor = getScene().floors[entity.floor];
  if(entity.hp<=0||actorIncapacitated(entity)||entity.sleepPose||liftRides.has(entity))return;
  if(riddenDragon(entity)){worldNotice(sessionLabel('Desmonte antes de interagir.','请先下坐骑再互动。'));return;}
  if(entity.seatPose){standFromSeat(entity);return;}
  if(interactVaelkorFacility(entity))return;
  if(clickedSeat&&seatBlocksPoint(clickedSeat,entity.x,entity.y,25)){sitOnSeat(entity,clickedSeat);return;}
  const door = floor.doors.map(d=>{
    const leaf=d.open?openedDoorLeaf(d):null;
    const center=Math.hypot(d.x-entity.x,d.y-entity.y);
    return {d,distance:leaf?Math.min(center,distToSegment(entity.x,entity.y,leaf.x1,leaf.y1,leaf.x2,leaf.y2)):center};
  }).filter(hit=>hit.distance<58).sort((a,b)=>a.distance-b.distance)[0]?.d;
  if(toggleNearbyCurtain(floor,entity,door))return;
  if (door) {
    if(door.facilityDoor==='archive'&&!getScene().facility?.archiveOpen){
      say(entity,siteLanguage==='zh-CN'?'请先校准实验室的两台中继器。':'Ajuste os dois relés do laboratório.');return;
    }
    if(door.facilityDoor==='laser'&&getScene().facility?.security){
      say(entity,siteLanguage==='zh-CN'?'激光门已锁定，请找安保面板。':'Barreira laser ativa. Procure o painel de segurança.');return;
    }
    const wasOpen=door.open;
    if(wasOpen&&!clearDoorForClosing(door,entity,floor)){
      say(entity,siteLanguage==='zh-CN'?'门边没有安全的落脚点，请先让开。':'Não há espaço seguro ao lado da porta. Afaste-se para fechar.');
      return;
    }
    if (door.lockCode && !door.open) {
      if(remote){say(entity,'Peça ao Mestre para abrir a porta com código.');return;}
      const answer=prompt('Digite o código de acesso:');
      if(answer===null)return;
      if(answer!==door.lockCode){say(entity,'Código incorreto.');return;}
      door.open=true;logEvent('🔓 Código aceito. Porta aberta.');
    } else if (door.keyId && !door.open) {
      if (entity.inventory.includes(door.keyId)) {
        door.open = true;
        logEvent(`🔓 ${entity.name} destrancou a porta com [${door.keyId}].`);
      } else {
        say(entity, `Trancada! Requer: ${door.keyId}`);
      }
    } else {
      door.open = !door.open;
      logEvent(`${entity.name} ${door.open ? 'abriu' : 'fechou'} uma porta.`);
    }
    if(Boolean(wasOpen)!==Boolean(door.open)){
      if(!guestPage)writeCloudDoor(entity,door,Boolean(door.open)).catch(()=>{});
      const electronic=door.mechanism==='sliding'||door.style==='futurist';
      playGameSound(electronic?(door.open?'sciFiOpen':'sciFiClose'):(door.open?'open':'close'),.29);
    }
    return;
  }

  if(useExcavation(entity)||pickupWorldTool(entity,floor)||interactCaveDoor(floor,entity)||interactPortableLadder(entity)||interactVending(entity,floor))return;
  const keyIndex=floor.props.findIndex(p=>p.type==='key'&&Math.hypot(p.x-entity.x,p.y-entity.y)<48);
  if(keyIndex!==-1){const key=floor.props.splice(keyIndex,1)[0];entity.inventory.push(key.keyId);updateUI();saveBank();logEvent('🔑 '+entity.name+' recolheu '+(key.label||'uma chave')+'.');return;}

  const stair=floor.stairs.find(s=>Math.hypot(s.x-entity.x,s.y-entity.y)<48);
  // E continua funcionando em escadas antigas; as novas também se atravessam caminhando.
  if(stair && transferOnStair(entity,stair,false))return;

  const chest = floor.chests.find(c => Math.hypot(c.x - entity.x, c.y - entity.y) < 58);
  if (chest) {
    if (chest.opened||!chest.loot?.length) {
      say(entity, 'Baú vazio.');
      return;
    }
    if(chest.lockCode){
      if(remote){say(entity,'Peça ao Mestre para abrir o baú com código.');return;}
      const code=prompt('Digite o código do baú:');
      if(code===null)return;
      if(code!==chest.lockCode){say(entity,'Código incorreto.');return;}
    }
    if (chest.keyId && !entity.inventory.includes(chest.keyId)) {
      say(entity, `Trancado (${chest.keyId}).`);
      return;
    }
    chest.opened = true;
    const loot=chest.loot.splice(0);
    entity.inventory.push(...loot);
    say(entity, `Peguei: ${loot.join(', ')}!`);
    logEvent(`🧰 ${entity.name} pegou: ${loot.join(', ')}.`);
    saveBank();
    updateUI();
    return;
  }
  if(collectMapFood(entity,floor))return;
  const nearBed=floor.props.filter(isSleepingFurniture).map(p=>({p,d:Math.hypot(p.x-entity.x,p.y-entity.y)})).sort((a,b)=>a.d-b.d)[0];
  if(nearBed && nearBed.d<(TENT_TYPES.has(nearBed.p.type)?48*(nearBed.p.scale||1):90)){if(remote)startEntitySleep(entity,nearBed.p);else interactWithBed(entity,nearBed.p);return;}
  const seat=floor.props.find(p=>REST_SEATS[p.type]&&seatBlocksPoint(p,entity.x,entity.y,24));
  if(seat){sitOnSeat(entity,seat);return;}
  if(toggleNearbyDecoration(floor,entity))return;
  const fire=floor.props.filter(p=>fireplaceDesign(p.type))
    .map(p=>({p,distance:Math.hypot(p.x-entity.x,p.y-entity.y)}))
    .sort((a,b)=>a.distance-b.distance)[0];
  if(fire&&fire.distance<62){
    fire.p.fireLit=fire.p.fireLit===false||fire.p.decorationOff===true;
    fire.p.decorationOff=!fire.p.fireLit;
  }
}

function say(entity, text) {
  entity.speech = text;
  if(entity.type==='npc')entity.lastNpcSpeech=text;
  entity.speechTimer = 260;
}

// CONTROLES
function getSelectedEntity() {
  return state.entities.find(e => e.id === state.selectedEntityId) || state.entities[0];
}

function updateUI() {
  refreshCreatureFlightControls();
  refreshDragonRidingControls();
  const ent = getSelectedEntity();
  document.getElementById('characterLeftPanel').classList.toggle('hidden',state.mode==='architect');
  document.getElementById('characterSkillsPanel').classList.toggle('hidden',state.mode==='gm'&&!getGmControlledEntity());
  showRollResults();
  if (!ent) return;
  document.getElementById('skillMapStatus').textContent='';

  const creature=combatCreature(ent);
  const identity=creature?[mesaCreatureSpecies(ent),ent.role]:[ent.species,ent.sex,ent.role];
  document.getElementById('charHeader').textContent=[ent.name,...identity.filter(Boolean).map(translateSiteText)].join(' · ');
  const description=document.getElementById('charCreatureDescription');
  description.hidden=!creature;
  description.textContent=creature?mesaCreatureDescription(ent):'';
  document.getElementById('entityTypeBadge').textContent = ent.type==='pc'?'PJ':`${creature?sessionLabel('Criatura','生物'):'NPC'} (${translateSiteText(ent.attitude)})`;
  document.getElementById('characterDownNotice').hidden=ent.hp>0;
  document.getElementById('restoreControlledCharacter').hidden=ent.hp>=ent.maxHp;
  document.getElementById('hpText').textContent = `${ent.hp} / ${ent.maxHp}`;
  document.getElementById('hpBar').style.width = `${Math.max(0, (ent.hp / ent.maxHp) * 100)}%`;
  document.getElementById('hungerText').textContent = `${ent.hunger}%`;
  showFatigue(ent);
  refreshExertionStatus(ent);
  updateCharacterClock();
  document.getElementById('fatigueLabel').textContent=restLabel('Fadiga');
  document.getElementById('hungerBar').style.width = `${ent.hunger}%`;
  document.getElementById('attitudeSelect').value = ent.attitude;

  const editAttr=document.getElementById('d100AttrEdit');
  if(editAttr)editAttr.classList.toggle('hidden',state.mode!=='gm');
  const attrsRoot=document.getElementById('attrGrid');
  attrsRoot.replaceChildren();
  for(const key of D100_ATTRIBUTES){
    const node=document.createElement('button');node.type='button';node.className='stat-box d100-attr';
    node.title='Rolar d100 para '+key+' (fórmula-base ainda não importada)';
    const name=document.createElement('div');name.className='lbl';name.textContent=key;
    const value=document.createElement('div');value.className='val';value.textContent=ent.attrs[key];
    node.append(name,value);node.onclick=()=>testD100Attribute(key);attrsRoot.append(node);
  }

  displayD100Skills(ent);
  const ai=document.getElementById('skeletonAIControl');
  if(ai){
    ai.classList.toggle('hidden',ent.ai?.kind!=='skeleton'||state.mode!=='gm');
    const label=document.getElementById('skeletonAIStatus');
    if(label)label.textContent=ent.ai?.enabled?'Autonomia ativa · '+(ent.ai.state||'vigiar'):'Autonomia desligada';
  }

  renderCharacterEquipment(ent);

  const pcs = state.entities.filter(e => e.type === 'pc');
  document.getElementById('playerSwitchList').replaceChildren(...pcs.map(p => {
    const button=document.createElement('button');
    button.className='tool-btn';
    button.classList.toggle('active',p.id===ent.id);
    button.style.cssText='width:100%; margin-bottom:4px;';
    button.dataset.userText='';
    button.textContent=`🗡️ ${p.name} (${state.scenes[p.sceneId]?.name || ''})`;
    button.addEventListener('click',()=>selectPlayerChar(p.id));
    return button;
  }));
}

function selectPlayerChar(id) {
  if(guestPage&&id!==guestActorId)return;
  const candidate=state.entities.find(e=>e.id===id);
  if(!candidate || candidate.type!=='pc')return;
  if(candidate.sceneId==null||candidate.floor<0){logEvent('📍 Esse personagem está na reserva. O Mestre deve colocá-lo no mapa primeiro.');return;}
  state.selectedEntityId = id;
  correctLocalUnsupportedFloor(candidate);
  const ent = getSelectedEntity();
  if (ent) {
    state.activeSceneId = ent.sceneId;
    state.currentFloor = ent.floor;
    cameraFollowsActor = true;
    cameraCentersActor = false;
    updateFloorLabel();
    refreshSceneSelect();
  }
  updateUI();
  canvas.tabIndex=-1;
  canvas.focus({preventScroll:true});
}

function restoreControlledCharacter(){
 const ent=getGmControlledEntity();
 if(state.mode!=='gm'||!ent||ent.hp>=ent.maxHp)return;
 beginEdit();ent.hp=ent.maxHp;finishEdit();updateUI();saveBank();
}
function adjustStat(field, delta) {
  const ent = getSelectedEntity();
  if (!ent) return;
  if (field === 'hp') ent.hp = Math.max(0, Math.min(ent.maxHp, ent.hp + delta));
  if (field === 'hunger') ent.hunger = Math.max(0, Math.min(100, ent.hunger + delta));
  updateUI();
}

function changeAttitude(val) {
  const ent = getSelectedEntity();
  if (ent) { ent.attitude = val; updateUI(); }
}

function changeTimeOfDay(val) {
  if(Object.hasOwn(daylightPresets,val))setMapDaylight(daylightPresets[val]);
}

function speakSelected() {
  const input = document.getElementById('speechInput');
  const text = input.value.trim();
  const ent = getSelectedEntity();
  if (!text || !ent) return;
  say(ent, text);
  logEvent(`💬 ${ent.name}: "${text}"`);
  input.value = '';
}

function rollDice(sides) {
  playGameSound('dice');
  const res = Math.floor(Math.random() * sides) + 1;
  logEvent(`🎲 d${sides}: ${res}`);
}

function testAttribute(attr) { testD100Attribute(attr); }

function logEvent(msg) {
  const box = document.getElementById('eventLog');
  if (!box) return;
  const div = document.createElement('div');
  div.textContent = `• ${msg}`;
  box.prepend(div);
}


// Catálogo permanente de modelos. Não depende das entidades já presentes no mapa.
const GM_TEMPLATES = [
  {id:'warrior',name:'Guerreiro',role:'Combatente',type:'pc',icon:'⚔️',color:'#4f8cff',hp:30,attrs:{FOR:16,DES:12,CON:15,INT:10,SAB:10,CAR:11},skills:['Espadas +5'],inventory:['Espada','Escudo']},
  {id:'mage',name:'Maga',role:'Arcanista',type:'pc',icon:'🪄',color:'#9474f5',hp:18,attrs:{FOR:8,DES:12,CON:10,INT:17,SAB:14,CAR:12},skills:['Arcanismo +6'],powers:['Bola de Fogo'],inventory:['Cajado']},
  {id:'ranger',name:'Arqueira',role:'Exploradora',type:'pc',icon:'🏹',color:'#58bf8c',hp:23,attrs:{FOR:12,DES:17,CON:13,INT:11,SAB:14,CAR:10},skills:['Pontaria +6'],inventory:['Arco','Flechas']},
  {id:'villager',name:'Aldeão',role:'Civil',type:'npc',icon:'🧑',color:'#d6aa64',hp:12,attrs:{FOR:10,DES:10,CON:10,INT:10,SAB:10,CAR:10}},
  {id:'guard',name:'Guarda',role:'Soldado',type:'npc',icon:'🛡️',color:'#648eba',hp:25,attrs:{FOR:14,DES:12,CON:14,INT:10,SAB:11,CAR:10},inventory:['Lança']},
  {id:'merchant',name:'Mercadora',role:'Comerciante',type:'npc',icon:'🧳',color:'#e0ac5c',hp:14,attrs:{FOR:9,DES:11,CON:10,INT:14,SAB:12,CAR:15}},
  {id:'goblin',name:'Goblin',role:'Monstro',type:'npc',icon:'👺',color:'#78ae45',hp:12,attitude:'Hostil',attrs:{FOR:9,DES:14,CON:10,INT:8,SAB:8,CAR:7}},
  {id:'skeleton',name:'Esqueleto',role:'Monstro',type:'npc',icon:'💀',color:'#c4c8c8',hp:15,attitude:'Hostil',attrs:{FOR:11,DES:12,CON:10,INT:6,SAB:8,CAR:5}},
  {id:'wolf',name:'Lobo',role:'Fera',type:'npc',icon:'🐺',color:'#8f998e',hp:18,attitude:'Hostil',attrs:{FOR:12,DES:15,CON:13,INT:4,SAB:13,CAR:6}},
  {id:'dragon',name:'Dragão',role:'Monstro',type:'npc',icon:'🐉',color:'#d96363',hp:95,attitude:'Hostil',attrs:{FOR:20,DES:12,CON:20,INT:14,SAB:14,CAR:16},powers:['Sopro de Fogo']},
  {id:'nes-guard',name:'Robô de Patrulha',role:'Monstro',type:'npc',icon:'🤖',color:'#50748e',hp:22,attitude:'Hostil',creature:{form:'humanoid',seed:0,nesRow:0},species:'Robô de patrulha'},
  {id:'nes-mite',name:'Aracnídeo de Circuito',role:'Monstro',type:'npc',icon:'🕷️',color:'#63849a',hp:12,attitude:'Neutro',creature:{form:'insect',seed:1,nesRow:1,scale:.82},species:'Artrópode alienígena'},
  {id:'nes-crawler',name:'Rastejante Clorofílico',role:'Monstro',type:'npc',icon:'🐾',color:'#638355',hp:14,attitude:'Neutro',creature:{form:'beast',seed:2,nesRow:2},species:'Fera alienígena'}
];
const nesSpecies=[
 ['Autômato Índigo','humanoid',true],['Tanque de Areia','beast',true],['Nave Violeta','winged',true],
 ['Rover Âmbar','beast',true],['Ácaro Esmeralda','insect'],['Mutante Verde','humanoid'],
 ['Torre Cobalto','rock',true],['Medusa Violeta','winged'],['Pistoleira Estelar','humanoid'],
 ['Vigia Rubro','humanoid'],['Andarilho de Esteiras','beast',true],['Pinçador Azul','insect'],
 ['Tanque Esmeralda','beast',true],['Esporo Voador','winged'],['Serpe Jade','serpent'],
 ['Serpe Rubra','serpent'],['Tentaculoso Verde','slime'],['Ciborgue de Sucata','humanoid'],
 ['Fera Cristalina','beast'],['Limo Verde','slime'],['Guardião do Machado','humanoid'],
 ['Limo Carmesim','slime'],['Limo de Âmbar','slime'],['Autômato Pesado','humanoid',true],
 ['Predador Violeta','humanoid'],['Mutante de Carapaça','humanoid'],['Larva de Cristal','insect']
];
GM_TEMPLATES.push(...nesSpecies.map(([name,form,mechanical],index)=>({
  id:'nes-species-'+(index+3),name,role:'Monstro',type:'npc',icon:mechanical?'🤖':'🐾',hp:mechanical?22:14,
  attitude:mechanical?'Hostil':'Neutro',species:mechanical?'Robô':'Criatura alienígena',
  creature:{form,color:'#648278',seed:index+3,nesRow:index+3}
})));
let gmPlacementTemplate = null;
let gmRosterPlacementIds = null;
function refreshGmSpawnList(){
  const sel = document.getElementById('gmSpawnSelect');
  if (!sel) return;
  const old = sel.value;
  sel.replaceChildren();
  for (const template of GM_TEMPLATES.filter(t=>t.creature)) {
    const option = document.createElement('option');
    option.value = template.id;
    option.textContent = template.icon + ' ' + template.name + ' (' + template.role + ')';
    sel.append(option);
  }
  if(GM_TEMPLATES.some(t=>t.id===old)) sel.value=old;
  updateGmNesPreview();
}
function selectedGmNesTemplate(){
  const id=document.getElementById('gmSpawnSelect').value;
  return GM_TEMPLATES.find(t=>t.id===id&&t.creature);
}
function updateGmNesPreview(){
  const template=selectedGmNesTemplate();
  if(!template)return;
  const variant=Number(document.getElementById('gmNesPalette').value);
  document.getElementById('gmNesPreview').style.backgroundPosition=
    '0 -'+(template.creature.nesRow+variant*30)*64+'px';
}
function armGmPlacement(){
  const template=selectedGmNesTemplate();
  if(!template)return;
  const nesVariant=Number(document.getElementById('gmNesPalette').value);
  gmPlacementTemplate={...template,creature:{...template.creature,nesVariant}};
  gmRosterPlacementIds = null;
  logEvent('📍 Clique no mapa para colocar '+gmPlacementTemplate.name+'.');
}
function instantiateTemplate(template, wx, wy) {
  const attrs = {FOR:10,CON:10,TAM:10,DES:10,INT:10,POD:10,CAR:10,...template.attrs};
  delete attrs.SAB;
  return {
    id:'entity_'+Date.now()+'_'+Math.random().toString(36).slice(2,8),
    type:template.type,name:template.name,role:template.role,icon:template.icon,color:template.color,
    ...(template.creature?{creature:{...template.creature},species:template.species,spawnedFrom:template.id}:{}),
    sceneId:state.activeSceneId,floor:state.currentFloor,x:wx,y:wy,
    hp:template.hp,maxHp:template.hp,hunger:100,attitude:template.attitude || 'Neutro',
    speech:'',speechTimer:0,attrs,skills:[...(template.skills||[])],
    powers:[...(template.powers||[])],inventory:[...(template.inventory||[])],
    ai:template.id==='skeleton'?{kind:'skeleton',enabled:true,state:'vigiar',detection:180,reach:34}:null
  };
}
function newCreatureInstance(source){
  const creature=structuredClone(source);
  creature.id='creature_'+crypto.randomUUID();
  creature.spawnedFrom=source.spawnedFrom||source.id;
  if(creature.creature){
    const seed=creatureIndividualSeed(creature.id);
    creature.creature.individualSeed=seed;
    if(creatureArtKey(creature)==='macaco_de_calico')creature.sex=seed%2?'Feminino':'Masculino';
  }
  creature.hp=creature.maxHp;
  creature.speech='';creature.speechTimer=0;
  if(creature.ai){creature.ai.enabled=source.ai.enabled||source.hp<=0;creature.ai.state='vigiar';}
  clearTransientStairClimbs([creature]);
  return creature;
}
function placeGmEntityAt(wx, wy){
  if(state.mode!=='gm')return false;
  if (gmRosterPlacementIds?.length) {
    beginEdit();
    gmRosterPlacementIds.forEach((id,i)=>{
      const source=state.entities.find(e=>e.id===id);
      if(!source)return;
      const ent=combatCreature(source)?newCreatureInstance(source):source;
      if(ent!==source)state.entities.push(ent);
      awakenEntity(ent);
      ent.sceneId=state.activeSceneId;
      ent.floor=state.currentFloor;
      ent.x=wx+(i%3)*36;
      ent.y=wy+Math.floor(i/3)*36;
      state.selectedEntityId=ent.id;
    });
    finishEdit();
    gmRosterPlacementIds=null;
    renderGmPullList();updateUI();saveBank();
    logEvent('📍 Personagens colocados no mapa aberto.');
    return true;
  }
  if (!gmPlacementTemplate) return false;
  beginEdit();
  const entity=normalizeD100Character(instantiateTemplate(gmPlacementTemplate,wx,wy));
  state.entities.push(entity);
  state.selectedEntityId=entity.id;
  gmPlacementTemplate=null;
  finishEdit();
  saveBank();
  updateUI();
  renderGmPullList();
  logEvent('📍 '+entity.name+' colocado no mapa.');
  return true;
}
function createGmNpc(){
  const input=document.getElementById('gmNpcName');
  const name=input?.value.trim();
  if(!name) return;
  beginEdit();
  const template={...GM_TEMPLATES.find(t=>t.id==='villager'),name,role:'NPC'};
  const npc=normalizeD100Character(instantiateTemplate(template,340,380));
  state.entities.push(npc);
  state.selectedEntityId=npc.id;
  finishEdit();
  input.value='';
  renderGmPullList();
  updateUI();
  logEvent('🎭 NPC '+name+' criado. Marque-o na lista de cima e use Colocar.');
}

// 从无楼板的楼梯顶端向下跳：只有下层存在真实、无碰撞的落脚处才允许。
function tryJumpDownFromUnfinishedFloor(ent,dx,dy){
 if(correctLocalUnsupportedFloor(ent))return true;
 const scene=getScene(),floor=scene.floors[ent.floor];
 if(!floor||ent.stairClimb||performance.now()<(ent.stairCooldown||0))return false;
 const level=floorLevel(scene,ent.floor);
 if(level<=Math.min(...scene.floors.map(f=>f.level)))return false;
 const len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
 const hereHasSlab=hasBuiltFloorAt(floor,ent.x,ent.y);
 const adjacentShaft=(floor.stairs||[]).some(st=>st.dir==='down'&&Math.hypot(st.x-ent.x,st.y-ent.y)<45);
 // A real balcony/ledge or stairwell is required. You cannot jump down
 // through a solid floor merely by pressing Space.
 const locations=[40,56,72,88,104].map(dist=>[ent.x+ux*dist,ent.y+uy*dist]);
 const candidates=locations.filter(([px,py])=>!hasBuiltFloorAt(floor,px,py)||(
   adjacentShaft&&(floor.stairs||[]).some(st=>st.dir==='down'&&Math.hypot(st.x-px,st.y-py)<32)));
 if(!candidates.length){
  if(hereHasSlab)return false; // regular horizontal jump still available
  candidates.push([ent.x,ent.y]);
 }
 // The first existing solid lower floor intercepts the fall, so do not
 // teleport through intermediate slabs. If no safe landing exists, reject.
 const ordered=scene.floors.map((f,i)=>({f,i,level:f.level}))
  .filter(v=>v.level<level).sort((a,b)=>b.level-a.level);
 for(const [px,py] of candidates){
  if(crossesWall(floor,ent.x,ent.y,px,py))continue;
  for(const target of ordered){
   if(!hasBuiltFloorAt(target.f,px,py)&&!(target.f.baseTerrain&&onPaintedGround(target.f,px,py)))continue;
   if(!canMoveTo(target.i,px,py,true,null,null,ent)||
      !stairLandingUnoccupied(scene,target.i,px,py,ent.id))break;
   const dropped=level-target.level;
   ent.floor=target.i;ent.x=px;ent.y=py;
   ent.stairTransitionAt=performance.now();
   ent.stairCooldown=performance.now()+1000;
   ent.fallUntil=performance.now()+430;
   state.currentFloor=target.i;updateFloorLabel();
   applyFallDamage(ent,dropped,'跳下');
   logEvent('↘️ '+ent.name+' 从 '+floorName(level)+' 跳到了 '+floorName(target.level)+'。');
   return true;
  }
 }
 logEvent('⚠️ 下方没有可安全着陆的地板；未执行跨层跳跃。');
 return false;
}

// Saltos curtos verificam uma aterrissagem segura; caminhar jamais cruza o vazio.
function attemptJump(ent, dx, dy) {
  const floor=getScene().floors[ent.floor];
  if(!floor || ent.jumpUntil > performance.now()) return false;
  const len=Math.hypot(dx,dy);
  if(len===0) return false;
  const ux=dx/len,uy=dy/len;
  // Buscar a menor aterrissagem válida, permitindo pular pequenos vãos.
  for(let d=42;d<=104;d+=8){
    const x=ent.x+ux*d,y=ent.y+uy*d;
    const startHeight=reliefAt(floor,ent.x,ent.y);
    if(tokenBlocksStep(ent,x,y)||Math.abs(reliefAt(floor,x,y)-startHeight)>JUMP_CLEARANCE||!canMoveTo(ent.floor,x,y,true,null,null,ent))continue;
    if(crossesWall(floor,ent.x,ent.y,x,y))continue;
    let blockedTrajectory=false;
    for(let step=1;step<Math.ceil(d/5);step++){
      const t=step/Math.ceil(d/5),px=ent.x+ux*d*t,py=ent.y+uy*d*t;
      const high=reliefAt(floor,px,py)>startHeight+JUMP_CLEARANCE;
      const tall=floor.props.some(p=>{
        const radius=plantTrunkRadius(p.type)||geologyPropRadius(p.type)||fixtureRadius(p.type);
        return radius&&(plantTrunkRadius(p.type)||rockTop(p)>JUMP_CLEARANCE)
          &&Math.hypot(px-p.x,py-p.y)<radius*(p.scale||1)*treeSizeFactor(p)+10;
      });
      const largeBodyBlocked=creaturePassageRadius(ent)&&(
        buildingWallBlocks(floor,px,py,ent)||floor.walls.some(wall=>wallBlocksAtOpening(floor,wall,px,py,10,ent))||
        floor.doors.some(door=>narrowDoorBlocksCreature(door,px,py,ent))
      );
      if(high||tall||largeBodyBlocked){blockedTrajectory=true;break;}
    }
    if(blockedTrajectory)continue;
    // Não saltar através de paredes, portas ou objetos sólidos.
    const blocked=[0.25,0.5,0.75].some(t=>{
      const px=ent.x+ux*d*t,py=ent.y+uy*d*t;
      return floor.walls.some(w=>distToSegment(px,py,w.x1,w.y1,w.x2,w.y2)<17)
        || floor.doors.some(door=>!door.open&&Math.hypot(door.x-px,door.y-py)<24);
    });
    if(blocked) continue;
    ent.jumpFrom={x:ent.x,y:ent.y};
    ent.jumpStart=performance.now();
    ent.jumpUntil=ent.jumpStart+380;
    ent.x=x;ent.y=y;
    return true;
  }
  logEvent('Não há terreno seguro ao alcance do salto.');
  return false;
}
