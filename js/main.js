const canvas = document.getElementById('mapCanvas');
let ctx = canvas.getContext('2d');

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const width=Math.floor(rect.width),height=Math.floor(rect.height);
  if(canvas.width===width&&canvas.height===height)return;
  state.camera.x += (width - canvas.width) / 2;
  state.camera.y += (height - canvas.height) / 2;
  canvas.width = width;
  canvas.height = height;
}

// EXPANSÃO DO MAPA CONFORME CONSTRUÇÃO
const keys = {};
let isDragging = false;
let isPanning = false;
let mapPanTool = false;
let swimRightClick = null;
let draggingEntity = null;
let draggingProp = null;
let cameraFollowsActor = false;
let cameraMapKey = null;
let cameraCentersActor = false;

function centerCameraAt(x, y) {
  state.camera.x = canvas.width / 2 - x * state.camera.zoom;
  state.camera.y = canvas.height / 2 - y * state.camera.zoom;
}

function cameraMapBounds(scene) {
  const level = floorLevel(scene, state.currentFloor);
  const areas = scene.floors.filter(floor => floor.level <= level).flatMap(floor => [
    ...(floor.baseTerrain && floor.terrainBounds ? [floor.terrainBounds] : []),
    ...floor.areas,
    ...(floor.buildings||[]),
    ...(floor.caves||[]).map(caveBounds)
  ]);
  if (!areas.length) areas.push(scene.floors[state.currentFloor].bounds);
  const left = Math.min(...areas.map(area => area.x));
  const right = Math.max(...areas.map(area => area.x + area.w));
  const top = Math.min(...areas.map(area => area.y));
  const bottom = Math.max(...areas.map(area => area.y + area.h));
  return {left,right,top,bottom};
}

function centerMap(fit = false) {
  const scene=getScene();
  if(!scene)return;
  cameraFollowsActor=false;
  cameraCentersActor=false;
  cameraMapKey=JSON.stringify([state.mode,state.activeSceneId,state.currentFloor]);
  const {left,right,top,bottom}=cameraMapBounds(scene);
  if(fit&&canvas.width>64&&canvas.height>64){
    const fitZoom=Math.min((canvas.width-48)/Math.max(1,right-left),
      (canvas.height-48)/Math.max(1,bottom-top));
    state.camera.zoom=Math.min(2.2,fitZoom);
  }
  centerCameraAt((left + right) / 2, (top + bottom) / 2);
}

function recenterView(exact = true) {
  const actor=state.mode==='player'?activeActor():null;
  if(actor&&actor.sceneId===state.activeSceneId&&actor.floor===state.currentFloor){
    cameraFollowsActor=true;
    cameraCentersActor=exact;
    followCamera();
  }else centerMap();
}

function setMapPanTool(enabled) {
  mapPanTool=enabled;
  const button=document.getElementById('mapPanButton');
  button.classList.toggle('active',enabled);
  button.setAttribute('aria-pressed',String(enabled));
}

function boundedCameraOffset(offset,start,end,viewport) {
  const padding=24;
  if(end-start<=viewport-padding*2)return (viewport-start-end)/2;
  return Math.max(viewport-padding-end,Math.min(padding-start,offset));
}

function followCamera() {
  const key = JSON.stringify([state.mode, state.activeSceneId, state.currentFloor]);
  if (cameraFollowsActor) {
    const actor = activeActor();
    if (actor?.sceneId === state.activeSceneId && actor.floor === state.currentFloor) {
      centerCameraAt(actor.x, actor.y);
      if(state.mode==='player'&&!cameraCentersActor){
        const {left,right,top,bottom}=cameraMapBounds(getScene());
        const zoom=state.camera.zoom;
        // Keep a small map centered. Pan a large map only within its edges.
        state.camera.x=boundedCameraOffset(state.camera.x,left*zoom,right*zoom,canvas.width);
        state.camera.y=boundedCameraOffset(state.camera.y,top*zoom,bottom*zoom,canvas.height);
      }
      cameraMapKey = key;
      return;
    }
  }
  if (key !== cameraMapKey) centerMap();
}
let lastMouse = { x: 0, y: 0 };
let tokenPointer=null,hoveredToken=null;
function considerHoveredToken(ent,x,y){
 if(!tokenPointer||isPanning||draggingEntity)return;
 const zoom=state.camera.zoom;
 const px=x*zoom+state.camera.x,py=y*zoom+state.camera.y;
 const distance=Math.hypot(tokenPointer.x-px,tokenPointer.y-py);
 if(distance>Math.max(9,(ent.creature?creatureMapWidth(ent)/2:23)*zoom)||hoveredToken&&distance>=hoveredToken.distance)return;
 hoveredToken={name:ent.name,distance};
}
function drawHoveredTokenName(){
 if(!hoveredToken)return;
 ctx.save();
 ctx.font='600 12px system-ui';ctx.textBaseline='middle';
 const width=Math.min(canvas.width-8,ctx.measureText(hoveredToken.name).width+18);
 const x=Math.max(4,Math.min(canvas.width-width-4,tokenPointer.x+13));
 const y=Math.max(4,Math.min(canvas.height-28,tokenPointer.y+14));
 ctx.fillStyle='#0e141cf5';ctx.fillRect(x,y,width,24);
 ctx.fillStyle='#fff';ctx.fillText(hoveredToken.name,x+9,y+12,width-18);
 ctx.restore();
}

function screenToWorld(sx, sy) {
  return {
    wx: (sx - state.camera.x) / state.camera.zoom,
    wy: (sy - state.camera.y) / state.camera.zoom
  };
}

function startFurnitureDrag(ent,wx,wy){
  const floor=getScene().floors[ent.floor];
  if(!floor||ent.sleepPose||liftRides.has(ent))return false;
  const prop=floor.props.filter(isMovableFurniture)
    .map(item=>({item,d:Math.hypot(item.x-wx,item.y-wy)}))
    .filter(({item,d})=>d<Math.max(24,28*(item.scale||1))&&Math.hypot(item.x-ent.x,item.y-ent.y)<105)
    .sort((a,b)=>a.d-b.d)[0]?.item;
  const carpet=!prop&&floor.areas.findLast(item=>item.mat==='carpet'&&pointInArchitectArea(item,wx,wy));
  const item=prop||carpet;
  if(!item||Math.hypot(wx-ent.x,wy-ent.y)>105)return false;
  if(isPortableLadder(item)&&uprightPortableLadder(item))return false;
  beginEdit();
  draggingProp={item,ent,offsetX:item.x-wx,offsetY:item.y-wy};
  return true;
}

function isMapTextInput(element) {
  return element?.matches?.('input, textarea, select')||element?.isContentEditable;
}

function releaseMapKeys() {
  pressedControls.clear();
  for(const key of Object.keys(keys))keys[key]=false;
}

function releaseMapControl(source) {
  const binding=pressedControls.get(source);
  pressedControls.delete(source);
  if(binding)keys[binding]=[...pressedControls.values()].includes(binding);
}

const touchPointer=window.matchMedia('(any-pointer: coarse)');

function refreshLocalTouchControls(){
  if(guestPage||!touchPointer.matches)return;
  const actor=activeActor();
  document.body.classList.toggle('local-touch-actor',
    Boolean(actor&&actor.sceneId===state.activeSceneId&&actor.floor===state.currentFloor));
  const button=document.getElementById('touchGmActor');
  button.hidden=state.mode!=='gm';
  if(button.hidden)return;
  const preview=getGmPreviewEntity();
  const label=preview&&preview!==actor?sessionLabel('Controlar','接管'):
    actor?sessionLabel('Liberar','释放'):sessionLabel('Selecionar personagem','选择角色');
  if(button.textContent!==label)button.textContent=label;
}

function interactActiveActor(){
  const actor=activeActor();
  if(actor?.sceneId===state.activeSceneId&&!guestCommand('interact'))interactNearby(actor);
}

function setupTouchMovement() {
  const pad=document.getElementById('touchMovement');
  const mapCanUseTouch=()=>!document.querySelector('dialog[open]')&&
    (guestPage?Boolean(guestToken&&activeActor()):document.body.classList.contains('local-touch-actor'));
  pad.addEventListener('contextmenu',event=>event.preventDefault());
  pad.addEventListener('pointerdown',event=>{
    const button=event.target.closest('button[data-direction]');
    if(!button||event.button!==0||!mapCanUseTouch())return;
    const direction=button.dataset.direction;
    pad.setPointerCapture(event.pointerId);
    pressedControls.set(event.pointerId,direction);
    keys[direction]=true;
    event.preventDefault();
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    pad.addEventListener(type,event=>releaseMapControl(event.pointerId));
  }
  document.getElementById('touchInteract').addEventListener('click',()=>{
    if(mapCanUseTouch())interactActiveActor();
  });
  document.getElementById('touchGmActor').addEventListener('click',()=>{
    if(state.mode!=='gm'||document.querySelector('dialog[open]'))return;
    releaseMapKeys();
    const actor=getGmControlledEntity(),preview=getGmPreviewEntity();
    if(preview&&preview!==actor)gmConfirm();
    else if(actor)gmRelease();
    else gmCycle();
  });
  touchPointer.addEventListener('change',refreshLocalTouchControls);
}

function setupInputs() {
  const rosterDragType='application/x-mesa-roster';
  const workspace=document.querySelector('.workspace');
  let riverTouch=null;
  setupTouchMovement();
  function finishPointerGesture() {
    isDragging=false;
    isPanning=false;
    draggingEntity=null;
    draggingProp=null;
  }
  function interruptMapInput() {
    releaseMapKeys();
    swimRightClick=null;
    riverTouch=null;
    buildingPointer=null;
    tokenPointer=null;
    if(isDragging){
      // Discard previews while keeping edits already applied by the drag.
      if(window.activeBrushStroke?.terrain)delete window.activeBrushStroke.last;
      window.activeBrushStroke=null;
      dragStart=null;
      previewRect=null;
      draggedObj=null;
      architectSelectionGesture=null;
      architectShiftHeld=false;
      architectCtrlHeld=false;
    }
    if(isDragging||draggingEntity||draggingProp)finishEdit();
    finishPointerGesture();
  }
  document.getElementById('gmRosterPortrait').addEventListener('dragstart',event=>{
    const id=document.getElementById('gmRosterSelect').value;
    if(state.mode!=='gm'||!id){event.preventDefault();return;}
    event.dataTransfer.setData(rosterDragType,id);
    event.dataTransfer.effectAllowed='copyMove';
    if(workspace.dataset.openPlayerPanel)workspace.classList.add('compact-roster-drag');
  });
  document.getElementById('gmRosterPortrait').addEventListener('dragend',()=>workspace.classList.remove('compact-roster-drag'));
  canvas.addEventListener('dragover',event=>{
    if(state.mode==='gm'&&event.dataTransfer.types.includes(rosterDragType)){
      event.preventDefault();
      event.dataTransfer.dropEffect='copy';
      return;
    }
    if(!marketDraggedItem||!canManageMarket())return;
    event.preventDefault();
    event.dataTransfer.dropEffect='copy';
  });
  canvas.addEventListener('drop',event=>{
    const id=event.dataTransfer.getData(rosterDragType);
    if(!id)return;
    event.preventDefault();
    workspace.classList.remove('compact-roster-drag');
    if(!armGmRosterPlacement(id))return;
    const rect=canvas.getBoundingClientRect();
    const {wx,wy}=screenToWorld(event.clientX-rect.left,event.clientY-rect.top);
    placeGmEntityAt(wx,wy);
  });
  canvas.addEventListener('drop',dropMarketItem);
  window.addEventListener('keydown', e => {
    if(document.querySelector('dialog[open]:not(.market-dock), .workspace[data-open-player-panel]:not([data-open-player-panel=""])'))return;
    if(e.key==='Escape'&&pendingKeyPlacement){pendingKeyPlacement=null;return;}
    if(e.key==='Escape'&&document.getElementById('architectContextMenu')){closeArchitectContextMenu();return;}
    if(e.key==='Escape'&&typeof architectEyedropper!=='undefined'&&architectEyedropper){architectEyedropper=false;document.getElementById('architectLibrarySelected').textContent='Conta-gotas cancelado.';return;}
    if(isMapTextInput(document.activeElement))return;
    if(state.mode==='gm'&&!e.ctrlKey&&!e.metaKey){
      if(e.key==='Tab'){e.preventDefault();if(!e.repeat)gmCycle();return;}
      if(e.key==='Enter'){e.preventDefault();gmConfirm();return;}
      if(e.key==='Escape'&&gmRosterPlacementId){e.preventDefault();setGmRosterPlacement();return;}
      if(e.key==='Escape'){e.preventDefault();if(gmCreatureAttack||gmCreatureOrder){gmCreatureAttack=null;gmCreatureOrder=null;refreshCreatureCombatControls();}else if(gmRestoreArmed)toggleGmRestore();else gmRelease();return;}
    }
    if(guestPage&&(e.ctrlKey||e.metaKey))return;
    if (e.ctrlKey || e.metaKey) {
      const k=e.key.toLowerCase();
      if(['z','y','c','v','s'].includes(k)) e.preventDefault();
      if(k==='z') { e.shiftKey ? redoEdit() : undoEdit(); return; }
      if(k==='y') { redoEdit(); return; }
      if(k==='c') { copySelectedObject(); return; }
      if(k==='v') { pasteSelectedObject(); return; }
      if(k==='s') { saveCurrentSceneToBank(); return; }
    }
    const binding=controlKey(e);
    if(guestPage&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();return;}
    if(binding===' '&&riddenDragon(activeActor())){e.preventDefault();return;}
    if(binding===' '&&guestPage){e.preventDefault();if(!e.repeat)guestCommand('jump');return;}
    if(binding===' ' && activeActor()) {
      e.preventDefault();
      const ent=activeActor();
      if(ent && ent.sceneId===state.activeSceneId) {
        if(actorIncapacitated(ent)||ent.sleepPose||ent.seatPose||liftRides.has(ent))return;
        let dx=(keys['d']||keys['arrowright']?1:0)-(keys['a']||keys['arrowleft']?1:0);
        let dy=(keys['s']||keys['arrowdown']?1:0)-(keys['w']||keys['arrowup']?1:0);
        if(!dx&&!dy) {dx=ent.facingX||0;dy=ent.facingY||1;}
        const before={x:ent.x,y:ent.y,floor:ent.floor};
        if(!correctLocalUnsupportedFloor(ent)&&!attemptJump(ent,dx,dy))tryJumpDownFromUnfinishedFloor(ent,dx,dy);
        queueMasterPosition(ent,before);
      }
      return;
    }
    if(e.key.startsWith('Arrow'))e.preventDefault();
    if(controlBindings.shift==='shift')keys.shift=e.shiftKey||binding==='shift';
    if(binding){pressedControls.set(e.code,binding);keys[binding]=true;e.preventDefault();}
    if(e.key.toLowerCase()==='r'&&!e.repeat&&!rotateArchitectSelection())state.rotation=(state.rotation+1)%4;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if(state.mode==='architect'){
        if(deleteArchitectSelection()){e.preventDefault();return;}
      }else if(state.mode==='gm'){
        if(gmRemoveEntityFromScene()){e.preventDefault();return;}
      }
      // O modo Jogador nunca exclui personagens.
    }
    if(binding==='e'&&!e.repeat)interactActiveActor();
  });

  window.addEventListener('keyup', e=>{
    releaseMapControl(e.code);
    if(controlBindings.shift==='shift')keys.shift=e.shiftKey;
  });
  document.addEventListener('focusin',event=>{
    if(isMapTextInput(event.target)||event.target.closest?.('dialog[open]:not(.market-dock)'))releaseMapKeys();
  });
  window.addEventListener('blur',interruptMapInput);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)interruptMapInput();
  });
  canvas.addEventListener('mouseleave',()=>{buildingPointer=null;tokenPointer=null;});
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'||!event.isPrimary||state.activeSceneId!==RIVER_RUINS)return;
    const rect=canvas.getBoundingClientRect();
    const {wx,wy}=screenToWorld(event.clientX-rect.left,event.clientY-rect.top);
    const clue=riverClueAt(wx,wy,{includeTrapBadges:true,touch:true});
    if(!clue)return;
    event.preventDefault();
    riverTouch={id:event.pointerId,x:event.clientX,y:event.clientY,wx:clue.x,wy:clue.y,actor:activeActor()};
  });
  const cancelRiverTouch=event=>{
    if(riverTouch?.id===event.pointerId)riverTouch=null;
  };
  canvas.addEventListener('pointermove',event=>{
    if(riverTouch?.id===event.pointerId&&Math.hypot(event.clientX-riverTouch.x,event.clientY-riverTouch.y)>10)
      riverTouch=null;
  });
  canvas.addEventListener('pointercancel',cancelRiverTouch);
  canvas.addEventListener('lostpointercapture',cancelRiverTouch);
  canvas.addEventListener('pointerup',event=>{
    if(riverTouch?.id!==event.pointerId)return;
    const {wx,wy,actor,x,y}=riverTouch;
    riverTouch=null;
    if(actor===activeActor()&&Math.hypot(event.clientX-x,event.clientY-y)<=10)
      investigateRiverClue(wx,wy,true);
  });
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest?.('#architectContextMenu'))closeArchitectContextMenu();
  });

  canvas.addEventListener('mousedown', e => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    lastMouse = { x: sx, y: sy };

    if(e.button===1||(e.button===0&&mapPanTool&&state.mode!=='player')){
      e.preventDefault();
      isPanning=true;
      return;
    }
    if (e.button === 2) {
      if(openHenMenu(sx,sy,e.clientX,e.clientY))return;
      const {wx,wy}=screenToWorld(sx,sy);
      const clue=riverClueAt(wx,wy,{includeTrapBadges:true});
      if(guestPage&&!clue){isPanning=true;return;}
      if(!clue){
        if(state.mode==='gm'&&openGmLockAt(sx,sy))return;
        if(openSceneLightMenu(sx,sy,e.clientX,e.clientY))return;
        if(state.mode!=='architect'&&openRestMapMenu(sx,sy,e.clientX,e.clientY))return;
        if(state.mode==='architect'&&openArchitectContextMenu(sx,sy,e.clientX,e.clientY)){
          isPanning=false;return;
        }
      }
      const actor=activeActor();
      swimRightClick=actor?{actor,sx,sy,moved:false}:null;
      isPanning=true;return;
    }

    const { wx, wy } = screenToWorld(sx, sy);

    if((state.mode==='gm'||state.mode==='architect')&&placePendingKey(wx,wy))return;
    if (state.mode === 'architect') {
      architectShiftHeld=e.shiftKey;
      architectCtrlHeld=e.ctrlKey||e.metaKey;
      if(typeof sampleArchitectColorAt==='function'&&sampleArchitectColorAt(wx,wy))return;
      beginEdit();
      isDragging = true;
      dragStart = null;
      applyArchitectAction(wx, wy, false);
    } else if (state.mode === 'gm') {
      if(handleCreatureAttackClick(wx,wy))return;
      if(gmRestoreArmed){restoreGmTargetAt(wx,wy);return;}
      if (gmRosterPlacementId && placeGmEntityAt(wx,wy)) return;
      const clicked = state.entities.find(ent =>
        ent.sceneId === state.activeSceneId && ent.floor === state.currentFloor && Math.hypot(ent.x - wx, ent.y - creatureHoverHeight(ent,performance.now()) - wy) < (ent.creature?Math.max(12,creatureMapWidth(ent)/2):28)
      );
      if (clicked) {
        gmPreviewId = clicked.id;
        refreshGmFocus();
        beginEdit();draggingEntity = clicked;
      }else if(activeActor()&&!worldAction)startFurnitureDrag(activeActor(),wx,wy);
    } else if (activeActor()) {
      const ent = activeActor();
      if (!ent || ent.sceneId !== state.activeSceneId) return;
      const floor=getScene().floors[ent.floor];
      if(worldAction==='dragonBite'){
        const target=targetCreatureAt(ent,wx,wy);
        if(!target)return;
        selectCombatCreature(ent,target);
        chooseWorldAction('dragonBite');
        requestDragonRiding('bite');
        return;
      }
      if(guestPage){
        if(worldAction&&worldAction!=='shoot'){guestCommand(worldAction,{x:wx,y:wy});return;}
        const target=targetCreatureAt(ent,wx,wy,{attack:worldAction==='shoot',allowUnarmed:cloudCampaignEnabled||cloudPractice});
        if(target){
          selectCombatCreature(ent,target);
          if(worldAction==='shoot')guestCommand('shoot',{target:target.id});
        }else guestCommand('interact');
        return;
      }
      if(worldAction){
        if(actorIncapacitated(ent)||ent.sleepPose||ent.seatPose||liftRides.has(ent))return;
        if(worldAction==='push')pushMapTarget(ent,floor,wx,wy);
        else if(worldAction==='dig'||worldAction==='trim')digGround(ent,floor,wx,wy);
        else inspectOrDamage(ent,floor,wx,wy);
        return;
      }
      const creature=targetCreatureAt(ent,wx,wy);
      if(creature){selectCombatCreature(ent,creature);return;}
      combatTarget=null;
      if(startFurnitureDrag(ent,wx,wy))return;
      interactNearby(ent,floor.props.find(p=>REST_SEATS[p.type]&&seatBlocksPoint(p,wx,wy,0)));
    }
  });

  window.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    tokenPointer=e.target===canvas?{x:sx,y:sy}:null;

    if (isPanning) {
      if(swimRightClick&&!swimRightClick.moved){
        if(Math.hypot(sx-swimRightClick.sx,sy-swimRightClick.sy)<5)return;
        swimRightClick.moved=true;
      }
      cameraFollowsActor = false;
      state.camera.x += sx - lastMouse.x;
      state.camera.y += sy - lastMouse.y;
      lastMouse = { x: sx, y: sy };
      return;
    }

    const { wx, wy } = screenToWorld(sx, sy);
    buildingPointer={x:wx,y:wy};
    if (isDragging && state.mode === 'architect') {
      architectShiftHeld=e.shiftKey;
      architectCtrlHeld=e.ctrlKey||e.metaKey;
      applyArchitectAction(wx, wy, true);
    } else if (draggingProp && activeActor()) {
      const {ent,item,offsetX,offsetY}=draggingProp;
      const dx=wx-ent.x,dy=wy-ent.y,dist=Math.hypot(dx,dy);
      const factor=dist>105?105/dist:1;
      const x=ent.x+dx*factor+offsetX,y=ent.y+dy*factor+offsetY;
      const floor=getScene().floors[ent.floor];
      const cx=item.mat==='carpet'?item.w/2:0,cy=item.mat==='carpet'?item.h/2:0;
      if(!crossesWall(floor,item.x+cx,item.y+cy,x+cx,y+cy)&&
         (item.type==='log'||walkableFloor(floor,x+cx,y+cy))){
        item.x=x;
        item.y=y;
      }
    } else if (draggingEntity && state.mode === 'gm') {
      if(Math.hypot(draggingEntity.x-wx,draggingEntity.y-wy)>.1)markEntityWalking(draggingEntity,130);
      const before={x:draggingEntity.x,y:draggingEntity.y,floor:draggingEntity.floor};
      draggingEntity.x = wx;
      draggingEntity.y = wy;
      queueMasterPosition(draggingEntity,before);
    }
    lastMouse = { x: sx, y: sy };
  });

  window.addEventListener('mouseup', e => {
    const rect = canvas.getBoundingClientRect();
    const { wx, wy } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    if(e.button===2&&swimRightClick){
      const pending=swimRightClick;
      swimRightClick=null;
      if(!pending.moved&&pending.actor===activeActor()){
        const clue=riverClueAt(wx,wy,{includeTrapBadges:true});
        if(clue)investigateRiverClue(clue.x,clue.y);
        else trySwimmingTest(pending.actor,{x:wx,y:wy});
      }
    }
    if (isDragging && state.mode === 'architect') {
      architectShiftHeld=e.shiftKey;
      architectCtrlHeld=e.ctrlKey||e.metaKey;
      finalizeArchitectDrag(wx, wy, e.shiftKey);
    }
    finishEdit();
    finishPointerGesture();
  });

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const prior=state.camera.zoom, next=Math.max(Math.min(.45,prior),Math.min(2.2,prior*factor));
    const rect=canvas.getBoundingClientRect(),sx=e.clientX-rect.left,sy=e.clientY-rect.top;
    const wx=(sx-state.camera.x)/prior,wy=(sy-state.camera.y)/prior;
    state.camera.zoom=next;
    if(cameraFollowsActor)followCamera();else{state.camera.x=sx-wx*next;state.camera.y=sy-wy*next;}
  }, { passive: false });
}

// LOOP E RENDERIZAÇÃO
let animTick = 0;
let lastFrameTime = null;
const WALK_SPEED = 4 * MAP_UNITS_PER_METER;
const SPRINT_SPEED = 224;
const MAX_MOVEMENT_STEP = 4;

function gameLoop(now) {
  const elapsed = lastFrameTime===null ? 1/60 : Math.min(.15,(now-lastFrameTime)/1000);
  lastFrameTime = now;
  animTick += 0.03;
  if(!guestPage||cloudPractice&&!cloudPracticeSwitching)advanceMapDaylight(elapsed);
  updateSergioHen(elapsed);
  updateExposures(elapsed);
  updateSimulation(elapsed);
  const wallTime=Date.now();
  updateVaelkorHazards(wallTime,elapsed);
  updateCalicoRescue(wallTime,elapsed);
  updateCalicoObjective(now);
  if(!guestPage||cloudPractice&&!cloudPracticeSwitching){updateSkeletonAutonomy();updateCreatureAutonomy(elapsed);}
  followCamera();
  render();
  requestAnimationFrame(gameLoop);
}

function updateSimulation(elapsed) {
  if(guestPage){tickCloudCampaignMovement(elapsed);return;}
  if(document.querySelector('#characterEditor[open], #characterD100Sheet[open]'))return;
  state.entities.forEach(ent => {
    if (ent.speechTimer > 0) {
      ent.speechTimer--;
      if (ent.speechTimer <= 0) ent.speech = '';
    }
  });

  const ent = activeActor();
  if(state.mode!=='architect'){
    for(const other of state.entities){
      if(other!==ent&&other.hp>0&&other.sceneId===state.activeSceneId&&other.seatPose)tickActorFatigue(other,elapsed,false,false);
    }
  }
  if(!ent&&state.mode!=='player'){
    const dx=Number(Boolean(keys.d||keys.arrowright))-Number(Boolean(keys.a||keys.arrowleft));
    const dy=Number(Boolean(keys.s||keys.arrowdown))-Number(Boolean(keys.w||keys.arrowup));
    const length=Math.hypot(dx,dy);
    if(length&&!isPanning){
      state.camera.x-=dx/length*elapsed*420;
      state.camera.y-=dy/length*elapsed*420;
    }
  }
  if (ent) {
    if(ent.hp<=0&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].some(key=>keys[key])){
      const notice=document.getElementById('worldActionStatus');
      if(state.mode==='player')notice.textContent=translateSiteText('Personagem caído. O Mestre pode restaurar seus PV.');
    }
    const before={x:ent.x,y:ent.y,floor:ent.floor};
    stepControlledActor(ent,elapsed,keys);
    queueMasterPosition(ent,before);
  }
}
function stepControlledActor(ent,elapsed,input,sameFloorOnly=false,mountInput=false){
    if(!mountInput&&dragonRider(ent))return;
    const dragon=riddenDragon(ent);
    if(dragon&&!actorIncapacitated(ent)){
      stepControlledActor(dragon,elapsed,input,true,true);
      copyDragonPosition(dragon,ent);
      if(state.mode==='player'&&!isPanning)cameraFollowsActor=true;
      return;
    }
    if (ent.hp>0&&ent.sceneId === state.activeSceneId&&!actorIncapacitated(ent)&&!creatureIsRooted(ent)) {
      if(!guestPage&&!dragonRider(ent)&&correctLocalUnsupportedFloor(ent))return;
      // 攀爬期间锁定水平输入，动画逐帧运行，完成时才进入相邻楼层。
      if(!sameFloorOnly&&advanceStairClimb(ent))return;
      if(!sameFloorOnly&&trackHoverLift(ent))return;
      let dx = 0, dy = 0;
      if (input['w'] || input['arrowup']) dy -= 1;
      if (input['s'] || input['arrowdown']) dy += 1;
      if (input['a'] || input['arrowleft']) dx -= 1;
      if (input['d'] || input['arrowright']) dx += 1;

      if (dx !== 0 || dy !== 0) {
        if(ent.sleepPose){awakenEntity(ent);return;}
        if(ent.seatPose){standFromSeat(ent);return;}
        const len = Math.hypot(dx, dy);
        ent.facingX=dx/len; ent.facingY=dy/len;
        if(state.mode==='player'&&!isPanning)cameraFollowsActor=true;
        const floor=getScene().floors[ent.floor];
        const flying=creatureIsFlying(ent);
        const {grass,water:depth}=flying?{grass:null,water:null}:terrainFootingAt(floor,ent.x,ent.y);
        const sprinting=!depth&&input.shift&&actorCanSprint(ent);
        if(input.shift&&!depth&&!sprinting&&ent===getSelectedEntity()&&!playerHostView)document.getElementById('worldActionStatus').textContent=exertionMessage(ent);
        const travelSpeed=sprinting?SPRINT_SPEED:WALK_SPEED;
        const footing=flying?1:groundFootingSpeedFactor(ent,grass,depth);
        const distance = travelSpeed*actorSpeedFactor(ent)*elapsed*footing;
        const steps = Math.max(1, Math.ceil(distance / MAX_MOVEMENT_STEP));
        const vx = ent.facingX * distance / steps;
        const vy = ent.facingY * distance / steps;
        const beforeX=ent.x,beforeY=ent.y;
        const checkRiverTrap=!flying&&ent.sceneId===RIVER_RUINS;
        for(let step=0;step<steps;step++){
          const x=ent.x,y=ent.y;
          if(!flying&&!sameFloorOnly&&tryWalkingStair(ent,ent.facingX,ent.facingY))break;
          if(vx&&canWalkStep(ent,ent.x+vx,ent.y))ent.x+=vx;
          if(vy&&canWalkStep(ent,ent.x,ent.y+vy))ent.y+=vy;
          if(checkRiverTrap&&(x!==ent.x||y!==ent.y)&&triggerRiverTrap(ent,floor))break;
        }
        const moved=ent.x!==beforeX||ent.y!==beforeY||recoverBlockedWalkingStart(ent);
        if(moved){ent.stepRunning=Boolean(sprinting);markEntityWalking(ent,130);}
        tickActorFatigue(ent,elapsed,moved,sprinting);
      }else tickActorFatigue(ent,elapsed,false,false);
    }
}

let roofViewFloors=null;

function render() {
  const sc = getScene();
  hoveredToken=null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Renderizar conforme a altura física, não conforme o índice no array.
  // Isso preserva os níveis antigos e permite subterrâneos anexados ao fim da lista.
  ensureStructureStoreys(sc);
  renderedRoofCovers.length=0;
  visibleChimneys=findChimneys(sc);
  chimneyScene=sc;
  const currentLevel=floorLevel(sc,state.currentFloor);
  const interior=viewerCave(sc.floors[state.currentFloor],state.currentFloor);
  const visible=sc.floors.map((floor,i)=>({i,level:floor.level}))
    .filter(item=>item.level<=currentLevel)
    .sort((a,b)=>a.level-b.level);
  // All world roof draws share this guard, including terrain and projected storeys.
  roofViewFloors=state.mode==='architect'?null:visible
    .filter(entry=>entry.level>=currentLevel-1)
    .map(entry=>sc.floors[entry.i]);
  // Every roof drawn for the same viewer can share these rays within the frame.
  exteriorSightByFloor=new Map();
  try {
    renderMapSurfaces(sc,visible,currentLevel,interior);
  } finally {
    roofViewFloors=null;
    exteriorSightByFloor=null;
  }
  drawVaelkorFacility(sc);
  drawCalicoSanctuary(sc);
  drawSceneWeather(sc,interior);
  drawMapOverlays(sc,interior);
  hoveredFurnitureClock();
  drawHoveredTokenName();
}

function renderMapSurfaces(sc,visible,currentLevel,interior){
  for(const entry of visible){
    const f=entry.i,isBelow=f!==state.currentFloor;
    if(interior&&isBelow)continue;
    const depthDiff=currentLevel-entry.level;
    ctx.save();
    ctx.translate(state.camera.x,state.camera.y);
    ctx.scale(state.camera.zoom,state.camera.zoom);
    // Os pisos inferiores e suas paredes projetadas usam as mesmas coordenadas.
    // A sombra distingue a profundidade sem deslocar as bordas do piso.
    if(interior)clipCaveInterior(sc.floors[f],interior);
    if(isBelow&&!clipLowerFloorUnderSlabs(sc,f)){ctx.restore();continue;}
    drawFloorLayer(sc,f,isBelow,interior);
    if(isBelow){
      ctx.fillStyle='rgba(14,20,32,'+Math.min(.36,depthDiff*.2)+')';
      ctx.fillRect(-2000,-2000,6000,6000);
    }
    ctx.restore();
  }

  if (previewRect && state.mode === 'architect') {
    ctx.save();
    ctx.translate(state.camera.x, state.camera.y);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    if(previewRect.curve){
      ctx.lineWidth=state.wallWidth||16;ctx.strokeStyle='#f5c373';ctx.lineCap='round';
      cavePath(previewRect.curve);ctx.stroke();
    }else if(previewRect.caveBrush){
      drawCaveBrushPreview(previewRect.caveBrush);
    }else if(previewRect.cave){
      ctx.globalAlpha=.64;drawCaveBase(previewRect.cave);
    }else if(previewRect.caveWall){
      ctx.strokeStyle=getTerrainPattern(ctx,'caveStone');ctx.lineWidth=state.wallWidth||16;
      ctx.lineCap='round';ctx.lineJoin='round';cavePath(previewRect.caveWall);ctx.stroke();
    }else if(previewRect.building){
      ctx.globalAlpha=.55;
      drawBuildingBase(previewRect.building,null,true);
    } else if (previewRect.wallPreview) {
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(previewRect.wallPreview.x1, previewRect.wallPreview.y1);
      ctx.lineTo(previewRect.wallPreview.x2, previewRect.wallPreview.y2);
      ctx.stroke();
    } else {
      ctx.globalAlpha = 0.6;
      drawTexturedArea(previewRect.x, previewRect.y, previewRect.w, previewRect.h, previewRect.mat, null, previewRect.tile,null,null,0,previewRect.water);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(previewRect.x, previewRect.y, previewRect.w, previewRect.h);
    }
    ctx.restore();
  }

  if(!interior)drawExternalBuildingTop();
}

function drawMapOverlays(sc,interior){
  const lighting=daylightLighting();
  if(lighting.warm){
    ctx.fillStyle=lighting.evening?`rgba(212,132,125,${lighting.warm})`:`rgba(250,166,93,${lighting.warm})`;
    ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  drawNightLighting(sc.floors[state.currentFloor],interior,lighting.dark);
  drawIndoorSightMask(sc.floors[state.currentFloor],interior);
  drawArchitectSelectionHUD();
  drawArchitectMapGuides();
  const actor=activeActor();
  if(actor?.stairTransitionAt){
    const elapsed=performance.now()-actor.stairTransitionAt;
    if(elapsed<420){
      ctx.fillStyle='rgba(11,17,26,'+(0.66*(1-elapsed/420))+')';
      ctx.fillRect(0,0,canvas.width,canvas.height);
    }else delete actor.stairTransitionAt;
  }
}

async function startMesaGame(){
 if(!await authorizeMesaEntry())return;
 if(!guestPage)document.body.classList.remove('mesa-auth-pending');
 initVisualCatalog();
 initMesaImports();
 initTerrainFinishes();
 initPlantCatalog();
 initGeologyCatalog();
 initSceneryCatalog();
 initVerticalWorld();
 initTerrainTools();
 await recoverMesaBankOnStartup();
 init();
 initGameSound();
}
startMesaGame();
