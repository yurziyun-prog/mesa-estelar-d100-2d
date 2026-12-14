let guestAppearanceKey=null;
const cloudKnownPositions=new Map();
const cloudCampaign={
 connection:null, id:null, actorId:null, unsubscribe:null, active:false,
 committed:null, pending:false, nextWrite:0, stopEnvironment:null, clock:null, transition:null, stairs:null, stopScene:null, environment:null
};
const cloudCampaignEnabled=Boolean(globalThis.mesa2dCampaignFirebase&&!personalWorkshop);
const cloudPositionFields=['x','y','facingX','facingY'];
const cloudHostLeaseMs=95000;
let cloudPractice=false;
let cloudPracticeSwitching=false;
let cloudGuestTravel=null;
let cloudHostSeenAt=0;
let cloudHostPresenceCheck=0;
const cloudPlayerPresenceInterval=15000;
const cloudPlayerActivityWindow=45000;
let cloudPlayerPresenceNext=0;
let cloudPlayerPresencePending=false;
let cloudBlockedMoveNotice='';
function campaignTimestamp(value){
 if(typeof value?.toMillis==='function')return value.toMillis();
 return Number.isFinite(value)?value:0;
}
function cloudHostIsOnline(data,now=Date.now()){
 const stamp=campaignTimestamp(data?.hostSeenAt||data?.sentAt);
 return Number.isFinite(stamp)&&now-stamp<cloudHostLeaseMs;
}
function tickCloudPracticePresence(){
 if(!cloudCampaign.active||mesaPreviewActor||mesaLiveActor||cloudPracticeSwitching||cloudGuestMapPending())return;
 const now=Date.now();
 if(now<cloudHostPresenceCheck)return;
 cloudHostPresenceCheck=now+2000;
 const offline=now-cloudHostSeenAt>=cloudHostLeaseMs;
 if(offline===cloudPractice)return;
 const {id,actorId}=cloudCampaign;
 cloudPracticeSwitching=true;
 connectCloudCampaign().then(async cloud=>{
  await loadCloudGuestActor(cloud,cloud.auth.currentUser,id,actorId,null,offline);
 }).catch(()=>{}).finally(()=>{cloudPracticeSwitching=false;});
}
function tickCloudPlayerPresence(actor){
 if(mesaPreviewActor||mesaLiveActor||cloudPractice||document.hidden||actor.hp<=0||
    actor.stairClimb||cloudCampaign.transition||cloudPlayerPresencePending||
    cloudCampaign.pending||actionPositionSending||!cloudWorldActionsReady)return;
 const now=performance.now();
 if(now<cloudPlayerPresenceNext)return;
 const {id,actorId}=cloudCampaign;
 if(!id||actorId!==actor.id)return;
 cloudPlayerPresenceNext=now+cloudPlayerPresenceInterval;
 cloudPlayerPresencePending=true;
 connectCloudCampaign().then(cloud=>{
  const ref=cloudCampaignRef(cloud,id,'positions',actorId);
  return cloud.store.runTransaction(cloud.db,async tx=>{
   const saved=(await tx.get(ref)).data();
   if(!saved||cloudCampaign.id!==id||cloudCampaign.actorId!==actorId||cloudPractice||cloudPracticeSwitching)return;
   // A revision without coordinates confirms presence without moving the pawn.
   tx.update(ref,{revision:saved.revision+1});
  });
 }).catch(()=>{}).finally(()=>{cloudPlayerPresencePending=false;});
}
function cloudCampaignText(pt,zh){return sessionLabel(pt,zh);}

function connectCloudCampaign(){
 if(!guestPage||mesaPreviewActor||mesaLiveActor)return connectMesaCloud().then(cloud=>({...cloud,store:cloud.storeSdk}));
 return connectCloudGuestAccount();
}
function connectCloudGuestAccount(){
 if(!cloudCampaign.connection)cloudCampaign.connection=Promise.all([
  import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
  import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
  import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
 ]).then(async ([appSdk,authSdk,store])=>{
  const app=appSdk.initializeApp(globalThis.mesa2dCampaignFirebase,'mesa-2d-campaign-guest');
  const auth=authSdk.getAuth(app);
  await auth.authStateReady();
  return {authSdk,auth,store,db:store.getFirestore(app)};
 }).catch(error=>{cloudCampaign.connection=null;throw error;});
 return cloudCampaign.connection;
}
function cloudCampaignRef(cloud,id,...path){
 return cloud.store.doc(cloud.db,'mesa2dCampaigns',id,...path);
}
const cloudMarketWallets=new Map();
let stopCloudMarket=null;
let stopCloudPrices=null;
let cloudMarketPrices={};
async function editCloudMarketItem(item,{buy,label,image}){
 if(!canManageMarket()||!cloudCampaign.id)throw Error('market-unpublished');
 const cloud=await connectCloudCampaign();
 const ref=cloudCampaignRef(cloud,cloudCampaign.id,'market','catalog');
 await cloud.store.updateDoc(ref,new cloud.store.FieldPath('prices',item.id),{
  name:item.nome,buy,sell:Math.floor(buy*.75),label,image
 });
}
async function giftCloudMarketItem(actor,item){
 if(!canManageMarket()||!cloudCampaign.id)throw Error('market-unpublished');
 const cloud=await connectCloudCampaign();
 const ref=cloudCampaignRef(cloud,cloudCampaign.id,'wallets',actor.id);
 await cloud.store.runTransaction(cloud.db,async transaction=>{
  const saved=(await transaction.get(ref)).data();
  if(!saved)throw Error('market-unpublished');
  const draft={...actor,inventory:actor.inventory.slice(),inventoryCells:actor.inventoryCells?.slice(),
   equipment:{...actor.equipment}};
  applyCloudMarketWallet(draft,saved,cloudMarketWallets.get(actor.id));
  if(!storeInBackpack(draft,item.nome)&&characterItems[item.nome]?.slot!=='pack')throw Error('inventory-full');
  transaction.update(ref,{items:{...saved.items,[item.nome]:(saved.items[item.nome]||0)+1},revision:saved.revision+1});
 });
}

function marketInventoryCounts(inventory){
 const counts=new Map();
 for(const name of inventory)counts.set(name,(counts.get(name)||0)+1);
 return Object.fromEntries(counts);
}
function applyCloudMarketWallet(actor,wallet,previous){
 if(previous?.revision>=wallet.revision)return;
 const remaining=new Map(Object.entries(wallet.items));
 if(previous){
  const local=marketInventoryCounts(actor.inventory);
  for(const [name,count] of Object.entries(local)){
   remaining.set(name,Math.max(0,count+(wallet.items[name]||0)-(previous.items[name]||0)));
  }
  for(const [name,count] of remaining){
   if(!Object.hasOwn(local,name))remaining.set(name,Math.max(0,count-(previous.items[name]||0)));
  }
 }
 const inventory=[];
 const cells=[];
 actor.inventory.forEach((name,index)=>{
  const count=remaining.get(name)||0;
  if(!count)return;
  inventory.push(name);
  cells.push(actor.inventoryCells?.[index]);
  remaining.set(name,count-1);
 });
 actor.inventory=inventory;
 actor.inventoryCells=cells;
 for(const [name,count] of remaining){
  for(let i=0;i<count;i++)if(!storeInBackpack(actor,name))actor.inventory.push(name);
 }
 actor.credits=wallet.credits;
 if(actor.equipment)for(const slot of Object.keys(actor.equipment)){
  if(!equippedInventoryIndices(actor).has(slot))delete actor.equipment[slot];
 }
}
function watchCloudMarket(cloud,id){
 stopCloudMarket?.();
 const {store,db}=cloud;
 stopCloudPrices?.();
 stopCloudPrices=store.onSnapshot(cloudCampaignRef(cloud,id,'market','catalog'),snapshot=>{
  cloudMarketPrices=snapshot.data()?.prices||{};
  if(document.getElementById('characterMarket').open)renderCharacterMarket();
 },()=>{});
 const ref=guestPage?cloudCampaignRef(cloud,id,'wallets',cloudCampaign.actorId):
  store.collection(db,'mesa2dCampaigns',id,'wallets');
 stopCloudMarket=store.onSnapshot(ref,snapshot=>{
  const docs=guestPage?(snapshot.exists()?[snapshot]:[]):
   snapshot.docChanges().filter(change=>change.type!=='removed').map(change=>change.doc);
  for(const doc of docs){
   const previous=cloudMarketWallets.get(doc.id);
   cloudMarketWallets.set(doc.id,doc.data());
   const actor=state.entities.find(ent=>ent.id===doc.id);
   if(actor)applyCloudMarketWallet(actor,doc.data(),!guestPage&&doc.data().actionNonce===state.cloudActionReceipts?.[actor.id]?.nonce?undefined:previous);
  }
  updateUI();
  if(document.getElementById('characterMarket').open)renderCharacterMarket();
 },()=>{});
}
async function tradeCloudMarketItem(actor,item,direction){
 const id=cloudCampaign.id;
 const cloud=await connectCloudCampaign();
 const ref=cloudCampaignRef(cloud,id,'wallets',actor.id);
 const {store,db}=cloud;
 const price=direction===1?marketItemPrice(item):marketResalePrice(item.nome);
 if(!Number.isInteger(price)||price<0||direction===-1&&price===0)throw Error('trade');
 const wallet=await store.runTransaction(db,async transaction=>{
  const saved=(await transaction.get(ref)).data();
  const draft={...actor,inventory:actor.inventory.slice(),inventoryCells:actor.inventoryCells?.slice(),
   equipment:{...actor.equipment}};
  if(!saved)throw Error('market-unpublished');
  applyCloudMarketWallet(draft,saved,cloudMarketWallets.get(actor.id));
  const count=saved.items[item.nome]||0;
  if(direction===1&&(saved.credits<price||
     !storeInBackpack(draft,item.nome)&&characterItems[item.nome]?.slot!=='pack'))throw Error('trade');
  if(direction===-1&&(!count||draft.inventory.filter(name=>name===item.nome).length<=[...equippedInventoryIndices(draft).values()]
     .filter(index=>draft.inventory[index]===item.nome).length))throw Error('trade');
  const next={credits:saved.credits-direction*price,items:{...saved.items,[item.nome]:count+direction},
   itemId:item.id,direction,revision:saved.revision+1};
  transaction.update(ref,next);
  return next;
 });
 if(cloudCampaign.id===id&&(cloudMarketWallets.get(actor.id)?.revision??-1)<=wallet.revision){
  const previous=cloudMarketWallets.get(actor.id);
  cloudMarketWallets.set(actor.id,wallet);
  applyCloudMarketWallet(actor,wallet,previous);
  updateUI();
 }
}
function cloudCampaignPosition(actor){
 return Object.fromEntries(cloudPositionFields.map(field=>[field,Number(actor[field])||0]));
}
function applyCloudCampaignPosition(actor,position){
 const moved=actor.x!==position.x||actor.y!==position.y;
 for(const field of cloudPositionFields)actor[field]=position[field];
 const dragon=riddenDragon(actor);
 if(dragon)copyDragonPosition(actor,dragon);
 if(moved){const walker=dragon||actor;walker.stepRunning=position.running===true;markEntityWalking(walker,1250);}
}
// Environment uses a small document separate from the published map geometry.
const cloudEnvironmentDoc='__ambiente__';
let cloudEnvironmentCheck=0;
let cloudEnvironmentLast=null;
let cloudEnvironmentWriting=false;
let cloudClockEdit=0;

function tickCloudCampaignEnvironment(){
 const now=performance.now();
 if(!cloudCampaignEnabled||guestPage||!cloudCampaign.id||
   cloudEnvironmentWriting||now<cloudEnvironmentCheck)return;
 cloudEnvironmentCheck=now+750;
 const id=cloudCampaign.id;
 const weather=Object.fromEntries(Object.entries(state.scenes).map(([sceneId,scene])=>[sceneId,scene.weather||null]));
 const automatic=state.daylightAuto!==false,rate=state.daylightRate||1;
 const music=Object.fromEntries(sceneMusic);
 const signature=JSON.stringify([weather,automatic,rate,state.worldCalendarEpoch,state.windStrength,cloudClockEdit,music]);
 const minute=worldClockStamp();
 const previous=cloudEnvironmentLast;
 if(previous?.id===id&&previous.signature===signature&&
   now-previous.sentAt<30000&&(!automatic||minute===previous.minute||now-previous.sentAt<12000))return;
 cloudEnvironmentWriting=true;
 connectCloudCampaign().then(cloud=>{
  if(cloud.auth.currentUser?.uid!==id||cloudCampaign.id!==id)return false;
  return cloud.store.setDoc(cloudCampaignRef(cloud,id,'scenes',cloudEnvironmentDoc),{
   weather,music,minute,automatic,rate,calendarEpoch:state.worldCalendarEpoch??DEFAULT_WORLD_DATE,
   windStrength:state.windStrength??.35,sentAt:cloud.store.serverTimestamp(),hostSeenAt:cloud.store.serverTimestamp()
  }).then(()=>true);
 }).then(written=>{
  if(written)cloudEnvironmentLast={id,signature,minute,sentAt:now};
 }).catch(()=>{
  cloudEnvironmentCheck=performance.now()+10000;
 }).finally(()=>{cloudEnvironmentWriting=false;});
}

function applyCloudCampaignClock(now=Date.now()){
 const clock=cloudCampaign.clock;
 if(!clock)return;
 const elapsed=clock.automatic?Math.max(0,now-clock.sentAt):0;
 const stamp=clock.minute+Math.floor(elapsed*clock.rate/1000);
 const day=Math.floor(stamp/DAY_MINUTES),minute=stamp-day*DAY_MINUTES;
 if(state.worldDay===day&&daylightMinute()===minute&&state.worldCalendarEpoch===clock.calendarEpoch)return;
 state.worldDay=day;
 state.worldCalendarEpoch=clock.calendarEpoch;
 setMapDaylight(minute,true);
}

function applyCloudCampaignWeather(scene,sceneId){
 const weather=cloudCampaign.environment;
 if(!scene||!Object.hasOwn(weather||{},sceneId))return;
 if(weather[sceneId])scene.weather=weather[sceneId];
 else delete scene.weather;
}
function watchCloudCampaignScene(cloud,id,sceneId,initialSnapshot){
 cloudCampaign.stopScene?.();
 let lastSnapshot=initialSnapshot,sequence=0,stopped=false;
 const ref=cloudCampaignRef(cloud,id,'scenes',sceneId);
 // Entry already loaded the scene from the server. Wait for confirmation before replacing it.
 const unsubscribe=cloud.store.onSnapshot(ref,{includeMetadataChanges:true},async document=>{
  if(stopped||document.metadata?.fromCache||!document.exists()||cloudCampaign.id!==id||state.activeSceneId!==sceneId)return;
  const data=document.data();
  cloudCampaign.stairs=data.stairs||null;
  if(data.snapshot===lastSnapshot)return;
  lastSnapshot=data.snapshot;
  const update=++sequence;
  try{
   const content=await readCloudSceneSnapshot(data,sceneId);
   if(stopped||update!==sequence||!cloudCampaign.active||cloudCampaign.id!==id||state.activeSceneId!==sceneId)return;
   const actor=activeActor();
   if(!actor||!content.scene?.floors[actor.floor])return;
   state.entities=hydrateCloudSceneActors(content.entities.filter(ent=>ent.id!==actor.id),
    sceneId,content.scene,actor.id).concat(actor);
   state.scenes[sceneId]=content.scene;
   applyCloudCampaignWeather(content.scene,sceneId);
   if(cloudCampaign.liveScene)applyCloudLiveScene(sceneId,cloudCampaign.liveScene);
   updateUI();
  }catch{lastSnapshot=null;}
 },()=>{});
 cloudCampaign.stopScene=()=>{stopped=true;unsubscribe();};
}
function watchCloudCampaignEnvironment(cloud,id){
 cloudCampaign.stopEnvironment?.();
 const ref=cloudCampaignRef(cloud,id,'scenes',cloudEnvironmentDoc);
 cloudCampaign.stopEnvironment=cloud.store.onSnapshot(ref,snapshot=>{
  if(cloudCampaign.id!==id||!snapshot.exists())return;
  const environment=snapshot.data();
  cloudHostSeenAt=campaignTimestamp(environment.hostSeenAt||environment.sentAt);
  if(cloudPractice){tickCloudPracticePresence();return;}
  cloudCampaign.environment=environment.weather;
  cloudCampaign.music=environment.music;
  const sceneId=state.activeSceneId;
  setOnlineMusic(cloudCampaign.music?.[sceneId]);
  applyCloudCampaignWeather(state.scenes[sceneId],sceneId);
  if(Number.isFinite(environment.windStrength))state.windStrength=environment.windStrength;
  if(!Number.isFinite(environment.minute)||!Number.isFinite(environment.calendarEpoch))return;
  state.daylightAuto=environment.automatic===true;
  if(Number.isFinite(environment.rate))state.daylightRate=environment.rate;
  cloudCampaign.clock={
   minute:environment.minute,calendarEpoch:environment.calendarEpoch,automatic:environment.automatic===true,
   rate:Number.isFinite(environment.rate)?environment.rate:1,sentAt:campaignTimestamp(environment.sentAt)||Date.now()
  };
  applyCloudCampaignClock();
 },()=>{cloudCampaign.clock=null;});
}

function canEditCloudLoadout(actor){
 return guestPage&&cloudCampaign.active&&actor===activeActor()&&Boolean(guestAppearanceKey||mesaLiveActor);
}
function queueCloudLoadoutChange(actor,loadout){
 if(!guestPage||mesaPreviewActor||cloudPractice||!cloudWorldActionsReady||actor!==activeActor())return false;
 submitCloudWorldAction('interact',{loadout});
 return true;
}
function saveCloudLocalLoadout(actor){
 try{
  if(guestAppearanceKey)localStorage.setItem(guestAppearanceKey+':equipment',JSON.stringify({
   equipment:actor.equipment||{},armorHelmetOff:actor.armorHelmetOff||null,equipmentLights:actor.equipmentLights||{},
   inventory:actor.inventory,inventoryCells:actor.inventoryCells||[],wearableColors:actor.wearableColors||{},
   loadoutResultAt:cloudCampaign.loadoutResultAt||0
  }));
 }catch{
  worldNotice(sessionLabel('Não foi possível salvar o equipamento neste navegador.','无法在此浏览器保存装备。'));
 }
 updateUI();
}

function restoreCloudInventoryCells(actor,saved){
 if(!Array.isArray(saved.inventoryCells))return;
 if(!Array.isArray(saved.inventory)){
  actor.inventoryCells=saved.inventoryCells;
  return;
 }
 // Match copies in their saved order so reordering or adding items cannot shift their cells.
 const cellsByItem=new Map();
 for(let index=saved.inventory.length-1;index>=0;index--){
  const name=saved.inventory[index];
  if(!cellsByItem.has(name))cellsByItem.set(name,[]);
  cellsByItem.get(name).push(saved.inventoryCells[index]);
 }
 actor.inventoryCells=actor.inventory.map(name=>cellsByItem.get(name)?.pop());
}

function jumpCloudCampaignActor(){
 const actor=activeActor();
 if(!cloudCampaign.active||cloudCampaign.transition||!actor||actor.stairClimb||actor.hp<=0||actorIncapacitated(actor)||actor.sleepPose||actor.seatPose||liftRides.has(actor))return;
 let dx=Number(Boolean(keys.d||keys.arrowright))-Number(Boolean(keys.a||keys.arrowleft));
 let dy=Number(Boolean(keys.s||keys.arrowdown))-Number(Boolean(keys.w||keys.arrowup));
 if(!dx&&!dy){dx=actor.facingX||0;dy=actor.facingY||Number(!dx);}
 if(findUnsupportedFloorCorrection(actor,getScene())!==null){
  worldNotice(sessionLabel('A posição está num andar sem piso. Aguardando o Mestre sincronizar o andar correto.','当前位置所在楼层没有地板，正在等待主持人同步正确楼层。'));
  return;
 }
 const floor=actor.floor;
 if(attemptJump(actor,dx,dy)&&actor.floor===floor)cloudCampaign.nextWrite=0;
}

let stopCloudDoors=null;
const knownCloudDoors=new Map();
function cloudDoorId(sceneId,floor,door){
 return encodeURIComponent(JSON.stringify([sceneId,floor,door.x,door.y,door.orient||'']));
}
function watchCloudDoors(cloud,id){
 stopCloudDoors?.();
 const ref=cloud.store.collection(cloud.db,'mesa2dCampaigns',id,'doors');
 stopCloudDoors=cloud.store.onSnapshot(ref,snapshot=>{
  for(const change of snapshot.docChanges()){
   const key=change.doc.id;
   if(change.type==='removed'){knownCloudDoors.delete(key);continue;}
   const saved=change.doc.data();
   knownCloudDoors.set(key,saved);
   const door=state.scenes[saved.sceneId]?.floors[saved.floor]?.doors.find(door=>
    cloudDoorId(saved.sceneId,saved.floor,door)===key);
   if(door)door.open=saved.open;
  }
 },()=>{});
}
async function writeCloudDoor(actor,door,open){
 const id=cloudCampaign.id,key=cloudDoorId(actor.sceneId,actor.floor,door);
 if(!id||!knownCloudDoors.has(key))return;
 const cloud=await connectCloudCampaign();
 const ref=cloudCampaignRef(cloud,id,'doors',key);
 await cloud.store.updateDoc(ref,guestPage&&!mesaLiveActor?{open,actorId:actor.id}:{open});
}
function cloudDoorPositionIsNear(position,floor,door){
 // The door rule checks the last committed position within 80 map units.
 return position?.floor===floor&&Math.hypot(position.x-door.x,position.y-door.y)<=80;
}
function cloudDoorCanToggle(actor,door,open){
 if(open||Math.hypot(door.x-actor.x,door.y-actor.y)>=CLOSED_DOOR_RADIUS)return true;
 worldNotice(sessionLabel('Afaste-se da passagem para fechar a porta.','请先离开门口再关门。'));
 return false;
}
async function submitUnlockedCloudDoor(actor,door,open){
 if(actionSending||!cloudDoorCanToggle(actor,door,open))return;
 const {sceneId,floor}=actor,id=cloudCampaign.id;
 const needsPosition=!mesaLiveActor&&!cloudDoorPositionIsNear(cloudCampaign.committed,floor,door);
 const masterRevision=cloudKnownPositions.get(actor.id)?.masterRevision;
 actionSending=true;
 actionPositionSending=needsPosition;
 try{
  if(needsPosition){
   if(cloudMovementWrite)await cloudMovementWrite;
   if(cloudCampaign.id!==id||activeActor()!==actor||actor.sceneId!==sceneId||actor.floor!==floor)return;
   if(actor.stairClimb||cloudCampaign.transition||cloudKnownPositions.get(actor.id)?.masterRevision!==masterRevision)
    throw Error('door-position-changed');
   if(!cloudDoorPositionIsNear(cloudCampaign.committed,floor,door)){
    if(!cloudDoorPositionIsNear(actor,floor,door)||nearbyInteractableDoor(state.scenes[sceneId].floors[floor],actor)!==door)
     throw Error('door-position-changed');
    await persistCloudCampaignPosition(actor,performance.now());
   }
   if(cloudCampaign.id!==id||activeActor()!==actor||actor.sceneId!==sceneId||actor.floor!==floor)return;
   if(!cloudDoorPositionIsNear(cloudCampaign.committed,floor,door)||cloudKnownPositions.get(actor.id)?.masterRevision!==masterRevision)
    throw Error('door-position-changed');
   if(!cloudDoorCanToggle(actor,door,open))return;
  }
  await writeCloudDoor(actor,door,open);
  playGameSound(open?'open':'close',.29);
 }catch{
  worldNotice(sessionLabel('A porta ainda não sincronizou. Aproxime-se e tente novamente.','门还未同步，请靠近后重试。'));
 }finally{actionSending=false;actionPositionSending=false;}
}
function interactCloudDoor(){
 const actor=activeActor(),floor=state.scenes[actor?.sceneId]?.floors[actor?.floor];
 if(!floor||actor.hp<=0||actorIncapacitated(actor)||actor.seatPose||actor.sleepPose)return;
 const door=nearbyInteractableDoor(floor,actor);
 if(!door)return false;
 if(mesaPreviewActor){if(!door.lockCode&&!door.keyId&&!door.facilityDoor)interactNearby(actor,null,true);return true;}
 const saved=knownCloudDoors.get(cloudDoorId(actor.sceneId,actor.floor,door));
 // Let the host resolve key, code and facility locks using the real sheet and map.
 if(saved?.locked||door.keyId||door.lockCode||door.facilityDoor)return false;
 // A hinged leaf may be within reach even outside the direct-write radius.
 if(!mesaLiveActor&&!cloudDoorPositionIsNear(actor,actor.floor,door))return false;
 if(!saved){
  worldNotice(sessionLabel('O Mestre precisa publicar as portas do mapa.','主持人需要发布地图的门。'));
  return true;
 }
 const open=!door.open;
 submitUnlockedCloudDoor(actor,door,open);
 return true;
}
const cloudWorldActions=new Set(['interact','shoot','push','inspect','trim','dig','hen']);
let stopCloudActions=null;
let stopCloudActionResult=null;
let actionSending=false;
let actionPositionSending=false;
let cloudMovementWrite=null;
let cloudWorldActionsReady=false;
let cloudActionFeedback=null;
let hostActionChain=Promise.resolve();
const hostActionResults=new Map();

function cloudActionUsesPosition(action,data,sceneId){
 return ['shoot','push','trim','dig'].includes(action)||action==='interact'&&!data?.loadout&&!data?.riding||
  action==='inspect'&&sceneId===RIVER_RUINS&&Number.isFinite(data?.x)&&Number.isFinite(data?.y);
}

function clearCloudActionFeedback(){
 if(!cloudActionFeedback)return;
 clearTimeout(cloudActionFeedback.timer);
 const status=document.getElementById('cloudActionStatus');
 status.hidden=true;
 status.textContent='';
 cloudActionFeedback=null;
}

async function submitCloudWorldAction(action,data){
 const actor=activeActor();
 if(actionSending||cloudActionFeedback&&!cloudActionFeedback.delayed||cloudPractice||cloudPracticeSwitching||
    !cloudCampaign.id||!actor||cloudGuestMapPending(actor))return;
 const syncPosition=cloudActionUsesPosition(action,data,actor.sceneId);
 if(syncPosition&&(actor.stairClimb||cloudCampaign.transition)){
  worldNotice(sessionLabel('Aguarde a troca de andar para agir.','请等换层完成后再行动。'));
  return;
 }
 const id=cloudCampaign.id,{sceneId,floor}=actor;
 const pose=syncPosition?cloudCampaignPosition(actor):null;
 const running=actor.stepRunning===true;
 let masterRevision=cloudKnownPositions.get(actor.id)?.masterRevision;
 clearCloudActionFeedback();
 const status=document.getElementById('cloudActionStatus');
 const feedback={nonce:crypto.randomUUID(),delayed:false};
 cloudActionFeedback=feedback;
 status.hidden=false;
 status.textContent=sessionLabel('Aguardando resposta do Mestre…','正在等待主持人回应…');
 feedback.timer=setTimeout(()=>{
  if(cloudActionFeedback!==feedback)return;
  feedback.delayed=true;
  status.textContent=sessionLabel('O Mestre ainda não respondeu. Confira a conexão.','主持人尚未回应，请检查连接。');
 },8000);
 actionSending=true;
 actionPositionSending=syncPosition;
 try{
  if(syncPosition&&cloudMovementWrite){
   await cloudMovementWrite;
   if(mesaLiveActor)masterRevision=cloudKnownPositions.get(actor.id)?.masterRevision;
  }
  if(cloudCampaign.id!==id||activeActor()!==actor||cloudGuestMapPending(actor)){
   if(cloudActionFeedback===feedback)clearCloudActionFeedback();
   return;
  }
  const cloud=await connectCloudCampaign();
  const ref=cloudCampaignRef(cloud,id,'actions',actor.id);
  const positionRef=syncPosition?cloudCampaignRef(cloud,id,'positions',actor.id):null;
  const synced=await cloud.store.runTransaction(cloud.db,async tx=>{
   const [pending,position]=await Promise.all([tx.get(ref),positionRef?tx.get(positionRef):null]);
   if(pending.exists())throw Error('action-pending');
   let revision;
   if(position){
    const saved=position.data();
    if(!saved||saved.sceneId!==sceneId||saved.floor!==floor||saved.masterRevision!==masterRevision)throw Error('action-position-changed');
    revision=saved.revision;
    if(cloudPositionFields.some(field=>pose[field]!==saved[field])){
     const fields=cloudMovementFields(saved,pose,running);
     revision=fields.revision;
     tx.update(positionRef,fields);
    }
   }
   tx.set(ref,{nonce:feedback.nonce,action,data:position?{...data,positionRevision:revision}:data,sceneId,floor,
    createdAt:cloud.store.serverTimestamp()});
   return Boolean(position);
  });
  if(synced&&cloudCampaign.id===id&&activeActor()===actor&&!cloudGuestMapPending(actor)&&
     (mesaLiveActor||cloudKnownPositions.get(actor.id)?.masterRevision===masterRevision)){
   cloudCampaign.committed={...pose,floor};
  }
 }catch(error){
  if(cloudActionFeedback===feedback)clearCloudActionFeedback();
  worldNotice(error.message==='action-pending'?
   sessionLabel('Aguarde o Mestre processar a ação anterior.','请等待主持人处理上一项动作。'):
   error.message==='action-position-changed'?
   sessionLabel('A posição mudou. Tente a ação novamente.','位置已改变，请重试。'):
   sessionLabel('Ação indisponível. Confira a conexão e as regras da campanha.','动作暂不可用，请检查连接和战役规则。'));
 }finally{actionSending=false;actionPositionSending=false;}
}

function applyCloudWorldActionResult(actor,result,resultAt,confirmed=false){
 if(result.riverTrap){
  const {id,hp}=result.riverTrap;
  const scene=state.scenes[RIVER_RUINS];
  if(scene)applyCloudRiverScene(scene,{riverSprungTraps:[id]});
  if(confirmed&&Number.isFinite(hp)&&hp!==actor.hp){actor.hp=hp;updateUI();}
  return;
 }
 mergeRiverProgress(actor,result.riverProgress);
 if((result.riverProgress||result.riverChartAnswer)&&document.getElementById('riverChartDialog').open&&actor.inventory.includes(RIVER_CHART)){
  if(result.riverChartAnswer&&!actor.riverChartOriented){
   document.getElementById('riverChartResult').textContent=riverChartAnswerNotice(result.riverChartAnswer)||result.notice;
  }else{
   openRiverRuinsChart(actor);
   if(result.riverChartAnswer)document.getElementById('riverChartClose').focus();
  }
 }
 if(Array.isArray(result.calicoSurvey)){
  mergeCalicoSurvey(actor,result.calicoSurvey);
  return;
 }
 if(result.noticeOnly&&(cloudMarketWallets.has(actor.id)||actor.inventory.length===result.inventory?.length&&
    actor.inventory.every((name,index)=>name===result.inventory[index])))return;
 const appliedLoadout=result.loadoutChanged&&resultAt&&resultAt<=cloudCampaign.loadoutResultAt;
 if(!cloudMarketWallets.has(actor.id)&&Array.isArray(result.inventory)){
  const layout={inventory:actor.inventory,inventoryCells:actor.inventoryCells};
  actor.inventory=result.inventory;
  if(appliedLoadout||result.stowed)restoreCloudInventoryCells(actor,layout);
  else actor.inventoryCells=result.inventoryCells;
 }
 if(result.loadoutChanged&&result.equipment&&!appliedLoadout){
  // The guest may organize the same inventory differently from the host.
  const wornBefore=result.stowed?new Set(equippedInventoryIndices(actor).values()):null;
  const stowCell=result.stowed?cloudStowCell(actor,result.stowed.cell):undefined;
  actor.equipment=Object.fromEntries(Object.entries(result.equipment).filter(([slot,name])=>
   actor.inventory.includes(name)&&canEquipInSlot(name,slot)));
  actor.armorHelmetOff=result.armorHelmetOff;
  if(Number.isFinite(result.hunger))actor.hunger=result.hunger;
  actor.equipmentLights=result.equipmentLights||{};
  if(result.wearableColors)actor.wearableColors=result.wearableColors;
  if(result.stowed){
   const wornAfter=new Set(equippedInventoryIndices(actor).values());
   const index=actor.inventory.findIndex((name,index)=>name===result.stowed.name&&wornBefore.has(index)&&!wornAfter.has(index));
   if(index>=0&&stowCell!==undefined){
    const positions=backpackLayout(actor);
    const occupant=positions.indexOf(stowCell);
    if(occupant>=0)positions[occupant]=positions[index];
    positions[index]=stowCell;
    actor.inventoryCells=positions;
   }
  }else if(Array.isArray(result.inventoryCells))actor.inventoryCells=result.inventoryCells;
  cloudCampaign.loadoutResultAt=resultAt;
  saveCloudLocalLoadout(actor);
 }else updateUI();
}

function watchCloudWorldActions(cloud,id){
 stopCloudActions?.();
 stopCloudActionResult?.();
 const {store,db}=cloud;
 if(guestPage){
  cloudWorldActionsReady=false;
  let lastResultAt=0,lastApplied=null,lastNotified=null;
  stopCloudActionResult=store.onSnapshot(cloudCampaignRef(cloud,id,'actionResults',cloudCampaign.actorId),{includeMetadataChanges:true},snapshot=>{
   const hadServerResult=cloudWorldActionsReady;
   if(!snapshot.metadata.fromCache)cloudWorldActionsReady=true;
   const result=snapshot.data();
   const actor=activeActor();
   if(!actor||!result)return;
   if(result.riverTrap&&snapshot.metadata.fromCache)return;
   const resultAt=campaignTimestamp(result.at);
   let matches=false;
   if(!snapshot.metadata.fromCache){
    // Older Master clients send a timestamp without the action nonce.
    matches=cloudActionFeedback&&(result.nonce?result.nonce===cloudActionFeedback.nonce:
     hadServerResult&&resultAt>lastResultAt);
    if(matches)clearCloudActionFeedback();
    lastResultAt=Math.max(lastResultAt,resultAt);
   }
   const resultKey=result.nonce||resultAt;
   // Metadata changes can redeliver the same result without changing the sheet.
   if(!resultKey||lastApplied?.key!==resultKey||lastApplied.at!==resultAt||lastApplied.actor!==actor){
    applyCloudWorldActionResult(actor,result,resultAt,matches);
    lastApplied={key:resultKey,at:resultAt,actor};
   }
   if(!cloudActionFeedback&&result.notice&&resultAt&&resultKey!==lastNotified&&Date.now()-resultAt<15000){
    lastNotified=resultKey;
    const localized=result.riverClueRoll?riverClueRollNotice(result.riverClueRoll,touchPointer.matches):
     result.riverTrap&&riverTrapOutcomeNotice(result.riverTrap);
    worldNotice(localized||riverChartAnswerNotice(result.riverChartAnswer)||result.notice);
   }
  },()=>{});
  return;
 }
 const enqueue=(doc,retries=0)=>{
  hostActionChain=hostActionChain.then(()=>processCloudWorldAction(cloud,id,doc.ref)).catch(error=>{
   const request=doc.data();
   if(retries<2&&cloudCampaign.id===id&&typeof request?.data?.riverTrap==='string'&&
      ['aborted','unavailable','deadline-exceeded'].includes(error.code))
    setTimeout(()=>enqueue(doc,retries+1),1500*(retries+1));
   else console.warn('Mesa: ação em espera',error.code||error.message);
  });
 };
 stopCloudActions=store.onSnapshot(store.collection(db,'mesa2dCampaigns',id,'actions'),{includeMetadataChanges:true},snapshot=>{
  if(snapshot.metadata.fromCache)return;
  for(const doc of snapshot.docs)enqueue(doc);
 },()=>{});
}

function cloudStowCell(actor,preferred){
 const worn=new Set(equippedInventoryIndices(actor).values());
 const occupied=new Set(backpackLayout(actor).filter((_,index)=>!worn.has(index)));
 const capacity=POCKET_CELLS+backpackCapacity(actor);
 if(preferred>=0&&preferred<capacity&&!occupied.has(preferred))return preferred;
 return Array.from({length:capacity},(_,cell)=>cell).find(cell=>!occupied.has(cell));
}

function applyCloudLoadoutCommand(actor,command){
 const {name,operation,slot,fromSlot,cell}=command;
 if(operation==='light'){
  if(!['head','wrist','hand','leftHand'].includes(slot)||!equipmentLightCapable(actor,slot))return false;
  inActorSession(actor,()=>toggleEquipmentLight(actor,slot));
  return true;
 }
 if(typeof name!=='string'||!actor.inventory.includes(name))return false;
 if(operation==='color')return inActorSession(actor,()=>changeWearableColor(actor,name,command.color));
 const source=Object.hasOwn(characterSlots,fromSlot)&&actor.equipment?.[fromSlot]===name?fromSlot:null;
 if(operation==='stow'){
  if(!source||!Number.isInteger(cell)||cell<0||cell>=POCKET_CELLS+backpackCapacity(actor))return false;
  const index=equippedInventoryIndices(actor).get(source);
  const destination=cloudStowCell(actor,cell);
  if(index===undefined||destination===undefined)return false;
  inActorSession(actor,()=>moveBackpackItem(actor,index,destination,source));
  return actor.equipment?.[source]!==name;
 }
 if(operation==='use'){
  if(characterItems[name]?.use!=='food'||actor.hunger>=100)return false;
 }else if(operation==='remove'){
  if(!Object.hasOwn(characterSlots,slot)||actor.equipment?.[slot]!==name)return false;
 }else if(operation==='equip'){
  if(!Object.hasOwn(characterSlots,slot)||!canEquipInSlot(name,slot)||slot==='feet'&&armorCoversSlot(actor,slot))return false;
 }else return false;
 inActorSession(actor,()=>characterItemAction(actor,name,operation,slot,source));
 return true;
}

async function processCloudPassage(cloud,id,ref,nonce,actor,sceneId){
 const {store,db}=cloud;
 const positionRef=cloudCampaignRef(cloud,id,'positions',actor.id);
 const resultRef=cloudCampaignRef(cloud,id,'actionResults',actor.id);
 const origin=state.scenes[sceneId];
 const arrived=await store.runTransaction(db,async tx=>{
  const [actionDoc,positionDoc]=await Promise.all([tx.get(ref),tx.get(positionRef)]);
  const action=actionDoc.data(),position=positionDoc.data();
  if(action?.nonce!==nonce)return null;
  const report=notice=>{
   tx.set(resultRef,{nonce,notice,inventory:actor.inventory.slice(),inventoryCells:backpackLayout(actor),at:store.serverTimestamp()});
   tx.delete(ref);
   return null;
  };
  if(position?.sceneId!==sceneId||position.floor!==0||action.floor!==0||
     cloudCampaign.id!==id||actor.sceneId!==sceneId||cloudMasterPositionQueue.has(actor.id)||
     actor.hp<=0||actorIncapacitated(actor)||actor.sleepPose||actor.seatPose||actor.stairClimb||liftRides.has(actor)||riddenDragon(actor))
   return report(sessionLabel('Posição ou condição incompatível com a travessia.','当前位置或状态无法通过。'));
  const traveler={...actor,x:position.x,y:position.y,floor:position.floor};
  const passage=nearbyExpeditionPassage(traveler,origin);
  if(!passage)return report(sessionLabel('Aproxime-se da passagem por um caminho livre.','请从没有障碍的方向接近通道。'));
  const {arrival,notice}=expeditionLanding(traveler,passage);
  if(!arrival)return report(notice);
  const destinationId=passage.destination;
  const destinationRef=cloudCampaignRef(cloud,id,'scenes',destinationId);
  if(typeof (await tx.get(destinationRef)).data()?.snapshot!=='string')
   return report(sessionLabel('O Mestre precisa publicar o mapa de destino.','主持人需要先发布目的地地图。'));
  const revision=position.revision+1;
  const next={sceneId:destinationId,floor:0,...arrival,revision,masterRevision:revision,running:false};
  const destination=state.scenes[destinationId];
  const departed=playerSnapshot({...actor,...next},{publicOnly:true,sceneId});
  const entered=playerSnapshot({...actor,...next},{publicOnly:true});
  const [originSnapshot,destinationSnapshot]=await Promise.all([departed,entered]
   .map(snapshot=>packMesaCloudSnapshot(JSON.stringify(snapshot))));
  tx.update(positionRef,next);
  tx.set(cloudCampaignRef(cloud,id,'scenes',sceneId),{snapshot:originSnapshot,stairs:cloudStairLinks(origin)},{merge:true});
  tx.set(destinationRef,{snapshot:destinationSnapshot,stairs:cloudStairLinks(destination)},{merge:true});
  report(sessionLabel('Chegada: ','已到达：')+destination.name);
  return next;
 });
 if(!arrived||cloudCampaign.id!==id)return;
 const current=cloudKnownPositions.get(actor.id);
 if((current?.revision??-1)>arrived.revision)return;
 Object.assign(actor,{sceneId:arrived.sceneId,floor:arrived.floor,x:arrived.x,y:arrived.y,stepRunning:false});
 cloudMasterPositionQueue.delete(actor.id);
 cloudKnownPositions.set(actor.id,{...current,...arrived});
 saveBank(true);refreshGmFocus();updateUI();
}

async function processCloudRiverExcavation(cloud,id,ref,nonce,actor){
 const {store,db}=cloud,scene=state.scenes[RIVER_RUINS];
 const positionRef=cloudCampaignRef(cloud,id,'positions',actor.id);
 const resultRef=cloudCampaignRef(cloud,id,'actionResults',actor.id);
 const sceneRef=cloudCampaignRef(cloud,id,'scenes',RIVER_RUINS);
 const awarded=await store.runTransaction(db,async tx=>{
  const [pending,positionDoc,sceneDoc]=await Promise.all([tx.get(ref),tx.get(positionRef),tx.get(sceneRef)]);
  if(pending.data()?.nonce!==nonce)return null;
  const position=positionDoc.data();
  const published=sceneDoc.data();
  const report=(notice,inventory=actor.inventory,noticeOnly=true)=>{
   tx.set(resultRef,{nonce,notice,inventory:inventory.slice(),inventoryCells:backpackLayout({...actor,inventory}),
    noticeOnly,at:store.serverTimestamp()});
   tx.delete(ref);
  };
  if(position?.sceneId!==RIVER_RUINS||position.floor!==0||!Number.isFinite(position.x)||!Number.isFinite(position.y)||
     actor.sceneId!==RIVER_RUINS||actor.floor!==0||
     cloudCampaign.id!==id||cloudMasterPositionQueue.has(actor.id)||actor.hp<=0||actorIncapacitated(actor)||
     actor.sleepPose||actor.seatPose||actor.stairClimb||liftRides.has(actor)||riddenDragon(actor)){
   report(sessionLabel('Posição ou condição incompatível com a escavação.','当前位置或状态无法挖掘。'));
   return null;
  }
  const traveler={...actor,x:position.x,y:position.y};
  const reach=pending.data().action==='interact'?38:62;
  const problem=riverExcavationProblem(traveler,scene.floors[0],published?.riverTreasureRecovered||scene.riverTreasureRecovered,reach);
  if(problem){report(problem);return published?.riverTreasureRecovered?false:null;}
  if(typeof published?.snapshot!=='string'){
   report(sessionLabel('O Mestre precisa publicar o mapa antes da escavação.','主持人需要先发布地图，才能挖掘。'));
   return null;
  }
  const view=JSON.parse(await unpackMesaCloudSnapshot(published.snapshot));
  if(view.scene.riverTreasureRecovered){
   report(riverExcavationProblem(traveler,scene.floors[0],true));
   return false;
  }
  const walletRef=cloudCampaignRef(cloud,id,'wallets',actor.id);
  const wallet=(await tx.get(walletRef)).data();
  // Campaigns without a wallet still keep the treasure on the character sheet.
  const actorRef=cloudCampaignRef(cloud,id,'actors',actor.id);
  const sheet=wallet?null:(await tx.get(actorRef)).data();
  if(!wallet&&!sheet){
   report(sessionLabel('A ficha do personagem ainda não foi publicada.','角色卡还未发布。'));
   return null;
  }
  const inventory=actor.inventory.includes(RIVER_TREASURE)?actor.inventory:[...actor.inventory,RIVER_TREASURE];
  const nextWallet=wallet?{...wallet,
   items:{...wallet.items,[RIVER_TREASURE]:Math.max(1,wallet.items?.[RIVER_TREASURE]||0)},
   revision:wallet.revision+1,actionNonce:nonce
  }:null;
  view.scene.riverTreasureRecovered=true;
  const snapshot=await packMesaCloudSnapshot(JSON.stringify(view));
  // Keep the claim on the scene document across later snapshot publications.
  tx.update(sceneRef,{snapshot,riverTreasureRecovered:true});
  if(nextWallet)tx.update(walletRef,{items:nextWallet.items,revision:nextWallet.revision,actionNonce:nonce});
  else{
   const saved=readCloudActorSheet(sheet);
   if(!saved.inventory.includes(RIVER_TREASURE))saved.inventory.push(RIVER_TREASURE);
   tx.update(actorRef,{sheet:JSON.stringify(saved)});
  }
  report(riverExcavationSuccess(),inventory,false);
  return {wallet:nextWallet};
 });
 if(awarded===null||cloudCampaign.id!==id)return;
 scene.riverTreasureRecovered=true;
 if(awarded?.wallet){
  const prior=cloudMarketWallets.get(actor.id);
  if(!prior||prior.revision<awarded.wallet.revision){
   applyCloudMarketWallet(actor,awarded.wallet,prior);
   cloudMarketWallets.set(actor.id,awarded.wallet);
  }
 }else if(awarded&&!actor.inventory.includes(RIVER_TREASURE))actor.inventory.push(RIVER_TREASURE);
 saveBank(true);updateUI();
}

function applyCloudRiverScene(scene,data){
 if(data.riverTreasureRecovered)scene.riverTreasureRecovered=true;
 if(data.riverSprungTraps?.length)
  scene.riverSprungTraps=[...new Set([...(scene.riverSprungTraps||[]),...data.riverSprungTraps])];
}

async function processCloudRiverTrap(cloud,id,ref,nonce,actor){
 const {store,db}=cloud,scene=state.scenes[RIVER_RUINS];
 const positionRef=cloudCampaignRef(cloud,id,'positions',actor.id);
 const resultRef=cloudCampaignRef(cloud,id,'actionResults',actor.id);
 const sceneRef=cloudCampaignRef(cloud,id,'scenes',RIVER_RUINS);
 let outcome;
 const triggered=await store.runTransaction(db,async tx=>{
  const [pending,positionDoc,sceneDoc]=await Promise.all([tx.get(ref),tx.get(positionRef),tx.get(sceneRef)]);
  const action=pending.data();
  if(action?.nonce!==nonce)return null;
  const position=positionDoc.data(),published=sceneDoc.data();
  const trapId=action.data?.riverTrap;
  const report=(notice,riverTrap)=>{
   tx.set(resultRef,{nonce,notice,
    ...(riverTrap?{riverTrap}:{noticeOnly:true,inventory:actor.inventory.slice(),inventoryCells:backpackLayout(actor)}),
    at:store.serverTimestamp()});
   tx.delete(ref);
   return null;
  };
  if(typeof published?.snapshot!=='string'||!scene?.floors[0]||
     position?.sceneId!==RIVER_RUINS||position.floor!==0||actor.sceneId!==RIVER_RUINS||actor.floor!==0||
     !Number.isInteger(action.data?.positionRevision)||position.revision<action.data.positionRevision||
     cloudCampaign.id!==id||cloudMasterPositionQueue.has(actor.id)||actor.hp<=0||actorIncapacitated(actor)||
     actor.sleepPose||actor.seatPose||actor.stairClimb||liftRides.has(actor)||riddenDragon(actor))
   return report(sessionLabel('Posição ou condição incompatível com a armadilha.','当前位置或状态无法触发机关。'));
  const traveler={...actor,x:position.x,y:position.y};
  const trap=riverTrapContact(traveler,scene.floors[0],null,trapId);
  if(!trap)return report(sessionLabel('Você está fora do alcance da armadilha.','你在机关的触发范围之外。'));
  const view=JSON.parse(await unpackMesaCloudSnapshot(published.snapshot));
  applyCloudRiverScene(view.scene,published);
  applyCloudRiverScene(view.scene,scene);
  if(view.scene.riverSprungTraps?.includes(trapId))
   return report(riverTrapOutcomeNotice({id:trapId,spent:true}),{id:trapId,spent:true});
  outcome??=rollRiverTrap(actor,trap);
  const hpBefore=actor.hp,hp=Math.max(0,hpBefore-outcome.damage);
  const riverSprungTraps=[...(view.scene.riverSprungTraps||[]),trapId];
  view.scene.riverSprungTraps=riverSprungTraps;
  const token=view.entities.find(entity=>entity.id===actor.id);
  if(token)token.hp=hp;
  const snapshot=await packMesaCloudSnapshot(JSON.stringify(view));
  const live=cloudLiveSceneData(scene,RIVER_RUINS);
  const liveToken=live.actors.find(entity=>entity.id===actor.id);
  if(liveToken)liveToken.hp=hp;
  tx.update(sceneRef,{snapshot,riverSprungTraps});
  tx.set(cloudCampaignRef(cloud,id,'scenes',cloudLiveScenePrefix+RIVER_RUINS),{...live,riverSprungTraps});
  report(outcome.notice,{...outcome.result,hp});
  return {riverSprungTraps,hpBefore,hp};
 });
 if(!triggered||cloudCampaign.id!==id)return;
 applyCloudRiverScene(scene,triggered);
 actor.hp=Math.max(0,actor.hp-(triggered.hpBefore-triggered.hp));
 for(const {skill,roll} of outcome.rolls)publishSkillRoll(actor,skill,roll,skill.total);
 saveBank(true);updateUI();
}

async function processCloudWorldAction(cloud,id,ref){
 const {store,db}=cloud;
 if(cloudCampaign.id!==id||cloud.auth.currentUser?.uid!==id)return;
 const {action,data,nonce,sceneId,floor,createdAt}=(await store.getDocFromServer(ref)).data()||{};
 if(!nonce)return;
 const inspection=action==='inspect';
 const actor=state.entities.find(entity=>entity.id===ref.id&&entity.type==='pc');
 let result=hostActionResults.get(ref.id)||state.cloudActionReceipts?.[ref.id];
 if(result?.nonce!==nonce){
  if(!actor||!cloudWorldActions.has(action)||Date.now()-(createdAt?.toMillis()||0)>45000){
   await store.deleteDoc(ref);
   return;
  }
  if(action==='interact'&&sceneId===RIVER_RUINS&&floor===0&&typeof data?.riverTrap==='string'){
   await processCloudRiverTrap(cloud,id,ref,nonce,actor);
   return;
  }
  // An action can reach the host before the position listener catches up.
  const revision=cloudActionUsesPosition(action,data,sceneId)?data?.positionRevision:null;
  if(Number.isInteger(revision)&&revision>(cloudKnownPositions.get(actor.id)?.revision??-1)&&
     !cloudMasterPositionQueue.has(actor.id)){
   const position=(await store.getDocFromServer(cloudCampaignRef(cloud,id,'positions',actor.id))).data();
   if(!position||position.revision<revision||position.sceneId!==sceneId||position.floor!==floor){
    await store.deleteDoc(ref);
    return;
   }
   if(position.revision>=(cloudKnownPositions.get(actor.id)?.revision??-1)&&
     !cloudMasterPositionQueue.has(actor.id)&&actor.sceneId===sceneId&&state.scenes[sceneId]?.floors[floor]){
    if(actor.floor!==position.floor){
     actor.floor=position.floor;
     delete actor.stairClimb;
     delete actor.stairClimbProgress;
    }
    applyCloudCampaignPosition(actor,position);
   }
  }
  if(actor.sceneId!==sceneId||actor.floor!==floor){
   await store.deleteDoc(ref);
   return;
  }
  recentCloudPlayerActivity.set(actor.id,performance.now());
  if(sceneId===RIVER_RUINS&&floor===0&&(
     action==='dig'&&riverExcavationTarget(data?.x,data?.y)||
     action==='interact'&&!data?.loadout&&!data?.riding&&!actor.sleepPose&&!actor.seatPose&&
      actor.investigationEvidence?.includes(riverTreasureSite.id)&&
      Math.hypot(actor.x-riverTreasureSite.x,actor.y-riverTreasureSite.y)<=38)){
   await processCloudRiverExcavation(cloud,id,ref,nonce,actor);
   return;
  }
  if(action==='interact'&&!data?.loadout&&!data?.riding&&
     !actor.sleepPose&&!actor.seatPose&&nearbyExpeditionPassage(actor,state.scenes[sceneId])){
   await processCloudPassage(cloud,id,ref,nonce,actor,sceneId);
   return;
  }
  const before=marketInventoryCounts(actor.inventory||[]);
  const peer={actorId:actor.id,cloud:true,doorChanged:door=>{
   peer.doorUpdate={id:cloudDoorId(actor.sceneId,actor.floor,door),open:Boolean(door.open)};
  }};
  const previousShot=mapShot,previousStrike=creatureStrike;
  const previousSurvey=actor.calicoSurvey;
  const previousEvidence=actor.investigationEvidence,previousOrientation=actor.riverChartOriented;
  const pose={x:actor.x,y:actor.y,floor:actor.floor};
  const shotTarget=action==='shoot'?state.entities.find(entity=>entity.id===data?.target):null;
  const previousHp=shotTarget?.hp;
  const loadoutChanged=action==='interact'&&data?.loadout&&applyCloudLoadoutCommand(actor,data.loadout);
  const stowed=loadoutChanged&&data.loadout.operation==='stow'?{name:data.loadout.name,cell:data.loadout.cell}:null;
  if(!(action==='interact'&&data?.loadout))performPlayerCommand(peer,action,data);
  else if(!loadoutChanged)peer.notice=data.loadout.operation==='stow'?
   sessionLabel('Não foi possível guardar este item.','无法收纳这件物品。'):
   sessionLabel('Não foi possível equipar este item.','无法装备这件物品。');
  queueMasterPosition(actor,pose);
  const after=marketInventoryCounts(actor.inventory||[]);
  const changes=Object.fromEntries([...new Set([...Object.keys(before),...Object.keys(after)])]
   .map(name=>[name,(after[name]||0)-(before[name]||0)]).filter(([,count])=>count));
  const calicoSurvey=actor.calicoSurvey!==previousSurvey?actor.calicoSurvey:null;
  const riverProgress=actor.investigationEvidence!==previousEvidence||actor.riverChartOriented!==previousOrientation?
   {evidence:actor.investigationEvidence||[],oriented:Boolean(actor.riverChartOriented)}:null;
  const privateInteraction=action==='interact'&&(peer.sceneUnchanged||data?.loadout&&!loadoutChanged);
  const noticeOnly=inspection||privateInteraction&&!calicoSurvey&&!Object.keys(changes).length;
  // Keep the published recovery snapshot current when an attack changes HP.
  const sceneUnchanged=inspection||privateInteraction||Boolean(calicoSurvey)||(action==='shoot'&&shotTarget?.hp===previousHp);
  result={nonce,notice:peer.notice||'',changes,
   ...(calicoSurvey?{calicoSurvey}:{inventory:actor.inventory.slice(),inventoryCells:backpackLayout(actor)}),
   ...(riverProgress?{riverProgress}:{}),
   ...(peer.riverClueRoll?{riverClueRoll:peer.riverClueRoll}:{}),
   ...(inspection&&typeof data?.riverNorth==='string'?{riverChartAnswer:peer.riverChartAnswer||true}:{}),
   ...(noticeOnly?{noticeOnly:true}:{}),
   ...(stowed?{stowed}:{}),
   ...(sceneUnchanged?{sceneUnchanged:true}:{}),
   ...(peer.doorUpdate?{doorUpdate:peer.doorUpdate}:{}),
   ...(loadoutChanged?{loadoutChanged:true,equipment:{...actor.equipment},armorHelmetOff:actor.armorHelmetOff??null,
    equipmentLights:{...actor.equipmentLights},wearableColors:{...actor.wearableColors},hunger:actor.hunger}:{})};
  const effect=mapShot!==previousShot?mapShot:creatureStrike!==previousStrike?creatureStrike:null;
  if(effect){
   const {floor:effectFloor,targetFloor,until,...visual}=effect;
   result.effect={...visual,nonce:visual.nonce||nonce,floor:actor.floor,...(targetFloor?{targetFloor:state.scenes[sceneId].floors.indexOf(targetFloor)}:{}),
    kind:effect===mapShot?'shot':'melee',at:Date.now()};
  }
  hostActionResults.set(ref.id,result);
  if(!inspection||peer.riverInvestigation||result.riverChartAnswer){
   (state.cloudActionReceipts??={})[ref.id]=result;
   if(!saveBank(true))throw Error('save-failed');
  }
 }
 const scene=state.scenes[sceneId];
 let snapshot;
 if(!result.sceneUnchanged){
  snapshot=await packMesaCloudSnapshot(JSON.stringify(playerSnapshot(actor,{publicOnly:true})));
 }
 const resultRef=cloudCampaignRef(cloud,id,'actionResults',ref.id);
 const walletRef=cloudCampaignRef(cloud,id,'wallets',ref.id);
 await store.runTransaction(db,async tx=>{
  const pending=(await tx.get(ref)).data();
  if(pending?.nonce!==nonce)return;
  const wallet=Object.keys(result.changes).length?(await tx.get(walletRef)).data():null;
  const doorRef=result.doorUpdate&&cloudCampaignRef(cloud,id,'doors',result.doorUpdate.id);
  const publishedDoor=doorRef&&(await tx.get(doorRef)).exists();
  if(publishedDoor)tx.update(doorRef,{open:result.doorUpdate.open});
  if(wallet){
   const items={...wallet.items};
   for(const [name,change] of Object.entries(result.changes))items[name]=Math.max(0,(items[name]||0)+change);
   tx.update(walletRef,{items,revision:wallet.revision+1,actionNonce:nonce});
  }
  if(snapshot!==undefined)tx.set(cloudCampaignRef(cloud,id,'scenes',sceneId),{snapshot,stairs:cloudStairLinks(scene)},{merge:true});
  if(!inspection&&!(action==='interact'&&result.sceneUnchanged))
   tx.set(cloudCampaignRef(cloud,id,'scenes',cloudLiveScenePrefix+sceneId),{...cloudLiveSceneData(scene,sceneId),effect:result.effect??null});
  // Survey progress belongs to this character and does not change the shared scene.
  if(result.calicoSurvey)
   tx.set(cloudCampaignRef(cloud,id,'actors',ref.id),{calicoSurvey:store.arrayUnion(...result.calicoSurvey)},{merge:true});
  if(result.riverProgress)
   tx.set(cloudCampaignRef(cloud,id,'actors',ref.id),{riverProgress:{
    evidence:store.arrayUnion(...result.riverProgress.evidence),
    ...(result.riverProgress.oriented?{oriented:true}:{})
   }},{merge:true});
  tx.set(resultRef,{nonce,notice:result.notice,
   ...(result.calicoSurvey?{calicoSurvey:result.calicoSurvey}:{inventory:result.inventory,inventoryCells:result.inventoryCells}),
   ...(result.riverProgress?{riverProgress:result.riverProgress}:{}),
   ...(result.riverClueRoll?{riverClueRoll:result.riverClueRoll}:{}),
   ...(result.riverChartAnswer?{riverChartAnswer:result.riverChartAnswer}:{}),
   ...(result.noticeOnly?{noticeOnly:true}:{}),
   ...(result.stowed?{stowed:result.stowed}:{}),
   ...(result.loadoutChanged?{loadoutChanged:true,equipment:result.equipment,armorHelmetOff:result.armorHelmetOff,
    equipmentLights:result.equipmentLights,wearableColors:result.wearableColors||{},hunger:result.hunger??null}:{}),at:store.serverTimestamp()});
  tx.delete(ref);
 });
 hostActionResults.delete(ref.id);
}

const cloudLiveScenePrefix='__live__';
let cloudLiveNext=0;
let cloudLivePriorityNext=0;
let cloudLivePending=false;
let cloudLiveSceneCursor=0;
const cloudLiveSent=new Map();
const cloudLiveStrikes=new Map();

function prioritizeCloudCreatureStrike(sceneId,nonce){
 if(!guestPage&&cloudCampaign.id&&!playerHostView)cloudLiveStrikes.set(sceneId,nonce);
}

function cloudLiveSceneData(scene,sceneId){
 const doors=scene.floors.map(floor=>floor.doors.map(door=>({
  x:door.x,y:door.y,orient:door.orient||'',open:Boolean(door.open)
 })));
 const actors=state.entities.filter(actor=>actor.sceneId===sceneId).map(actor=>({
  id:actor.id,dragonMountId:actor.dragonMountId??null,...(actor.dragonMountId?{mountedLevel:scene.floors[actor.floor]?.level??0}:{}),equipmentLights:actor.equipmentLights||{},wearableColors:actor.wearableColors||{},seatPose:actor.seatPose??null,sleepPose:actor.sleepPose??null,sleepBed:actor.sleepBed??null,...(actor.hen?{hen:{packed:Boolean(actor.hen.packed),eggs:actor.hen.eggs||0,lastDay:actor.hen.lastDay??worldDay()}}:{}),...(Number.isFinite(actor.hp)&&Number.isFinite(actor.maxHp)?{hp:actor.hp,maxHp:actor.maxHp}:{}),
  ...(actor.sanctuaryArt?{calico:calicoResidentProgress(actor)}:{}),
  ...(actor.type==='npc'?{floor:actor.floor,level:scene.floors[actor.floor]?.level??0,...cloudCampaignPosition(actor),...(actor.appearance?{appearance:actor.appearance}:{}),...(actor.creature?{creatureScale:creatureRenderScale(actor),creatureFlying:actor.creature.flying??null}:{})}:{})
 }));
 const harvestedFruit=scene.floors.map(floor=>floor.props.filter(prop=>
  prop.type==='fruitTree'&&prop.harvestDay===worldDay()).map(({x,y,harvestDay})=>({x,y,harvestDay})));
 const effect=latestCreatureStrikeByScene.get(sceneId);
 return {doors,actors,harvestedFruit,...(sceneId===RIVER_RUINS&&scene.riverSprungTraps?{riverSprungTraps:scene.riverSprungTraps}:{}),
  ...(effect&&Date.now()-effect.at<8000?{effect}:{})};
}
function tickCloudLiveScene(){
 const now=performance.now();
 if(guestPage||!cloudCampaign.id||cloudLivePending)return;
 const scheduled=now>=cloudLiveNext;
 if(!scheduled&&(!cloudLiveStrikes.size||now<cloudLivePriorityNext))return;
 if(scheduled)cloudLiveNext=now+1600;
 const campaignId=cloudCampaign.id;
 const sceneIds=[...new Set([state.activeSceneId,...state.entities.filter(actor=>actor.type==='pc').map(actor=>actor.sceneId)])]
   .filter(id=>state.scenes[id]);
 let sceneId;
 if(scheduled)sceneId=sceneIds[cloudLiveSceneCursor++%sceneIds.length];
 else for(const [id,nonce] of cloudLiveStrikes){
   const effect=latestCreatureStrikeByScene.get(id);
   if(sceneIds.includes(id)&&effect?.nonce===nonce&&Date.now()-effect.at<8000){sceneId=id;break;}
   cloudLiveStrikes.delete(id);
 }
 const scene=state.scenes[sceneId];
 if(!scene)return;
 const key=campaignId+'/'+sceneId,previous=cloudLiveSent.get(key);
 const queuedStrike=cloudLiveStrikes.get(sceneId);
 const clearSentStrike=()=>{
   if(cloudLiveStrikes.get(sceneId)===queuedStrike)cloudLiveStrikes.delete(sceneId);
 };
 const data=cloudLiveSceneData(scene,sceneId);
 const signature=JSON.stringify(data);
 if(previous?.signature===signature||previous?.retryAt>now){clearSentStrike();return;}
 cloudLivePending=true;
 cloudLivePriorityNext=now+450;
 connectCloudCampaign().then(async cloud=>{
  if(cloud.auth.currentUser?.uid!==campaignId||cloudCampaign.id!==campaignId)return;
  const {store}=cloud;
  if(!previous?.published){
   const published=await store.getDocFromServer(cloudCampaignRef(cloud,campaignId,'scenes',sceneId));
   if(!published.exists()){
    cloudLiveSent.set(key,{retryAt:now+30000});
    clearSentStrike();
    return;
   }
  }
  await store.setDoc(cloudCampaignRef(cloud,campaignId,'scenes',cloudLiveScenePrefix+sceneId),data);
  cloudLiveSent.set(key,{published:true,signature});
  clearSentStrike();
 }).catch(()=>{cloudLiveNext=cloudLivePriorityNext=performance.now()+10000;})
  .finally(()=>{cloudLivePending=false;});
}
let lastCloudWorldEffect=null;
function applyCloudWorldEffect(scene,effect,actors){
 if(!effect?.nonce||Date.now()-effect.at>=8000||!scene.floors[effect.floor])return;
 const now=performance.now(),fresh=lastCloudWorldEffect?.nonce!==effect.nonce;
 if(fresh)lastCloudWorldEffect={nonce:effect.nonce,started:now};
 const started=lastCloudWorldEffect.started;
 if(now-started>=270||effect.floor!==state.currentFloor&&effect.targetFloor!==state.currentFloor)return;
 // Scene refreshes can replace the tokens and floor objects during the animation.
 const visual={...effect,floor:scene.floors[effect.floor],targetFloor:scene.floors[effect.targetFloor],until:started+270};
 if(effect.kind==='shot')mapShot=visual;
 else{
  creatureStrike=visual;
  const attacker=actors.get(effect.attackerId),target=actors.get(effect.targetId);
  const dx=effect.x-effect.x0,dy=effect.y-effect.y0;
  if(attacker?.floor===effect.floor)markBattleMotion(attacker,'melee',dx,dy,effect.tentacle,started);
  if(effect.hit&&target?.floor===(effect.targetFloor??effect.floor))markBattleMotion(target,'hit',dx,dy,0,started);
 }
 if(fresh)playGameSound(effect.kind==='melee'?(effect.energy?'energy':'melee'):effect.energy?'energy':'shot',.29);
}
function applyCloudLiveScene(sceneId,data){
 const scene=state.scenes[sceneId];
 if(!scene)return;
 if(sceneId===RIVER_RUINS)applyCloudRiverScene(scene,data);
 for(const [floorIndex,doors] of (data.doors||[]).entries()){
  const floor=scene.floors[floorIndex];
  if(!floor)continue;
  const statusByLocation=new Map(doors.map(door=>[JSON.stringify([door.x,door.y,door.orient]),door.open]));
  for(const door of floor.doors){
   const open=statusByLocation.get(JSON.stringify([door.x,door.y,door.orient||'']));
   const shared=knownCloudDoors.get(cloudDoorId(sceneId,floorIndex,door));
   if(shared)door.open=shared.open;
   else if(typeof open==='boolean')door.open=open;
  }
 }
 for(const [index,fruit] of (data.harvestedFruit||[]).entries()){
  if(!fruit.length)continue;
  const days=new Map(fruit.map(({x,y,harvestDay})=>[x+','+y,harvestDay]));
  for(const prop of scene.floors[index]?.props||[]){
   if(prop.type!=='fruitTree')continue;
   const day=days.get(prop.x+','+prop.y);
   if(Number.isInteger(day))prop.harvestDay=day;
  }
 }
 const viewer=activeActor();
 let sheetChanged=false;
 const actors=new Map(state.entities.filter(actor=>actor.sceneId===sceneId).map(actor=>[actor.id,actor]));
 for(const status of data.actors||[]){
  const actor=actors.get(status.id);
  if(!actor)continue;
  if(actor.id!==cloudCampaign.actorId){
   if(status.equipmentLights)actor.equipmentLights=status.equipmentLights;
   if(status.wearableColors)actor.wearableColors=status.wearableColors;
  }
  for(const field of ['seatPose','sleepPose','sleepBed'])if(Object.hasOwn(status,field)){
   if(actor===viewer&&JSON.stringify(actor[field]??null)!==JSON.stringify(status[field]))sheetChanged=true;
   actor[field]=status[field];
  }
  if(Object.hasOwn(status,'dragonMountId')&&actor.dragonMountId!==status.dragonMountId){
   actor.dragonMountId=status.dragonMountId;
   if(actor.id===cloudCampaign.actorId)sheetChanged=true;
  }
  if(actor.id===cloudCampaign.actorId&&status.dragonMountId&&Number.isInteger(status.mountedLevel)&&
    floorLevel(scene,actor.floor)!==status.mountedLevel){
   const index=floorIndexForLevel(scene,status.mountedLevel,status.mountedLevel===1,actor);
   if(index>=0){actor.floor=index;state.currentFloor=index;updateFloorLabel();sheetChanged=true;}
  }
  if(status.hen){
   const hen=sergioHen(actor);
   if(hen){
    if(hen.packed&&!status.hen.packed)delete hen.sceneId;
    Object.assign(hen,status.hen);
   }
  }
  if(Number.isFinite(status.hp)&&Number.isFinite(status.maxHp)){
   if(actor.id===cloudCampaign.actorId&&(actor.hp!==status.hp||actor.maxHp!==status.maxHp))sheetChanged=true;
   actor.hp=status.hp;actor.maxHp=status.maxHp;
  }
  if(actor.type==='npc'){
   if(status.calico)Object.assign(actor,status.calico);
   applyCloudAppearance(actor,status.appearance);
   if(Number.isFinite(status.creatureScale))actor.publishedCreatureScale=status.creatureScale;
   if(actor.creature&&Object.hasOwn(status,'creatureFlying')){
    if(viewer?.dragonMountId===actor.id&&actor.creature.flying!==(status.creatureFlying??undefined))sheetChanged=true;
    if(typeof status.creatureFlying==='boolean')actor.creature.flying=status.creatureFlying;
    else delete actor.creature.flying;
   }
  }
  if(actor.type==='npc'){
   const index=Number.isInteger(status.level)?
     floorIndexForLevel(scene,status.level,creatureIsFlying(actor)&&status.level===1,actor):status.floor;
   if(scene.floors[index]){
    actor.floor=index;
    applyCloudCampaignPosition(actor,status);
   }
  }
 }
 applyCloudWorldEffect(scene,data.effect,actors);
 if(sheetChanged)updateUI();
}
function watchCloudLiveScene(cloud,id,sceneId){
 cloudCampaign.stopLive?.();
 let stopped=false;
 const ref=cloudCampaignRef(cloud,id,'scenes',cloudLiveScenePrefix+sceneId);
 const unsubscribe=cloud.store.onSnapshot(ref,{includeMetadataChanges:true},snapshot=>{
  if(stopped||snapshot.metadata?.fromCache||cloudCampaign.id!==id||state.activeSceneId!==sceneId||!snapshot.exists())return;
  cloudCampaign.liveScene=snapshot.data();
  applyCloudLiveScene(sceneId,cloudCampaign.liveScene);
 },()=>{});
 cloudCampaign.stopLive=()=>{stopped=true;unsubscribe();};
}

function stopCloudCampaign(){
 clearCloudGuestTravel();
 clearCloudActionFeedback();
 guestAppearanceKey=null;
 stopCloudActions?.();stopCloudActions=null;
 stopCloudActionResult?.();stopCloudActionResult=null;
 stopCloudMarket?.();
 stopCloudMarket=null;
 stopCloudPrices?.();
 stopCloudPrices=null;
 cloudMarketPrices={};
 stopCloudDoors?.();
 stopCloudDoors=null;
 knownCloudDoors.clear();
 cloudMarketWallets.clear();
 cloudKnownPositions.clear();
 recentCloudPlayerActivity.clear();
 cloudLiveStrikes.clear();
 cloudPlayerPresenceNext=0;
 cloudBlockedMoveNotice='';
 document.body.classList.remove('guest-appearance');
 cloudCampaign.unsubscribe?.();
 cloudCampaign.unsubscribe=null;
 cloudCampaign.stopEnvironment?.();
 cloudCampaign.stopEnvironment=null;
 cloudCampaign.stopScene?.();
 cloudCampaign.stopScene=null;
 cloudCampaign.stopLive?.();
 cloudCampaign.stopLive=null;
 cloudCampaign.liveScene=null;
 cloudCampaign.clock=null;
 cloudCampaign.environment=null;
 cloudCampaign.music=null;
 if(guestPage)setOnlineMusic('');
 cloudCampaign.active=false;
 cloudCampaign.id=null;
 cloudCampaign.actorId=null;
 cloudCampaign.committed=null;
 cloudCampaign.transition=null;
 cloudCampaign.stairs=null;
}
async function saveCloudAppearance(actor,appearance){
 if(cloudPractice||cloudPracticeSwitching)return false;
 const id=cloudCampaign.id;
 if(!id||guestPage&&(!cloudCampaign.active||actor.id!==cloudCampaign.actorId))return false;
 const cloud=await connectCloudCampaign();
 const ref=cloudCampaignRef(cloud,id,'positions',actor.id);
 return cloud.store.runTransaction(cloud.db,async transaction=>{
  const position=await transaction.get(ref);
  if(!position.exists())return false;
  transaction.update(ref,{appearance,revision:position.data().revision+1});
  return true;
 });
}
function applyCloudAppearance(actor,appearance){
 if(!appearance||JSON.stringify(actor.appearance)===JSON.stringify(appearance))return;
 actor.appearance=appearance;
 if(getSelectedEntity()===actor)updateUI();
}
function hydrateCloudSceneActors(actors,sceneId,scene,ownId){
 return actors.flatMap(actor=>{
  if(actor.id===ownId)return [actor];
  const position=cloudKnownPositions.get(actor.id);
  if(!position)return [actor];
  if(position.sceneId!==sceneId||!scene.floors[position.floor])return [];
  return [{...actor,...cloudCampaignPosition(position),floor:position.floor,
   ...(position.appearance?{appearance:position.appearance}:{})}];
 });
}
async function repairCloudUnsupportedFloor(cloud,id,actor,position){
 const target=findUnsupportedFloorCorrection({...actor,...position},state.scenes[position.sceneId]);
 if(target===null)return;
 const ref=cloudCampaignRef(cloud,id,'positions',actor.id);
 await cloud.store.runTransaction(cloud.db,async transaction=>{
  const saved=(await transaction.get(ref)).data();
  if(!saved||saved.revision!==position.revision||saved.floor!==position.floor||
     saved.sceneId!==position.sceneId||saved.x!==position.x||saved.y!==position.y)return;
  transaction.update(ref,{floor:target,revision:saved.revision+1});
 });
}
function watchCloudCampaignPositions(cloud,id){
 cloudCampaign.unsubscribe?.();
 if(!mesaPreviewActor){watchCloudMarket(cloud,id);watchCloudDoors(cloud,id);watchCloudWorldActions(cloud,id);}
 const collection=cloud.store.collection(cloud.db,'mesa2dCampaigns',id,'positions');
 const sync=mesaPreviewActor?null:document.getElementById('campaignSyncStatus');
 if(sync)sync.textContent=cloudCampaignText('Conectando à campanha…','正在连接战役…');
 cloudCampaign.unsubscribe=cloud.store.onSnapshot(collection,{includeMetadataChanges:true},snapshot=>{
  if(sync&&!mesaPreviewActor)sync.textContent=snapshot.metadata.fromCache?
   cloudCampaignText('Campanha · dados locais','战役 · 本地数据'):
   cloudCampaignText('Campanha conectada','战役已连接');
  for(const change of snapshot.docChanges({includeMetadataChanges:true})){
   const position=change.doc.data();
   if(change.type==='removed'){
    cloudKnownPositions.delete(change.doc.id);
    recentCloudPlayerActivity.delete(change.doc.id);
    continue;
   }
   const previous=cloudKnownPositions.get(change.doc.id);
   if(guestPage&&change.doc.id===cloudCampaign.actorId&&
      (snapshot.metadata.fromCache&&position.sceneId!==activeActor()?.sceneId||
        previous&&position.revision<previous.revision))continue;
   cloudKnownPositions.set(change.doc.id,position);
   const actor=state.entities.find(ent=>ent.id===change.doc.id&&(!guestPage||ent.sceneId===position.sceneId));
   if(actor&&!guestPage&&actor.sceneId!==position.sceneId){
    if(!state.scenes[position.sceneId]?.floors[position.floor])continue;
    actor.sceneId=position.sceneId;
   }
   if(actor)applyCloudAppearance(actor,position.appearance);
   const playerRevision=change.type==='modified'&&!snapshot.metadata.fromCache&&previous&&
     position.revision>previous.revision&&position.masterRevision!==position.revision;
   if(playerRevision&&actor?.type==='pc'){
    if(!guestPage)recentCloudPlayerActivity.set(actor.id,performance.now());
    else if(actor.id===cloudCampaign.actorId)cloudPlayerPresenceNext=performance.now()+cloudPlayerPresenceInterval;
   }
   if(actor&&!guestPage&&!cloudMasterPositionQueue.has(actor.id))repairCloudUnsupportedFloor(cloud,id,actor,position).catch(()=>{});
   if(actor&&guestPage&&actor.id===cloudCampaign.actorId){
    if(mesaPreviewActor)continue;
    const movedByMaster=!mesaLiveActor&&previous&&position.masterRevision===position.revision&&previous.revision!==position.revision;
    if((movedByMaster||!cloudCampaign.transition&&actor.floor!==position.floor)&&state.scenes[actor.sceneId]?.floors[position.floor]){
     cloudCampaign.transition=null;
     actor.floor=position.floor;
     delete actor.stairClimb;
     delete actor.stairClimbProgress;
     applyCloudCampaignPosition(actor,position);
     cloudCampaign.committed={...cloudCampaignPosition(actor),floor:actor.floor};
     state.currentFloor=actor.floor;
     updateFloorLabel();recenterView(true);
    }
    continue;
   }
   if(actor&&!cloudMasterPositionQueue.has(actor.id)){
    const floorChanged=actor.floor!==position.floor;
    if(floorChanged&&state.scenes[actor.sceneId]?.floors[position.floor]){
     actor.floor=position.floor;
     delete actor.stairClimb;
     delete actor.stairClimbProgress;
    }
    applyCloudCampaignPosition(actor,position);
   }
  }
 },()=>{
  stopCloudCampaign();
  if(sync)sync.textContent=cloudCampaignText('Conexão da campanha interrompida','战役连接已中断');
  if(guestPage){
   guestToken=null;guestActorId=null;guestLastUpdate=0;
   const dialog=document.getElementById('playerSessionLogin');
   if(!dialog.open)dialog.showModal();
   sessionStatus(cloudCampaignText('Sincronização interrompida. Confira a conexão e entre novamente.','同步已中断。请检查连接后重新登录。'));
  }
 });
}
async function isCloudMaster(cloud,user){
 if(!user||user.isAnonymous)return false;
 const own=await cloud.store.getDocFromServer(cloudCampaignRef(cloud,user.uid)).catch(error=>{
  if(error.code==='permission-denied')return null;
  throw error;
 });
 return Boolean(own&&(!own.exists()||own.data().ownerUid===user.uid));
}
function mesaEntryUrl(destination){
 const url=new URL(location.href);
 url.search='';url.hash='';
 for(const [key,value] of Object.entries(destination))url.searchParams.set(key,value);
 return url;
}
function scopePersonalWorkshop(uid){
 if(!personalWorkshop||workshopPreview)return;
 const legacyKey=mesaLocalBankKey;
 mesaLocalBankKey=legacyKey+':'+uid;
 try{
  const prior=localStorage.getItem(legacyKey),ownerKey=legacyKey+':legacy-owner';
  if(prior&&!localStorage.getItem(mesaLocalBankKey)&&!localStorage.getItem(ownerKey)){
   localStorage.setItem(mesaLocalBankKey,prior);
   localStorage.setItem(ownerKey,uid);
  }
 }catch{}
}
async function authorizeMesaEntry(){
 if(guestPage)return true;
 try{
  const master=await connectCloudCampaign();
  if(await isCloudMaster(master,master.auth.currentUser)){
   const uid=master.auth.currentUser.uid;
   scopePersonalWorkshop(uid);
   master.authSdk.onAuthStateChanged(master.auth,user=>{
    if(user?.uid!==uid)location.replace(mesaEntryUrl({jogador:'1'}));
   });
   return true;
  }
  if(personalWorkshop&&!workshopPreview){
   const cloud=await connectCloudGuestAccount();
   const user=cloud.auth.currentUser;
   if(user&&!user.isAnonymous){
    const access=(await cloud.store.getDocFromServer(cloud.store.doc(cloud.db,'mesa2dPlayerAccess',user.uid))).data();
    if(access?.approved===true||access?.actorIds?.length){
     scopePersonalWorkshop(user.uid);
     cloud.authSdk.onAuthStateChanged(cloud.auth,current=>{
      if(current?.uid!==user.uid)location.replace(mesaEntryUrl({jogador:'1',destino:'oficina'}));
     });
     return true;
    }
   }
  }
 }catch{}
 location.replace(mesaEntryUrl({jogador:'1',...(personalWorkshop?{destino:workshopPreview?'ver':'oficina'}:{})}));
 return false;
}
async function enterCloudCampaignMaster(cloud,user,credentials){
 if(!await isCloudMaster(cloud,user))return false;
 const master=await connectMesaCloud();
 if(master.auth.currentUser?.uid!==user.uid){
  await master.authSdk.signInWithEmailAndPassword(master.auth,...credentials);
 }
 const actorId=mesaPreviewActor||mesaLiveActor;
 if(actorId){
  await loadCloudGuestActor({...master,store:master.storeSdk},master.auth.currentUser,user.uid,actorId);
 }else{
  const destination=mesaPageParams.get('destino');
  location.replace(mesaEntryUrl(destination==='ver'?{oficina:'ver'}:destination==='oficina'?{oficina:'1'}:{mestre:'1'}));
 }
 return true;
}
async function registerCloudCampaignAccount(email,password){
 const cloud=await connectCloudGuestAccount();
 const {auth,authSdk,store,db}=cloud;
 await authSdk.setPersistence(auth,authSdk.browserSessionPersistence);
 let registration;
 try{registration=await authSdk.createUserWithEmailAndPassword(auth,email,password);}
 catch(error){
  if(error.code!=='auth/email-already-in-use')throw error;
  registration=await authSdk.signInWithEmailAndPassword(auth,email,password);
 }
 const uid=registration.user.uid;
 const access=(await store.getDocFromServer(store.doc(db,'mesa2dPlayerAccess',uid))).data();
 if(access?.approved||access?.actorIds?.length)return cloudCampaignText('Conta já autorizada. Clique em Entrar.','账号已经获准，请点击登录。');
 const ref=store.doc(db,'mesa2dRegistrationRequests',uid);
 const request=await store.getDocFromServer(ref);
 if(!request.exists())await store.setDoc(ref,{status:'pending',email:registration.user.email});
 return cloudCampaignText('Cadastro recebido. Aguarde a aprovação do Mestre.','注册申请已提交，请等待主持人批准。');
}
async function openRegistrationSettings(){
 const root=document.getElementById('registrationSettingsResults');
 root.textContent=sessionLabel('Carregando…','正在加载…');
 try{await renderCloudApprovalRequests(await connectCloudCampaign(),root);}
 catch{root.textContent=sessionLabel('Não foi possível carregar os cadastros.','无法加载注册申请。');}
}
async function renderCloudApprovalRequests(cloud,root){
 const {store,db,auth}=cloud;
 if(!await isCloudMaster(cloud,auth.currentUser))throw Error('master-required');
 const pending=await store.getDocsFromServer(store.query(store.collection(db,'mesa2dRegistrationRequests'),store.where('status','==','pending')));
 root.replaceChildren(...pending.docs.map(request=>{
  const row=document.createElement('div');row.className='row';
  const text=document.createElement('span');
  text.textContent=request.data().email||request.id;
  const approve=characterActionButton(sessionLabel('Aprovar','批准'),async ()=>{
   approve.disabled=true;
   try{
    const batch=store.writeBatch(db);
    batch.set(store.doc(db,'mesa2dPlayerAccess',request.id),{approved:true},{merge:true});
    batch.update(request.ref,{status:'approved'});
    await batch.commit();row.remove();
   }catch{approve.disabled=false;}
  });
  row.append(text,approve);return row;
 }));
 if(!pending.docs.length)root.textContent=sessionLabel('Nenhum cadastro pendente.','暂无待批准的注册。');
}
function campaignLoginFailure(error,stage){
 const text=cloudCampaignText;
 if(error.message==='master-required')return text('Esta página exige a conta do Mestre.','此页面仅限主持人账号。');
 if(error.message==='pending-approval')return text('Aguarde a aprovação do Mestre.','请等待主持人批准。');
 if(['approved-no-character','no-character'].includes(error.message))
  return text('Esta conta não tem um personagem publicado na campanha.','此账号没有已发布的战役角色。');
 if(error.message==='no-position')return text('O Mestre precisa colocar seu personagem em um mapa e publicar a campanha.','主持人需要把你的角色放到地图上并发布战役。');
 if(error.message==='no-scene')return text('Seu personagem está vinculado a um mapa que o Mestre precisa publicar.','主持人需要发布角色所在的地图。');
 if(error.message==='invalid-scene'||error.bankMessage)
  return text('O mapa publicado não pôde ser aberto. Peça ao Mestre para publicá-lo novamente.','无法打开已发布的地图，请让主持人重新发布。');
 if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-email'].includes(error.code))
  return text('E-mail ou senha incorretos.','邮箱或密码错误。');
 if(error.code==='auth/user-disabled')return text('Esta conta foi desativada.','此账号已停用。');
 if(error.code==='permission-denied')return stage==='session'?
  text('A conta entrou, mas não recebeu acesso ao mapa da campanha.','账号已登录，但没有战役地图的访问权限。'):
  text('Não foi possível consultar a autorização da conta.','无法查询账号授权。');
 if(['unavailable','deadline-exceeded','auth/network-request-failed'].includes(error.code)||stage==='connection')
  return text('Sem conexão com o serviço da campanha. Tente novamente.','无法连接战役服务，请重试。');
 return stage==='session'?text('A conta entrou, mas a sessão do personagem não pôde ser aberta.','账号已登录，但无法打开角色的战役会话。'):
  text('Não foi possível verificar o acesso à campanha.','无法核实战役访问权限。');
}

async function cloudCampaignGuestLogin(form,resume=false){
 if(cloudCampaign.pending||cloudCampaign.active)return;
 cloudCampaign.pending=true;
 sessionStatus(cloudCampaignText('Entrando na campanha…','正在进入战役…'));
 let stage='connection';
 try{
  const cloud=await connectCloudCampaign();
  const {store,db,auth,authSdk}=cloud;
  stage='account';
  const credentials=[form.elements.email.value.trim(),form.elements.password.value];
  const choices=form.elements.actor;
  let actorId=choices.hidden?'':choices.value;
  if(!actorId&&!resume){
   try{await authSdk.setPersistence(auth,authSdk.browserSessionPersistence);}
   catch(error){
    if(!['auth/web-storage-unsupported','auth/operation-not-supported-in-this-environment'].includes(error.code))throw error;
    await authSdk.setPersistence(auth,authSdk.inMemoryPersistence);
   }
   await authSdk.signInWithEmailAndPassword(auth,...credentials);
   form.elements.password.value='';
  }
  const user=auth.currentUser;
  if(!user){sessionStatus('');return;}
  const access=(await store.getDocFromServer(store.doc(db,'mesa2dPlayerAccess',user.uid))).data();
  if(!actorId&&!resume&&(!access?.actorIds?.length||mesaPreviewActor||mesaLiveActor||
    mesaPageParams.get('destino')==='ver')&&await enterCloudCampaignMaster(cloud,user,credentials))return;
  if(mesaPreviewActor||mesaLiveActor)throw Error('master-required');
  if(mesaPageParams.get('destino')==='oficina'&&(access?.approved===true||access?.actorIds?.length)){
   location.replace(mesaEntryUrl({oficina:'1'}));return;
  }
  if(mesaPageParams.get('destino')==='ver')throw Error('master-required');
  if(!access?.actorIds?.length)throw Error(access?.approved?'approved-no-character':'pending-approval');
  const id=access.campaignId;
  if(typeof id!=='string'||!id||id.includes('/'))throw Error('no-character');
  const sheets=await Promise.allSettled(access.actorIds.map(async actorId=>{
   const doc=await store.getDocFromServer(cloudCampaignRef(cloud,id,'actors',actorId));
   if(!doc.exists())throw Error('no-character');
   const actor=readCloudActorSheet(doc.data());
   if(actor?.id!==actorId)throw Error('no-character');
   return {actorId,actor};
  }));
  const available=sheets.filter(result=>result.status==='fulfilled').map(result=>result.value);
  if(!available.length){
   const failure=sheets.find(result=>result.status==='rejected'&&
    ['unavailable','deadline-exceeded','permission-denied'].includes(result.reason?.code));
   throw failure?.reason||Error('no-character');
  }
  if(!actorId&&available.length>1){
   choices.replaceChildren(...available.map(({actorId,actor})=>new Option(actor.name,actorId)));
   choices.hidden=false;form.elements.email.disabled=true;form.elements.password.disabled=true;
   form.classList.add('choosing-character');
   sessionStatus(cloudCampaignText('Escolha seu personagem.','请选择你的角色。'));
   return;
  }
  actorId=actorId||available[0].actorId;
  const actor=available.find(entry=>entry.actorId===actorId)?.actor;
  if(!actor)throw Error('no-character');
  stage='session';
  await loadCloudGuestActor(cloud,user,id,actorId,actor);
 }catch(error){
  stopCloudCampaign();
  form.elements.actor.hidden=true;
  form.elements.email.disabled=false;form.elements.password.disabled=false;
  form.classList.remove('choosing-character');
  guestToken=null;guestActorId=null;guestLastUpdate=0;
  console.warn('Campaign login failed',stage,error.code||error.name);
  const dialog=document.getElementById('playerSessionLogin');
  if(!dialog.open)dialog.showModal();
  sessionStatus(campaignLoginFailure(error,stage));
 }finally{cloudCampaign.pending=false;}
}
function cloudGuestMapPending(actor=activeActor()){
 if(!guestPage||!cloudCampaign.active||cloudPractice||mesaPreviewActor||!actor||actor.id!==cloudCampaign.actorId)return false;
 const position=cloudKnownPositions.get(actor.id);
 return Boolean(position?.sceneId&&position.sceneId!==actor.sceneId);
}

function showCloudTravelStatus(message){
 const status=document.getElementById('cloudTravelStatus');
 if(status.textContent!==message)status.textContent=message;
 status.hidden=!message;
}

function clearCloudGuestTravel(){
 if(!cloudGuestTravel)return;
 cloudGuestTravel=null;
 showCloudTravelStatus('');
}

function tickCloudGuestTravel(actor){
 if(!cloudGuestMapPending(actor)){
  clearCloudGuestTravel();
  return false;
 }
 const {sceneId}=cloudKnownPositions.get(actor.id),id=cloudCampaign.id;
 if(cloudGuestTravel?.actor!==actor||cloudGuestTravel.sceneId!==sceneId){
  cloudGuestTravel={actor,sceneId,loading:false,retryAt:0};
  releaseMapKeys();
 }
 const travel=cloudGuestTravel;
 if(travel.loading||performance.now()<travel.retryAt)return true;
 travel.loading=true;
 showCloudTravelStatus(sessionLabel('Carregando o mapa de destino…','正在加载目的地地图…'));
 connectCloudCampaign().then(cloud=>loadCloudGuestDestination(cloud,id,travel)).catch(()=>{
  if(cloudGuestTravel===travel)
   showCloudTravelStatus(sessionLabel('Mapa de destino indisponível. Tentando novamente…','目的地地图暂不可用，正在重试…'));
 }).finally(()=>{
  travel.loading=false;
  travel.retryAt=performance.now()+2000;
 });
 return true;
}

async function readCloudSceneSnapshot(sceneData,sceneId){
 if(!sceneData?.snapshot)throw Error('no-scene');
 let snapshot;
 try{snapshot=JSON.parse(await unpackMesaCloudSnapshot(sceneData.snapshot));}
 catch{throw Error('invalid-scene');}
 if(!Array.isArray(snapshot?.entities)||!snapshot.scene?.floors?.length)throw Error('invalid-scene');
 if(sceneId===RIVER_RUINS)applyCloudRiverScene(snapshot.scene,sceneData);
 return snapshot;
}

async function loadCloudGuestDestination(cloud,id,travel){
 const {sceneId,actor}=travel;
 const isCurrent=()=>cloudGuestTravel===travel&&cloudCampaign.active&&cloudCampaign.id===id&&
  activeActor()===actor&&cloudKnownPositions.get(actor.id)?.sceneId===sceneId;
 if(!isCurrent())return;
 const doc=await cloud.store.getDocFromServer(cloudCampaignRef(cloud,id,'scenes',sceneId));
 if(!isCurrent())return;
 const sceneData=doc.data();
 const snapshot=await readCloudSceneSnapshot(sceneData,sceneId);
 // Position and character updates keep arriving while the next map loads.
 if(!isCurrent())return;
 const position=cloudKnownPositions.get(actor.id);
 if(!snapshot.scene.floors[position.floor])throw Error('invalid-destination');
 for(const key of ['worldDay','worldCalendarEpoch','daylightMinute','timeOfDay'])snapshot[key]=state[key];
 const others=hydrateCloudSceneActors(snapshot.entities.filter(ent=>ent?.id&&ent.id!==actor.id),sceneId,snapshot.scene,actor.id);
 snapshot.entities=others.concat(actor);
 snapshot.activeSceneId=sceneId;snapshot.selectedEntityId=actor.id;snapshot.currentFloor=position.floor;
 clearTransientStairClimbs(snapshot.entities);
 Object.assign(actor,{...cloudCampaignPosition(position),sceneId,floor:position.floor});
 if(position.appearance)actor.appearance=position.appearance;
 releaseMapKeys();
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
 clearCloudActionFeedback();
 clearCloudGuestTravel();
 Object.assign(cloudCampaign,{committed:{...cloudCampaignPosition(actor),floor:actor.floor},transition:null,
  nextWrite:0,stairs:sceneData.stairs||null,liveScene:null});
 applyCloudCampaignWeather(snapshot.scene,sceneId);
 setOnlineMusic(cloudCampaign.music?.[sceneId]);
 installPlayerSnapshot({snapshot});
 recoverBlockedWalkingStart(actor);
 updateFloorLabel();recenterView(true);
 watchCloudCampaignScene(cloud,id,sceneId,sceneData.snapshot);
 watchCloudLiveScene(cloud,id,sceneId);
 document.getElementById('campaignSyncStatus').textContent=cloudCampaignText('Campanha conectada','战役已连接');
}

function readCloudActorSheet({sheet,calicoSurvey,riverProgress}){
 const actor=JSON.parse(sheet);
 if(actor){
  mergeCalicoSurvey(actor,calicoSurvey);
  mergeRiverProgress(actor,riverProgress);
 }
 return actor;
}

async function loadCloudGuestActor(cloud,user,id,actorId,actor=null,expectedPractice=null){
 const {store,db}=cloud;
 const masterView=Boolean(mesaPreviewActor||mesaLiveActor);
 const mapState=store.getDocsFromServer(store.collection(db,'mesa2dCampaigns',id,'positions')).then(async positions=>{
  const position=positions.docs.find(doc=>doc.id===actorId)?.data();
  if(!position)throw Error('no-position');
  const sceneDoc=await store.getDocFromServer(cloudCampaignRef(cloud,id,'scenes',position.sceneId));
  return {positions,position,sceneData:sceneDoc.data()};
 });
 // Only the map read depends on positions. Start the optional reads while it loads.
 const [sheet,{positions,position,sceneData},environmentDoc,walletDoc]=await Promise.all([
  actor?null:store.getDocFromServer(cloudCampaignRef(cloud,id,'actors',actorId)),
  mapState,
  masterView?null:store.getDocFromServer(cloudCampaignRef(cloud,id,'scenes',cloudEnvironmentDoc)).catch(()=>null),
  store.getDocFromServer(cloudCampaignRef(cloud,id,'wallets',actorId)).catch(()=>null)
 ]);
 if(!actor){
  if(!sheet.exists())throw Error('no-character');
  actor=readCloudActorSheet(sheet.data());
 }
 const environment=environmentDoc?.data();
 const practice=!masterView&&!cloudHostIsOnline(environment);
 const snapshot=await readCloudSceneSnapshot(sceneData,position.sceneId);
 if(expectedPractice!==null){
  // Keep the current session when presence could not confirm the requested switch.
  if(!environmentDoc||!cloudCampaign.active||cloudCampaign.id!==id||cloudCampaign.actorId!==actorId||
     cloudPractice===practice||practice!==expectedPractice||
     practice&&cloudHostIsOnline({hostSeenAt:cloudHostSeenAt}))return;
 }
  // A published character may predate migrations run on the Master's local bank.
  normalizeD100Character(actor);
 const wallet=walletDoc?.data();
 // Restore campaign items before checking which saved equipment can still be worn.
 if(wallet)applyCloudMarketWallet(actor,wallet);
  snapshot.entities=snapshot.entities.filter(ent=>ent?.id&&ent.id!==actorId).concat(actor);
  clearTransientStairClimbs(snapshot.entities);
  const floor=snapshot.scene.floors[position.floor]?position.floor:
   snapshot.scene.floors[actor.floor]?actor.floor:0;
  Object.assign(actor,{...cloudCampaignPosition(position),sceneId:position.sceneId,floor});
  snapshot.entities=hydrateCloudSceneActors(snapshot.entities,position.sceneId,snapshot.scene,actorId);
  snapshot.selectedEntityId=actorId;snapshot.currentFloor=actor.floor;
  const appearanceKey=mesaPreviewActor||mesaLiveActor||practice?null:'mesa2d-appearance:'+user.uid+':'+actorId;
  let loadoutResultAt=0;
  try{
   const localAppearance=appearanceKey?JSON.parse(localStorage.getItem(appearanceKey)||'null'):null;
   if(!position.appearance&&localAppearance)actor.appearance={...actor.appearance,...localAppearance};
  }catch{}
  if(position.appearance)actor.appearance=position.appearance;
  try{
   const saved=appearanceKey?JSON.parse(localStorage.getItem(appearanceKey+':equipment')||'null'):null;
   if(saved?.equipment){
    if(Number.isFinite(saved.loadoutResultAt))loadoutResultAt=saved.loadoutResultAt;
    if(saved.wearableColors)actor.wearableColors=saved.wearableColors;
    restoreCloudInventoryCells(actor,saved);
    actor.equipment=Object.fromEntries(Object.entries(saved.equipment).filter(([slot,name])=>
     Object.hasOwn(characterSlots,slot)&&actor.inventory.includes(name)&&canEquipInSlot(name,slot)));
    actor.armorHelmetOff=saved.armorHelmetOff===fullBodyArmorName(actor)?saved.armorHelmetOff:null;
    if(saved.equipmentLights)actor.equipmentLights=Object.fromEntries(Object.entries(saved.equipmentLights).filter(([slot,name])=>
     ['head','wrist','hand','leftHand'].includes(slot)&&equipmentLightCapable(actor,slot)&&equipmentLightItem(actor,slot)===name));
   }
  }catch{}
  if(practice){
   for(const creature of snapshot.entities.filter(entity=>entity.type==='npc'&&combatCreature(entity))){
    creature.attrs??={FOR:10,DES:10,CON:10};
    creature.hunger??=100;
    creature.autoCreatureAttack??=creature.attitude!=='Aliado';
   }
  }
  if(expectedPractice!==null){
   releaseMapKeys();
   for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  }
  stopCloudCampaign();
  for(const doc of positions.docs)cloudKnownPositions.set(doc.id,doc.data());
 if(wallet&&!practice)cloudMarketWallets.set(actorId,wallet);
  guestAppearanceKey=appearanceKey;
  cloudPractice=practice;
  const hostSeenAt=campaignTimestamp(environment?.hostSeenAt||environment?.sentAt);
  cloudHostSeenAt=hostSeenAt;
  Object.assign(cloudCampaign,{active:true,id,actorId,committed:{...cloudCampaignPosition(actor),floor:actor.floor},
   nextWrite:0,nextRestAction:0,loadoutResultAt,stairs:sceneData.stairs||null});
  document.body.classList.toggle('cloud-practice',practice);
  if(!mesaPreviewActor&&!mesaLiveActor){
   document.querySelector('.brand').textContent=practice?sessionLabel('Mesa RPG 2D · Treino','星际桌游 · 练习'):
    sessionLabel('Mesa RPG 2D · Ao vivo','星际桌游 · 联机');
   document.getElementById('campaignSyncStatus').textContent=practice?
    sessionLabel('Mestre ausente. As ações deste treino são descartadas ao voltar à campanha.',
     '主持人离线。返回战役时，练习中的变化会被丢弃。'):'';
  }
  document.body.classList.toggle('guest-appearance',!mesaPreviewActor&&!practice);
  guestActorId=actorId;guestToken='firebase';
  installPlayerSnapshot({snapshot});
  if(expectedPractice===false){
   for(let i=localRolls.length-1;i>=0;i--)if(localRolls[i].practice)localRolls.splice(i,1);
   showRollResults();
  }
  if(practice&&position.sceneId==='scene_1'){
   // Practice gets fresh expedition maps, attached only to routes present in the published map.
   const bank={scenes:state.scenes,entities:state.entities};
   if(snapshot.scene.sanctuaryPassage?.destination===CALICO_SANCTUARY)installCalicoSanctuary(bank);
   if(snapshot.scene.investigationPassage?.destination===RIVER_RUINS)installRiverRuins(bank);
  }
  if(mesaPreviewActor||practice)correctLocalUnsupportedFloor(actor);
  if(recoverBlockedWalkingStart(actor)&&!mesaPreviewActor)cloudCampaign.nextWrite=0;
  recenterView(true);
  watchCloudCampaignEnvironment(cloud,id);
  if(!practice){
   watchCloudCampaignPositions(cloud,id);
   watchCloudCampaignScene(cloud,id,position.sceneId,sceneData.snapshot);
   watchCloudLiveScene(cloud,id,position.sceneId);
  }
  if(mesaPageParams.has('mercado'))openCharacterMarket();
}
async function resumeMesaMasterPreview(){
 const actorId=mesaPreviewActor||mesaLiveActor;
 if(!actorId)return;
 try{
  const cloud=await connectCloudCampaign();
  const user=cloud.auth.currentUser;
  if(!await isCloudMaster(cloud,user))throw Error('master-required');
  await loadCloudGuestActor(cloud,user,user.uid,actorId);
 }catch(error){
  const message=error.message==='master-required'?
   sessionLabel('Entre com a conta do Mestre para abrir esta visão.','请用主持人账号登录此视角。'):
   ['no-character','no-scene'].includes(error.message)?
   sessionLabel('Publique este personagem e seu cenário em Acesso de jogador.','请在「玩家访问」里发布此角色和地图。'):
   sessionLabel('Não foi possível carregar esta visão. Confira a conexão e tente novamente.','无法加载此视角，请检查连接后重试。');
  sessionStatus(message);
 }
}
function cloudStairLinks(scene){
 const links={};
 for(const [floorIndex,floor] of scene.floors.entries()){
  for(const [stairIndex,stair] of floor.stairs.entries()){
   const other=findStairCounterpart(scene,floorIndex,stair);
   if(other&&other.index!==floorIndex)links[floorIndex+'_'+stairIndex]={
    from:floorIndex,to:other.index,x:stair.x,y:stair.y,arrivalX:other.stair.x,arrivalY:other.stair.y
   };
  }
 }
 return links;
}
function cloudStairKey(actor,stair){
 return actor.floor+'_'+getScene().floors[actor.floor].stairs.indexOf(stair);
}
function cloudCanUseStair(actor,stair){
 return !guestPage||!cloudCampaignEnabled||Boolean(cloudCampaign.stairs?.[cloudStairKey(actor,stair)]);
}
function recordCloudStairTransfer(actor,key,origin){
 if(!guestPage||!cloudCampaignEnabled||mesaPreviewActor||cloudPractice)return;
 cloudCampaign.transition={key,origin};
 cloudCampaign.nextWrite=0;
}
function interactCloudCampaignStair(){
 const actor=activeActor();
 if(!cloudCampaign.active||!actor||cloudCampaign.transition||actor.stairClimb||actor.hp<=0||
   actorIncapacitated(actor)||actor.sleepPose||actor.seatPose||liftRides.has(actor))return false;
 const floor=getScene().floors[actor.floor];
 const stair=floor?.stairs.find(candidate=>Math.hypot(candidate.x-actor.x,candidate.y-actor.y)<48);
 if(!stair)return false;
 if(!cloudCanUseStair(actor,stair)){
  worldNotice(cloudCampaignText('O Mestre precisa publicar este mapa novamente para sincronizar a escada.','主持人需要重新发布地图才能同步这段楼梯。'));
  return true;
 }
 transferOnStair(actor,stair);
 return true;
}
const cloudMasterPositionQueue=new Map();
let cloudMasterPositionBusy=false,cloudMasterPositionNext=0;
function queueMasterPosition(actor,before){
 if(guestPage||!cloudCampaign.id||actor?.type!=='pc'||!cloudKnownPositions.has(actor.id))return;
 const position={...cloudCampaignPosition(actor),floor:actor.floor,sceneId:actor.sceneId};
 if(position.x===before.x&&position.y===before.y&&position.floor===before.floor)return;
 cloudMasterPositionQueue.set(actor.id,position);
}
function tickCloudMasterPositions(){
 const now=performance.now();
 const id=cloudCampaign.id;
 if(guestPage||!id||cloudMasterPositionBusy||now<cloudMasterPositionNext||!cloudMasterPositionQueue.size)return;
 cloudMasterPositionNext=now+450;
 cloudMasterPositionBusy=true;
 const pending=[...cloudMasterPositionQueue];
 connectCloudCampaign().then(async cloud=>{
  if(cloud.auth.currentUser?.uid!==id)return;
  for(const [actorId,position] of pending){
   const ref=cloudCampaignRef(cloud,id,'positions',actorId);
   await cloud.store.runTransaction(cloud.db,async transaction=>{
    const current=(await transaction.get(ref)).data();
    if(current?.sceneId!==position.sceneId)return;
    const revision=current.revision+1;
    transaction.update(ref,{...position,revision,masterRevision:revision});
   });
   if(cloudMasterPositionQueue.get(actorId)===position)cloudMasterPositionQueue.delete(actorId);
  }
 }).catch(()=>{cloudMasterPositionNext=performance.now()+2500;}).finally(()=>{cloudMasterPositionBusy=false;});
}
function cloudMovementFields(previous,coordinates,running){
 const revision=previous.revision+1;
 return {...coordinates,revision,
  ...(mesaLiveActor?{masterRevision:revision}:{}),
  ...(cloudWorldActionsReady&&(running||Object.hasOwn(previous,'running'))?{running}:{})};
}
function tickCloudCampaignMovement(elapsed){
 if(!cloudCampaign.active||!guestPage||cloudPracticeSwitching)return;
 applyCloudCampaignClock();
 const actor=activeActor();
 if(!actor)return;
 if(tickCloudGuestTravel(actor))return;
 const blocked=actor.hp<=0||actorIncapacitated(actor);
 if(blocked){
  const moving=playerControls.slice(0,8).some(key=>keys[key]);
  const notice=!moving?'':actor.hp<=0?
   sessionLabel('Personagem caído. O Mestre pode restaurar seus PV.','角色生命值已耗尽，请让主持人恢复。'):exertionMessage(actor);
  if(notice&&notice!==cloudBlockedMoveNotice)worldNotice(notice);
  cloudBlockedMoveNotice=notice;
 }else{
  cloudBlockedMoveNotice='';
  if(!cloudCampaign.transition&&!(actor.jumpUntil>performance.now())&&
    (actor.stairClimb||!document.querySelector('dialog[open]')&&playerControls.slice(0,8).some(key=>keys[key]))){
   if((actor.seatPose||actor.sleepPose)&&!mesaPreviewActor&&!cloudPractice){
    if(performance.now()>=cloudCampaign.nextRestAction){
     cloudCampaign.nextRestAction=performance.now()+1800;
     submitCloudWorldAction('interact',{});
    }
   }else if(cloudPractice||mesaPreviewActor||actor.sceneId!==RIVER_RUINS||riddenDragon(actor)||
      !triggerRiverTrap(actor,getScene().floors[actor.floor]))
    stepControlledActor(actor,elapsed,keys,!cloudPractice&&!cloudCampaign.stairs);
  }
 }
 if(mesaPreviewActor||cloudPractice)return;
 const now=performance.now();
 // A completed stair transfer still needs to be saved if the player is now incapacitated.
 const canSavePosition=cloudCampaign.transition||!blocked&&!actor.seatPose&&!actor.sleepPose;
 if(canSavePosition&&!cloudCampaign.pending&&!actionPositionSending&&now>=cloudCampaign.nextWrite)
  persistCloudCampaignPosition(actor,now);
 if(!blocked)tickCloudPlayerPresence(actor);
}
function persistCloudCampaignPosition(actor,now){
 const next={...cloudCampaignPosition(actor),floor:actor.floor};
 // A frame of the climb is only an animation. Until landing, save the stair entrance.
 if(actor.stairClimb){
  next.x=actor.stairClimb.fromX;
  next.y=actor.stairClimb.fromY;
 }
 const transition=cloudCampaign.transition;
 if(!transition&&cloudPositionFields.every(field=>next[field]===cloudCampaign.committed[field]))return;
 cloudCampaign.pending=true;
 cloudCampaign.nextWrite=now+900;
 const id=cloudCampaign.id;
 const sceneId=actor.sceneId;
 const masterRevision=cloudKnownPositions.get(actor.id)?.masterRevision;
 const running=actor.stepRunning===true;
 const retryMessage=cloudCampaignText('Conexão interrompida. Tentando salvar a posição…','连接中断，正在重试保存位置…');
 cloudMovementWrite=connectCloudCampaign().then(async cloud=>{
  const ref=cloudCampaignRef(cloud,id,'positions',actor.id);
  return cloud.store.runTransaction(cloud.db,async transaction=>{
   const previous=(await transaction.get(ref)).data();
   const originFloor=transition?.origin.floor??next.floor;
   if(!previous)throw Error('position-changed');
   if(previous.sceneId!==sceneId) return previous;
   if(previous.masterRevision!==masterRevision)throw Error('master-moved');
   // A previous attempt may have committed even if the client lost its acknowledgement.
   if(transition&&previous.floor===next.floor&&previous.stairLink===transition.key&&
      cloudPositionFields.every(field=>previous[field]===next[field]))return;
   if(previous.floor!==originFloor)throw Error('position-changed');
   const {floor,...coordinates}=next;
   transaction.update(ref,{...cloudMovementFields(previous,coordinates,running),
    ...(transition?{floor,stairLink:transition.key}:{})});
  });
 }).then(position=>{
  if(activeActor()!==actor||cloudCampaign.id!==id||actor.sceneId!==sceneId)return;
  if(position){
   if(position.revision>=(cloudKnownPositions.get(actor.id)?.revision??-1))cloudKnownPositions.set(actor.id,position);
   return;
  }
  if(cloudCampaign.id===id&&(mesaLiveActor||cloudKnownPositions.get(actor.id)?.masterRevision===masterRevision)){
   cloudCampaign.committed=next;
   if(cloudCampaign.transition===transition)cloudCampaign.transition=null;
   if(document.getElementById('playerSessionStatus').textContent===retryMessage)sessionStatus('');
  }
 }).catch(error=>{
  if(activeActor()!==actor||cloudCampaign.id!==id||cloudGuestMapPending(actor)||error.message==='master-moved'||cloudKnownPositions.get(actor.id)?.masterRevision!==masterRevision)return;
  if(transition&&error.code==='permission-denied'){
   Object.assign(actor,transition.origin);
   state.currentFloor=actor.floor;
   updateFloorLabel();recenterView(true);
   cloudCampaign.transition=null;
   worldNotice(cloudCampaignText('A troca de andar não foi salva. Verifique as regras do Firestore e publique o mapa novamente.','楼层切换未保存。请检查 Firestore 规则并重新发布地图。'));
   return;
  }
  if(error.code==='permission-denied'||error.message==='position-changed'){
   stopCloudCampaign();guestToken=null;guestActorId=null;guestLastUpdate=0;
   const dialog=document.getElementById('playerSessionLogin');
   if(!dialog.open)dialog.showModal();
   sessionStatus(cloudCampaignText('O acesso ou a posição mudou. Entre novamente.','访问权限或位置已变更，请重新登录。'));
  }else sessionStatus(retryMessage);
 }).finally(()=>{cloudCampaign.pending=false;cloudMovementWrite=null;});
 return cloudMovementWrite;
}
function campaignPublicationScenes(actors){
 const scenes=new Map();
 for(const {actor} of actors)if(!scenes.has(actor.sceneId))scenes.set(actor.sceneId,actor);
 // A Map iterator also visits destinations discovered while processing its entries.
 for(const [sceneId,actor] of scenes){
  const scene=state.scenes[sceneId];
  for(const kind of ['sanctuaryPassage','investigationPassage']){
   const next=scene[kind]?.destination;
   const destination=Object.hasOwn(state.scenes,next)?state.scenes[next]:null;
   if(destination?.floors?.[0]&&destination[kind]?.destination===sceneId&&!scenes.has(next))
    scenes.set(next,actor);
  }
 }
 return scenes;
}

async function publishCloudCampaign(cloud,output){
 if(mesaBankWriteBlocked||state.recoveredPublishedOnly){
  output.textContent=cloudCampaignText('Abra o banco completo antes de publicar a campanha.','请先载入完整存档，再发布战役。');
  return;
 }
 const owner=cloud.auth.currentUser;
 if(!owner||owner.isAnonymous)throw Error('owner-required');
 const id=owner.uid;
 const {store,db}=cloud;
 const campaign=cloudCampaignRef(cloud,id);
 const candidates=state.entities.filter(ent=>ent.type==='pc'&&state.scenes[ent.sceneId]?.floors[ent.floor]);
 const linked=await Promise.all(candidates.map(async actor=>{
  const sourceId=actor.id.startsWith('mesa-pc-')?actor.id.slice('mesa-pc-'.length):null;
  if(!sourceId||sourceId.includes('/'))return null;
  const original=await store.getDocFromServer(store.doc(db,'personagens',sourceId));
  const ownerUid=original.data()?.dono;
  return typeof ownerUid==='string'&&ownerUid?{actor,sourceId,ownerUid}:null;
 }));
 const actors=linked.filter(Boolean);
 if(!actors.length){
  output.textContent=cloudCampaignText('Importe fichas da Mesa original e coloque-as no mapa.','请导入原版角色卡并将角色放在地图上。');
  return;
 }
 const accessByOwner=new Map();
 const scenes=new Map();
 const sheets=new Map();
 for(const {actor,ownerUid} of actors){
  const actorIds=accessByOwner.get(ownerUid)||[];
  actorIds.push(actor.id);accessByOwner.set(ownerUid,actorIds);
  const sheet=JSON.stringify(actor);
  if(new TextEncoder().encode(sheet).length>800000)throw Error('sheet-too-large');
  sheets.set(actor.id,sheet);
 }
 for(const [sceneId,actor] of campaignPublicationScenes(actors)){
  const snapshot=playerSnapshot(actor,{publicOnly:true,sceneId});
  scenes.set(sceneId,{
   snapshot:await packMesaCloudSnapshot(JSON.stringify(snapshot)),
   stairs:cloudStairLinks(state.scenes[sceneId])
  });
 }
 await store.setDoc(campaign,{ownerUid:id,name:state.scenes[state.activeSceneId].name});
 const savedPositions=await store.getDocsFromServer(store.collection(db,'mesa2dCampaigns',id,'positions'));
 const positions=new Map(savedPositions.docs.map(doc=>[doc.id,doc.data()]));
 const savedWallets=await store.getDocsFromServer(store.collection(db,'mesa2dCampaigns',id,'wallets')).catch(error=>{
  if(error.code==='permission-denied')return null;
  throw error;
 });
 const walletIds=new Set(savedWallets?.docs.map(doc=>doc.id));
 const savedDoors=await store.getDocsFromServer(store.collection(db,'mesa2dCampaigns',id,'doors')).catch(error=>{
  if(error.code==='permission-denied')return null;
  throw error;
 });
 const doorStates=new Map(savedDoors?.docs.map(doc=>[doc.id,doc.data()]));
 const previousAccess=await store.getDocsFromServer(store.collection(db,'mesa2dPlayerAccess'));
 const batch=store.writeBatch(db);
 if(savedDoors)for(const sceneId of scenes.keys()){
  state.scenes[sceneId].floors.forEach((floor,index)=>{
   for(const door of floor.doors){
    const key=cloudDoorId(sceneId,index,door);
    const past=doorStates.get(key);
    const locked=Boolean(door.lockCode||door.keyId||door.facilityDoor);
    if(past&&past.locked===locked)continue;
    batch.set(cloudCampaignRef(cloud,id,'doors',key),{
     sceneId,floor:index,x:door.x,y:door.y,locked,open:Boolean(door.open)
    });
   }
  });
 }
 for(const [sceneId,data] of scenes)batch.set(cloudCampaignRef(cloud,id,'scenes',sceneId),data,{merge:true});
 if(savedWallets){
  const prices=Object.fromEntries(marketItems.map(item=>[item.id,{
   name:item.nome,buy:Number(item.preco),sell:marketResalePrice(item.nome)
  }]));
  const savedCatalog=await store.getDocFromServer(cloudCampaignRef(cloud,id,'market','catalog'));
  batch.set(cloudCampaignRef(cloud,id,'market','catalog'),{prices:{...prices,...savedCatalog.data()?.prices}});
 }
 for(const {actor,sourceId} of actors){
  if(savedWallets&&!walletIds.has(actor.id)){
   batch.set(cloudCampaignRef(cloud,id,'wallets',actor.id),{
    credits:Math.max(0,Math.trunc(Number(actor.credits)||0)),items:marketInventoryCounts(actor.inventory||[]),revision:0
   });
  }
  batch.set(cloudCampaignRef(cloud,id,'actors',actor.id),{sheet:sheets.get(actor.id),sourceId},{merge:true});
  const previous=positions.get(actor.id);
  if(!previous||previous.sceneId!==actor.sceneId||previous.floor!==actor.floor){
   batch.set(cloudCampaignRef(cloud,id,'positions',actor.id),{type:'pc',sceneId:actor.sceneId,floor:actor.floor,
    ...cloudCampaignPosition(actor),...(previous?.appearance?{appearance:previous.appearance}:{}),revision:(previous?.revision??-1)+1});
  }
  positions.delete(actor.id);
 }
 for(const actorId of positions.keys())batch.delete(cloudCampaignRef(cloud,id,'positions',actorId));
 for(const doc of previousAccess.docs){
  if(doc.data().campaignId!==id||accessByOwner.has(doc.id))continue;
  if(doc.data().approved===true)batch.set(doc.ref,{approved:true});
  else batch.delete(doc.ref);
 }
 for(const [ownerUid,actorIds] of accessByOwner){
  batch.set(store.doc(db,'mesa2dPlayerAccess',ownerUid),{campaignId:id,actorIds},{merge:true});
 }
 await batch.commit();
 cloudCampaign.id=id;
 cloudLiveSent.clear();
 cloudLiveStrikes.clear();
 cloudLivePriorityNext=0;
 cloudLiveNext=0;
 cloudEnvironmentCheck=0;
 cloudEnvironmentLast=null;
 watchCloudCampaignPositions(cloud,id);
 tickCloudCampaignEnvironment();
 output.textContent=cloudCampaignText(
  'Personagens publicados: '+actors.length+'. Mapas: '+scenes.size+'. Sem vínculo: '+(candidates.length-actors.length)+'.',
  '已发布角色：'+actors.length+'。地图：'+scenes.size+'。未关联角色：'+(candidates.length-actors.length)+'。');
}
function openCloudCampaignHost(){
 const dialog=document.getElementById('playerSessionHost');
 const select=dialog.querySelector('select');
 select.replaceChildren(...state.entities.filter(actor=>actor.type==='pc'&&state.scenes[actor.sceneId]?.floors[actor.floor])
  .map(actor=>new Option(actor.name,actor.id)));
 dialog.querySelector('a').href=playerLink().href;
 dialog.querySelector('output').textContent='';
 dialog.showModal();
}
async function resumeCloudCampaignHost(){
 if(mesaBankWriteBlocked||state.recoveredPublishedOnly)return;
 const cloud=await connectCloudCampaign();
 const user=cloud.auth.currentUser;
 if(!user||user.isAnonymous)return;
 const campaign=await cloud.store.getDocFromServer(cloudCampaignRef(cloud,user.uid));
 if(!campaign.exists()||campaign.data().ownerUid!==user.uid||cloudCampaign.id)return;
 cloudCampaign.id=user.uid;
 watchCloudCampaignPositions(cloud,user.uid);
 tickCloudCampaignEnvironment();
 tickCloudLiveScene();
}
function initCloudCampaign(){
 if(!cloudCampaignEnabled)return;
 if(guestPage){
  const dialog=document.getElementById('playerSessionLogin');
  dialog.classList.add('mesa-account-login');
  const form=dialog.querySelector('form');
  const title=dialog.querySelector('h3');
  const language=document.createElement('select');
  language.className='ctrl mesa-login-language';
  language.append(new Option('Português','pt-BR'),new Option('中文','zh-CN'));
  language.value=siteLanguage;
  title.before(language);
  const label=form.querySelector('label');
  const fields=document.createElement('div');
  label.replaceWith(fields);
  fields.className='mesa-login-fields';
  const email=document.createElement('input');email.type='email';email.name='email';email.required=true;email.className='ctrl';
  email.autocomplete='username';
  const password=document.createElement('input');password.type='password';password.name='password';password.required=true;password.className='ctrl';
  password.autocomplete='current-password';
  const select=document.createElement('select');select.name='actor';select.className='ctrl';select.hidden=true;
  fields.append(email,password);
  fields.after(select);
  const reset=document.createElement('button');reset.type='button';reset.className='btn mesa-login-reset';
  const register=document.createElement('button');register.type='button';register.className='btn mesa-login-reset';
  register.hidden=Boolean(mesaPreviewActor||mesaLiveActor);
  register.onclick=async ()=>{
   if(!email.reportValidity()||!password.reportValidity())return;
   register.disabled=true;
   try{sessionStatus(await registerCloudCampaignAccount(email.value.trim(),password.value));password.value='';}
   catch(error){
    sessionStatus(error.code==='permission-denied'?
     sessionLabel('Cadastro indisponível até o Mestre publicar as novas regras.','请等待主持人发布新版规则后再注册。'):
     error.code==='auth/weak-password'?sessionLabel('Use uma senha com pelo menos seis caracteres.','密码至少需要六个字符。'):
     sessionLabel('Não foi possível concluir o cadastro. Confira o e-mail e a senha.','无法完成注册，请检查邮箱和密码。'));
   }finally{register.disabled=false;}
  };
  form.append(register,reset);
  const localize=()=>{
   title.textContent=cloudCampaignText('D100 · Mesa Estelar','D100 · 星际桌游');
   language.setAttribute('aria-label',cloudCampaignText('Idioma','语言'));
   email.placeholder=cloudCampaignText('E-mail','邮箱');email.setAttribute('aria-label',email.placeholder);
   password.placeholder=cloudCampaignText('Senha','密码');password.setAttribute('aria-label',password.placeholder);
   select.setAttribute('aria-label',cloudCampaignText('Personagem','角色'));
   form.querySelector('[type=submit]').textContent=cloudCampaignText('Entrar','登录');
   reset.textContent=cloudCampaignText('Esqueci minha senha','忘记密码');
   register.textContent=cloudCampaignText('Criar conta','注册账号');
  };
  language.onchange=()=>{setSiteLanguage(language.value,false);localize();};
  reset.onclick=async ()=>{
   if(!email.value.trim()||!email.reportValidity()){email.focus();return;}
   reset.disabled=true;
   try{
    const cloud=await connectCloudCampaign();
    await cloud.authSdk.sendPasswordResetEmail(cloud.auth,email.value.trim());
    sessionStatus(cloudCampaignText('Se a conta existir, você receberá um e-mail para trocar a senha.','如果该账号存在，你会收到重置密码的邮件。'));
   }catch(error){
    sessionStatus(error.code==='auth/user-not-found'?
     cloudCampaignText('Se a conta existir, você receberá um e-mail para trocar a senha.','如果该账号存在，你会收到重置密码的邮件。'):
     cloudCampaignText('Não foi possível enviar o e-mail agora.','暂时无法发送邮件。'));
   }finally{reset.disabled=false;}
  };
  localize();
  return;
 }
 const dialog=document.getElementById('playerSessionHost');
 const output=dialog.querySelector('output');
 const form=document.createElement('form');
 const email=document.createElement('input');email.type='email';email.required=true;email.autocomplete='username';email.className='ctrl';
 email.placeholder=cloudCampaignText('E-mail do Mestre','主持人邮箱');email.setAttribute('aria-label',email.placeholder);
 const password=document.createElement('input');password.type='password';password.required=true;password.autocomplete='current-password';password.className='ctrl';
 password.placeholder=cloudCampaignText('Senha do Mestre','主持人密码');password.setAttribute('aria-label',password.placeholder);
 const login=document.createElement('button');login.className='btn';login.textContent=cloudCampaignText('Entrar na nuvem','登录云端');
 const run=async action=>{
  if(dialog.dataset.pending)return;
  dialog.dataset.pending='true';
  try{await action(await connectCloudCampaign());}
  catch{output.textContent=cloudCampaignText('A operação falhou. Confira o acesso e se o personagem foi publicado.','操作失败。请检查权限及角色是否已发布。');}
  finally{delete dialog.dataset.pending;}
 };
 form.append(email,password,login);
 form.onsubmit=event=>{
  event.preventDefault();
  const secret=password.value;password.value='';
  run(async cloud=>{
   await cloud.authSdk.signInWithEmailAndPassword(cloud.auth,email.value.trim(),secret);
   form.hidden=true;
   output.textContent=cloudCampaignText('Mestre conectado.','主持人已登录。');
   await resumeCloudCampaignHost();
  });
 };
 const publish=characterActionButton(cloudCampaignText('Publicar na nuvem','发布至云端'),()=>{
  run(cloud=>publishCloudCampaign(cloud,output));
 });
 const invite=dialog.querySelector('[onclick="generatePlayerPassword()"]');
 invite.hidden=true;
 dialog.querySelector('p').textContent=cloudCampaignText(
  'Os jogadores entram com a conta da Mesa Estelar e acessam suas próprias fichas publicadas.',
  '玩家使用原有账号登录，并访问已发布的本人角色卡。');
 const approvals=document.createElement('div');
 const review=characterActionButton(sessionLabel('Cadastros pendentes','待批准的注册'),()=>{
  run(cloud=>renderCloudApprovalRequests(cloud,approvals));
 });
 const preview=characterActionButton(sessionLabel('Ver como jogador','以玩家视角查看'),()=>{
  const actorId=dialog.querySelector('select').value;
  if(actorId)window.open(mesaEntryUrl({jogador:'1',previa:actorId}),'_blank','noopener');
 });
 const live=characterActionButton(sessionLabel('Controlar jogador ao vivo','联机控制角色'),()=>{
  const actorId=dialog.querySelector('select').value;
  if(actorId)window.open(mesaEntryUrl({jogador:'1',aoVivo:actorId}),'_blank','noopener');
 });
 invite.before(form,publish,review,preview,live,approvals);
 connectCloudCampaign().then(cloud=>{
  form.hidden=Boolean(cloud.auth.currentUser&&!cloud.auth.currentUser.isAnonymous);
  return resumeCloudCampaignHost();
 }).catch(()=>{});
}
