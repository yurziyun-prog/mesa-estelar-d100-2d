// The GM browser owns the campaign and runs every action.
const mesaPageParams=new URLSearchParams(location.search);
const guestPage=mesaPageParams.has('jogador');
const mesaPreviewActor=guestPage?mesaPageParams.get('previa'):null;
const mesaLiveActor=guestPage&&!mesaPreviewActor?mesaPageParams.get('aoVivo'):null;
const personalWorkshop=!guestPage&&mesaPageParams.has('oficina');
const workshopPreview=personalWorkshop&&mesaPageParams.get('oficina')==='ver';
let mesaLocalBankKey=personalWorkshop?'mesa_oficina_pessoal_v1':'rpg_vtt_aligned_v8';
const playerClientId=crypto.randomUUID();
const playerControls=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'];
const playerGrants=new Map(),playerPeers=new Map();
let hostingPlayers=false,guestToken=null,guestActorId=null,guestLastUpdate=0,guestRequest=null;
let guestCommunicationContacts=[];
let playerSaveTime=0,playerDirty=false,playerHostView=null;
function sessionLabel(pt,zh){return siteLanguage==='zh-CN'?zh:pt;}
function sessionStatus(message){
 for(const id of ['playerSessionStatus','playerSessionLoginStatus'])document.getElementById(id).textContent=message;
}
async function passwordDigest(password){
 const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(password));
 return Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('');
}
function playerLink(){
 const url=new URL(location.href);
 url.search='';url.hash='';url.searchParams.set('jogador','1');return url;
}
function openPlayerSessionHost(){
 if(state.mode!=='gm')return;
 if(cloudCampaignEnabled){openCloudCampaignHost();return;}
 if(!hostingPlayers){
  try{startNetworkHost();hostingPlayers=true;}catch(error){alert(error.message);return;}
 }
 const dialog=document.getElementById('playerSessionHost');
 const select=dialog.querySelector('select');
 select.replaceChildren(...state.entities.filter(ent=>ent.type==='pc'&&state.scenes[ent.sceneId]?.floors[ent.floor]).map(ent=>new Option(ent.name,ent.id)));
 dialog.querySelector('a').href=playerLink().href;
 dialog.querySelector('output').textContent='';
 dialog.showModal();
}
async function generatePlayerPassword(){
 if(state.mode!=='gm'||!hostingPlayers)return;
 const dialog=document.getElementById('playerSessionHost');
 const actor=state.entities.find(ent=>ent.id===dialog.querySelector('select').value&&ent.type==='pc');
 if(!actor)return;
 if(!hostPeerId){dialog.querySelector('output').textContent=sessionLabel('Conectando. Aguarde e tente novamente.','正在连接，请稍后重试。');return;}
 const password=Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
 for(const [key,id] of playerGrants)if(id===actor.id)playerGrants.delete(key);
 for(const [key,peer] of playerPeers)if(peer.actorId===actor.id){
  playerBus.postMessage({type:'revoked',to:key});playerPeers.delete(key);
 }
 playerGrants.set(await passwordDigest(password),actor.id);
 dialog.querySelector('output').textContent=hostPeerId+'.'+password;
}
async function guestLogin(form){
 if(cloudCampaignEnabled)return cloudCampaignGuestLogin(form);
 if(!guestPage||!playerBus||guestToken)return;
 const [host,password]=form.elements.password.value.trim().split('.');
 form.elements.password.value='';
 if(!/^[a-zA-Z0-9_-]{8,100}$/.test(host)||!/^[a-f0-9]{24}$/.test(password||'')){
  sessionStatus(sessionLabel('Gere uma nova senha no Mestre.','请在主持人页面生成新版密码。'));return;
 }
 guestRequest=crypto.randomUUID();
 const request=guestRequest;
 try{joinNetworkHost(host,await passwordDigest(password),request);}catch(error){sessionStatus(error.message);return;}
 sessionStatus(sessionLabel('Aguardando o Mestre…','正在连接主持人…'));
 setTimeout(()=>{
  if(!guestToken&&guestRequest===request)sessionStatus(sessionLabel('Sem resposta. Confira a senha e mantenha a aba do Mestre aberta.','未收到回应。请确认密码，并保持主持人页面打开。'));
 },12000);
}
function guestCommand(action,data={}){
 if(!guestPage)return false;
 if(cloudPracticeSwitching||cloudGuestMapPending())return true;
 if(cloudPractice){
  if(['buy','equip','light','armor-helmet','hen'].includes(action))return false;
  if(cloudWorldActions.has(action)||action==='jump'){
   performPlayerCommand({actorId:guestActorId,cloud:true,practice:true,keys},action,data);
  }
  return true;
 }
 if(mesaPreviewActor){
  if(['buy','equip','light','armor-helmet'].includes(action))return false;
  if(action==='jump')jumpCloudCampaignActor();
  if(action==='interact'&&!interactCloudCampaignStair())interactCloudDoor();
  return true;
 }
 if(cloudCampaignEnabled){
  if(action==='jump'){jumpCloudCampaignActor();return true;}
  if(action==='interact'&&!data.riding&&!data.loadout&&!nearbyExpeditionPassage(activeActor(),getScene())){
   if(interactCloudCampaignStair()||interactCloudDoor())return true;
   if(!data.riverTrap&&guestToken&&cloudCampaign.active&&!cloudCampaign.transition&&
      readCalicoGuidanceLocally(activeActor()))return true;
  }
  if(guestToken&&cloudWorldActions.has(action)){submitCloudWorldAction(action,data);return true;}
  if(guestToken&&action!=='input')worldNotice(sessionLabel('Esta ação ainda não está disponível na campanha online.','当前战役尚不支持这个动作。'));
  return true;
 }
 if(guestToken)playerBus.postMessage({type:'command',from:playerClientId,token:guestToken,action,data});
 return true;
}
function playerSnapshot(actor,{publicOnly=false,sceneId=actor.sceneId}={}){
 const ownScene=actor.sceneId===sceneId;
 const scene=structuredClone(state.scenes[sceneId]);
 for(const floor of scene.floors){
  for(const lock of [...floor.doors,...floor.chests]){
   if(lock.lockCode)lock.lockCode='●';
   if(lock.keyId)lock.keyId='●';
  }
  for(const chest of floor.chests)chest.loot=[];
 }
 const publicFields=['id','name','type','role','species','sex','sceneId','floor','x','y','hp','maxHp','attitude','color','appearance','creature','equipment','wearableColors','equipmentLights','armorHelmetOff','seatPose','sleepPose','sleepBed','speech','lastNpcSpeech','icon','facingX','facingY','stairClimb','stairClimbProgress','facilityPatrol','hen','coldCollapsed','fatigueCollapsed','dragonMountId'];
 const occupants=state.entities.filter(ent=>ent.sceneId===sceneId&&(ownScene||ent.id!==actor.id))
  .map(ent=>ent.id===actor.id?actor:ent);
 if(ownScene&&!occupants.includes(actor))occupants.push(actor);
 const entities=occupants.map(ent=>ent===actor&&!publicOnly?ent:{
  ...Object.fromEntries(publicFields.filter(field=>field in ent).map(field=>[field,ent[field]])),
  ...(ent.spawnedFrom==='river_ruins_guardian'?{spawnedFrom:ent.spawnedFrom}:{}),
  ...calicoResidentProgress(ent),
  ...(ent.creature?{publishedCreatureScale:creatureRenderScale(ent)}:{}),
  ...(ent.type==='npc'&&combatCreature(ent)?{attrs:ent.attrs??{FOR:10,DES:10,CON:10},
   hunger:ent.hunger??100,autoCreatureAttack:creatureAutonomyEnabled(ent)}:{})
 });
 return {scene,communicationContacts:publicOnly?[]:communicationContacts(actor),activeSceneId:sceneId,
  currentFloor:ownScene?actor.floor:0,entities,selectedEntityId:ownScene?actor.id:null,
  worldDay:state.worldDay,worldCalendarEpoch:state.worldCalendarEpoch,daylightMinute:state.daylightMinute,timeOfDay:state.timeOfDay};
}
function installPlayerSnapshot(message){
 const payload=message.snapshot;
 if(!payload||payload.selectedEntityId!==guestActorId||!payload.scene&&!guestLastUpdate)return;
 const prior=guestLastUpdate&&getSelectedEntity();
 const actor=payload.entities.find(ent=>ent.id===guestActorId);
 if(!actor)return;
 const sheetChanged=!prior||JSON.stringify([prior.hp,prior.hunger,prior.credits,prior.inventory,prior.hen?.packed,prior.equipment,prior.wearableColors,prior.equipmentLights,prior.armorHelmetOff,prior.unreadCommunications,prior.communications])!==
  JSON.stringify([actor.hp,actor.hunger,actor.credits,actor.inventory,actor.hen?.packed,actor.equipment,actor.wearableColors,actor.equipmentLights,actor.armorHelmetOff,actor.unreadCommunications,actor.communications]);
 const changedPlace=!prior||prior.sceneId!==actor.sceneId||prior.floor!==actor.floor;
 const contactsChanged=JSON.stringify(guestCommunicationContacts)!==JSON.stringify(payload.communicationContacts||[]);
 guestCommunicationContacts=payload.communicationContacts||[];
 if(payload.scene)state.scenes={[payload.activeSceneId]:payload.scene};
 for(const field of ['activeSceneId','currentFloor','entities','selectedEntityId','worldDay','worldCalendarEpoch','daylightMinute','timeOfDay'])state[field]=payload[field];
 if(combatTarget){
  const target=payload.entities.find(ent=>ent.id===combatTarget.target?.id);
  combatTarget=target?{actor,target}:null;
 }
 if(!guestLastUpdate){
  setMode('player');recenterView(true);
  document.body.classList.remove('mesa-auth-pending');
  document.getElementById('playerSessionLogin').close();
  const map=document.getElementById('mapCanvas');
  map.tabIndex=-1;
  map.focus({preventScroll:true});
 }else{
  if(changedPlace){updateFloorLabel();recenterView(true);}
  if(!changedPlace&&(actor.x!==prior.x||actor.y!==prior.y))markEntityWalking(actor,160);
  if(sheetChanged)updateUI();else{showFatigue(actor);refreshExertionStatus(actor);updateCharacterClock();}
  if(document.getElementById('characterMessages').open&&(sheetChanged||contactsChanged))renderCharacterMessages();
  if(document.getElementById('worldReminderDialog').open&&JSON.stringify(prior.worldReminders)!==JSON.stringify(actor.worldReminders)){
   reminderActor=actor;renderWorldReminders();
  }
  if(document.getElementById('characterMarket').open){
   marketActor=actor;
   if(sheetChanged)renderCharacterMarket();
  }
 }
 guestLastUpdate=Date.now();
 sessionStatus('');
}
function inActorSession(actor,action){
 const previous={mode:state.mode,selectedEntityId:state.selectedEntityId,activeSceneId:state.activeSceneId,currentFloor:state.currentFloor};
 const follow=cameraFollowsActor,center=cameraCentersActor;
 playerHostView=previous;
 try{
  Object.assign(state,{mode:'player',selectedEntityId:actor.id,activeSceneId:actor.sceneId,currentFloor:actor.floor});
  return action();
 }finally{
  Object.assign(state,previous);
  playerHostView=null;
  cameraFollowsActor=follow;cameraCentersActor=center;
 }
}
function performPlayerCommand(peer,action,data){
 const actor=state.entities.find(ent=>ent.id===peer.actorId&&ent.type==='pc'&&state.scenes[ent.sceneId]?.floors[ent.floor]);
 if(!actor)return false;
 if(action==='input'){
  peer.keys=Object.fromEntries(playerControls.map(key=>[key, data.keys?.[key]===true]));
  const now=performance.now();
  const elapsed=Math.min(.25,Math.max(0,(now-(peer.inputAt||now))/1000));
  peer.inputAt=now;
  if(elapsed){
   const previous=[actor.x,actor.y,actor.floor,actor.fatigue];
   inActorSession(actor,()=>stepControlledActor(actor,elapsed,peer.keys));
   if(previous[0]!==actor.x||previous[1]!==actor.y||previous[2]!==actor.floor||previous[3]!==actor.fatigue)playerDirty=true;
  }
  publishPlayerState(performance.now());
  return true;
 }
 if(['message','message-read','light','armor-helmet','reminder'].includes(action)){
  inActorSession(actor,()=>{
   if(action==='message')deliverCharacterMessage(actor,data);
   if(action==='message-read')markCharacterMessagesRead(actor);
   if(action==='light'&&['head','wrist','hand','leftHand'].includes(data.slot))toggleEquipmentLight(actor,data.slot);
   if(action==='armor-helmet'&&typeof data.attach==='boolean')setArmorHelmet(actor,data.attach);
   if(action==='reminder')changeWorldReminder(actor,data);
  });
  sendPlayerSnapshot(peer,actor);
  if(document.getElementById('gmCommunications').open)renderGmCommunications();
  updateUI();
  return true;
 }
 if(!['buy','interact','equip','shoot','push','inspect','trim','dig','jump','hen'].includes(action)||actor.hp<=0&&action!=='buy')return false;
 if(actorIncapacitated(actor)){if(!peer.cloud)playerBus.postMessage({type:'notice',to:peer.client,text:exertionMessage(actor)});return false;}
 const notice=document.getElementById('worldActionStatus');
 const previousNotice=notice.textContent;
 const captureNotice=action==='shoot'||action==='interact'||action==='inspect'&&(actor.sceneId===RIVER_RUINS||data.riverNorth);
 let result;
 const perform=()=>{
  const floor=getScene().floors[actor.floor];
  if(action==='inspect'&&typeof data.riverNorth==='string'){
   if(actor.sleepPose)peer.riverChartAnswer='resting';
   else peer.riverChartAnswer=orientRiverChart(actor,data.riverNorth)?'accepted':'wrong-direction';
   const feedback=riverChartAnswerNotice(peer.riverChartAnswer);
   if(feedback)worldNotice(feedback);
   return;
  }
  if(action==='hen')henAction(actor,data.operation,data.food);
  if(action==='buy'&&typeof data.id==='string')result=buyCharacterMarketItem(data.id,actor);
  if(action==='interact'&&typeof data.riding==='string'){performDragonRiding(actor,data.riding,data.target);return;}
  if(action==='interact'&&actor.sleepPose)awakenEntity(actor);
  else if(action==='interact'&&!actor.seatPose){
   // An explicit false means the shared scene did not change.
   peer.sceneUnchanged=interactNearby(actor,null,true,peer.doorChanged)===false;
  }
  if(action==='interact'&&actor.seatPose)standFromSeat(actor);
  if(action==='equip'&&typeof data.name==='string'&&['equip','remove','use'].includes(data.operation)){
   const from=data.fromSlot&&actor.equipment?.[data.fromSlot]===data.name?data.fromSlot:null;
   characterItemAction(actor,data.name,data.operation,data.slot,from);
  }
  if(!actor.sleepPose&&!actor.seatPose&&!liftRides.has(actor)){
   if(action==='jump'&&!riddenDragon(actor)){
    const dx=Number(Boolean(peer.keys.d||peer.keys.arrowright))-Number(Boolean(peer.keys.a||peer.keys.arrowleft));
    const dy=Number(Boolean(peer.keys.s||peer.keys.arrowdown))-Number(Boolean(peer.keys.w||peer.keys.arrowup));
    if(!attemptJump(actor,dx||(!dy?actor.facingX||0:0),dy||(!dx?actor.facingY||1:0)))tryJumpDownFromUnfinishedFloor(actor,dx,dy);
   }
   if(Number.isFinite(data.x)&&Number.isFinite(data.y)){
    if(action==='push')pushMapTarget(actor,floor,data.x,data.y);
    if(action==='inspect'){
     peer.riverInvestigation=investigateRiverClue(data.x,data.y,false,result=>{peer.riverClueRoll=result;});
     if(!peer.riverInvestigation)inspectOrDamage(actor,floor,data.x,data.y,'inspect');
    }
    if(action==='trim'||action==='dig')digGround(actor,floor,data.x,data.y,action);
   }
  }
  if(action==='shoot'&&!actor.sleepPose&&!actor.seatPose&&!liftRides.has(actor)){
   const target=state.entities.find(ent=>ent.id===data.target&&ent!==actor&&ent.type!=='pc'&&
     ent.sceneId===actor.sceneId&&combatCreature(ent));
   if(target)attackMapCreature(actor,floor,target,{allowUnarmed:Boolean(peer.cloud)});
   else worldNotice(sessionLabel('Alvo indisponível neste cenário.','该目标在当前场景中不可用。'));
  }
 };
 // Practice already uses the local player view. Restoring a host view here
 // would undo camera and floor changes made by interactions such as stairs.
 let text;
 try{
  if(captureNotice)notice.textContent='';
  if(peer.practice)perform();
  else inActorSession(actor,perform);
  text=action==='buy'?(result?sessionLabel('Compra salva.','购买已保存。'):sessionLabel('Compra não concluída.','购买未完成。')):
    captureNotice||notice.textContent!==previousNotice?notice.textContent:'';
 }finally{notice.textContent=previousNotice;}
 if(peer.cloud){peer.notice=text;if(peer.practice&&text)worldNotice(text);if(action!=='inspect')updateUI();return true;}
 if(text)playerBus.postMessage({type:'notice',to:peer.client,text});
 playerDirty=true;
 sendPlayerSnapshot(peer,actor);
 updateUI();
 return true;
}
async function receivePlayerSession(event){
 const m=event.data;if(!m||typeof m!=='object')return;
 if(guestPage){
  if(m.to!==playerClientId)return;
  if(m.type==='accepted'&&m.request===guestRequest&&!guestToken){
   guestToken=m.token;guestActorId=m.actorId;installPlayerSnapshot(m);
  }else if(m.type==='state'&&guestToken&&m.token===guestToken)installPlayerSnapshot(m);
  else if(m.type==='notice'&&guestToken){
   document.getElementById('worldActionStatus').textContent=m.text;
   if(document.getElementById('characterMarket').open)document.getElementById('marketStatus').textContent=m.text;
  }
  else if(m.type==='denied'){sessionStatus(sessionLabel('Senha inválida.','角色密码无效。'));guestRequest=null;}
  else if(m.type==='revoked'){
   guestToken=null;guestActorId=null;guestLastUpdate=0;
   sessionStatus(sessionLabel('Senha revogada pelo Mestre.','主持人已撤销此密码。'));
   document.getElementById('playerSessionLogin').showModal();
  }
  return;
 }
 if(!hostingPlayers)return;
 if(m.type==='join'&&typeof m.proof==='string'&&/^[a-f0-9]{64}$/.test(m.proof)&&typeof m.from==='string'){
  const id=playerGrants.get(m.proof);
  const actor=state.entities.find(ent=>ent.id===id&&ent.type==='pc'&&state.scenes[ent.sceneId]?.floors[ent.floor]);
  if(!actor){playerBus.postMessage({type:'denied',to:m.from});return;}
  for(const [key,peer] of playerPeers)if(key!==m.from&&peer.actorId===id){
   playerBus.postMessage({type:'revoked',to:key});playerPeers.delete(key);
  }
  const token=crypto.randomUUID();
  playerPeers.set(m.from,{actorId:id,token,client:m.from,keys:{},inputAt:0,lastAction:0});
  sendPlayerSnapshot(playerPeers.get(m.from),actor,m.request);
 }else if(m.type==='command'){
  const peer=playerPeers.get(m.from);
  if(!peer||peer.token!==m.token||!m.data||typeof m.data!=='object')return;
  const now=performance.now();
  if(m.action!=='input'&&now-peer.lastAction<100)return;
  if(m.action!=='input')peer.lastAction=now;
  performPlayerCommand(peer,m.action,m.data);
 }
}
function sendPlayerSnapshot(peer,actor,request){
 const snapshot=playerSnapshot(actor),scene=JSON.stringify(snapshot.scene);
 if(!request&&scene===peer.lastScene)delete snapshot.scene;
 peer.lastScene=scene;
 playerBus.postMessage({type:request?'accepted':'state',to:peer.client,token:peer.token,request,actorId:actor.id,snapshot});
}
function tickPlayerSession(){
 if(cloudCampaignEnabled){
  if(guestPage){tickCloudPracticePresence();return;}
  tickCloudCampaignEnvironment();
  tickCloudMasterPositions();
  tickCloudLiveScene();
 }
 if(guestPage){
  if(guestToken)guestCommand('input',{keys:Object.fromEntries(playerControls.map(key=>[key,Boolean(keys[key]&&!document.querySelector('dialog[open]'))]))});
  if(guestLastUpdate&&Date.now()-guestLastUpdate>10000)sessionStatus(sessionLabel('Aba do Mestre desconectada.','主持人页面已断开。'));
  return;
 }
 if(hostingPlayers)publishPlayerState(performance.now());
}
function publishPlayerState(now){
 for(const [client,peer] of playerPeers){
  const actor=state.entities.find(ent=>ent.id===peer.actorId&&ent.type==='pc'&&state.scenes[ent.sceneId]?.floors[ent.floor]);
  if(!actor){playerBus.postMessage({type:'revoked',to:client});playerPeers.delete(client);continue;}
  if(now-(peer.lastSnapshot||0)>=90){
   peer.lastSnapshot=now;
   sendPlayerSnapshot(peer,actor);
  }
 }
 if(playerDirty&&now-playerSaveTime>750){
  playerSaveTime=now;
  playerDirty=!saveBank(true);
 }
}
function initCompactMapPanels(){
 const narrow=window.matchMedia('(max-width: 960px)');
 const buttons=[...document.querySelectorAll('#compactPlayerPanels [aria-controls$="Sidebar"]')];
 const workspace=document.querySelector('.workspace');
 const topToggle=document.getElementById('compactTopToggle');
 const topControls=document.getElementById('mapTopControls');
 const feedback=document.getElementById('compactPlayerFeedback');
 const notices=(guestPage?['playerSessionStatus','worldActionStatus','cloudActionStatus']:[]).map(id=>{
  const node=document.getElementById(id);
  return {node,parent:node.parentElement};
 });
 function showTopControls(open){
  topToggle.setAttribute('aria-expanded',String(open));
  topControls.classList.toggle('compact-controls-open',open);
 }
 function showPanel(id){
  workspace.dataset.openPlayerPanel=id;
  for(const button of buttons)button.setAttribute('aria-expanded',String(button.getAttribute('aria-controls')===id));
  if(id){
   showTopControls(false);
   releaseMapKeys();
   document.getElementById(id).focus({preventScroll:true});
  }
 }
 function syncLayout(){
  showPanel('');
  showTopControls(false);
  for(const {node,parent} of notices)(narrow.matches?feedback:parent).append(node);
 }
 for(const button of buttons)button.addEventListener('click',()=>{
  const id=button.getAttribute('aria-controls');
  showPanel(workspace.dataset.openPlayerPanel===id?'':id);
 });
 const returnToMap=()=>{
  showPanel('');
  canvas.focus({preventScroll:true});
 };
 topToggle.addEventListener('click',()=>{
  const open=topToggle.getAttribute('aria-expanded')!=='true';
  if(open)showPanel('');
  showTopControls(open);
 });
 document.querySelector('.mode-switch').addEventListener('click',event=>{
  if(!event.target.closest('button[data-mode]'))return;
  showPanel('');
  showTopControls(false);
 });
 document.getElementById('compactPanelBackdrop').addEventListener('click',returnToMap);
 workspace.addEventListener('click',event=>{
  if(!workspace.dataset.openPlayerPanel)return;
  const button=event.target.closest('button');
  if(button?.matches('[data-world-action]')||
     button?.id==='gmRosterPlace'&&gmRosterPlacementId||
     button?.matches('#gmRestoreTool[aria-pressed="true"],#gmCreatureAttack[aria-pressed="true"]'))returnToMap();
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||document.querySelector('dialog[open]'))return;
  const button=buttons.find(button=>button.getAttribute('aria-expanded')==='true')||
   (topToggle.getAttribute('aria-expanded')==='true'?topToggle:null);
  if(!button)return;
  showPanel('');
  showTopControls(false);
  button.focus();
  event.stopPropagation();
 });
 narrow.addEventListener('change',syncLayout);
 syncLayout();
 new ResizeObserver(resizeCanvas).observe(canvas.parentElement);
}
function initPlayerSession(){
 initCloudCampaign();
 if(guestPage){
  document.body.classList.add('guest-player');
  const login=document.getElementById('playerSessionLogin');
  login.addEventListener('cancel',event=>event.preventDefault());
  login.showModal();
 }
 initCompactMapPanels();
 if(guestPage||personalWorkshop&&!workshopPreview){
  document.getElementById('playerModeTabs').hidden=false;
  if(guestPage){
   const market=document.getElementById('playerMarketTab');
   market.addEventListener('click',event=>{event.preventDefault();openCharacterMarket();});
   if(mesaPreviewActor||mesaLiveActor)document.querySelector('.brand').textContent=mesaLiveActor?sessionLabel('Visão do jogador · ao vivo','玩家视角 · 联机'):sessionLabel('Prévia do Mestre','主持人预览');
  }
  document.getElementById(personalWorkshop?'personalWorkshopLink':'playerModeLink').setAttribute('aria-current','page');
 }
 if(guestPage&&!mesaPreviewActor&&!mesaLiveActor&&mesaPageParams.has('retomar')){
  cloudCampaignGuestLogin(document.querySelector('#playerSessionLogin form'),true);
 }
 if(mesaPreviewActor||mesaLiveActor)resumeMesaMasterPreview();
 if(personalWorkshop){
  document.body.classList.add('personal-workshop');
  document.querySelector('.brand').textContent=workshopPreview?
   sessionLabel('Visualização de oficina','查看玩家作品'):sessionLabel('Construção pessoal','个人建造区');
  document.body.classList.toggle('workshop-preview',workshopPreview);
 }
 initGameMusic();
 setInterval(tickPlayerSession,50);
 window.addEventListener('pagehide',()=>{
  if(guestPage&&guestToken)guestCommand('input',{keys:{}});
  if(!guestPage&&playerDirty)saveBank(true);
 });
}
