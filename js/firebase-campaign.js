const cloudCampaign={
 connection:null, id:null, actorId:null, unsubscribe:null, active:false,
 committed:null, pending:false, nextWrite:0, stopEnvironment:null, clock:null
};
const cloudCampaignEnabled=Boolean(globalThis.mesa2dCampaignFirebase);
const cloudPositionFields=['x','y','facingX','facingY'];
function cloudCampaignText(pt,zh){return sessionLabel(pt,zh);}

function connectCloudCampaign(){
 if(!guestPage)return connectMesaCloud().then(cloud=>({...cloud,store:cloud.storeSdk}));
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
function cloudCampaignPosition(actor){
 return Object.fromEntries(cloudPositionFields.map(field=>[field,Number(actor[field])||0]));
}
function applyCloudCampaignPosition(actor,position){
 const moved=actor.x!==position.x||actor.y!==position.y;
 for(const field of cloudPositionFields)actor[field]=position[field];
 if(moved)markEntityWalking(actor,1250);
}
// Environment uses a small document separate from the published map geometry.
const cloudEnvironmentDoc='__ambiente__';
let cloudEnvironmentCheck=0;
let cloudEnvironmentLast=null;
let cloudEnvironmentWriting=false;
let cloudClockEdit=0;

function tickCloudCampaignEnvironment(){
 const now=performance.now();
 if(!cloudCampaignEnabled||guestPage||state.mode!=='gm'||!cloudCampaign.id||
   cloudEnvironmentWriting||now<cloudEnvironmentCheck)return;
 cloudEnvironmentCheck=now+750;
 const id=cloudCampaign.id;
 const weather=Object.fromEntries(Object.entries(state.scenes).map(([sceneId,scene])=>[sceneId,scene.weather||null]));
 const automatic=state.daylightAuto!==false,rate=state.daylightRate||1;
 const signature=JSON.stringify([weather,automatic,rate,state.worldCalendarEpoch,state.windStrength,cloudClockEdit]);
 const minute=worldClockStamp();
 const previous=cloudEnvironmentLast;
 if(previous?.id===id&&previous.signature===signature&&
   (!automatic||minute===previous.minute||now-previous.sentAt<12000))return;
 cloudEnvironmentWriting=true;
 connectCloudCampaign().then(cloud=>{
  if(cloud.auth.currentUser?.uid!==id||cloudCampaign.id!==id)return false;
  return cloud.store.setDoc(cloudCampaignRef(cloud,id,'scenes',cloudEnvironmentDoc),{
   weather,minute,automatic,rate,calendarEpoch:state.worldCalendarEpoch??DEFAULT_WORLD_DATE,
   windStrength:state.windStrength??.35,sentAt:cloud.store.serverTimestamp()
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

function watchCloudCampaignEnvironment(cloud,id,sceneId){
 cloudCampaign.stopEnvironment?.();
 const ref=cloudCampaignRef(cloud,id,'scenes',cloudEnvironmentDoc);
 cloudCampaign.stopEnvironment=cloud.store.onSnapshot(ref,snapshot=>{
  if(cloudCampaign.id!==id||!snapshot.exists())return;
  const environment=snapshot.data();
  const scene=state.scenes[sceneId];
  if(scene&&Object.hasOwn(environment.weather||{},sceneId)){
   const weather=environment.weather[sceneId];
   if(weather)scene.weather=weather;
   else delete scene.weather;
  }
  if(Number.isFinite(environment.windStrength))state.windStrength=environment.windStrength;
  if(!Number.isFinite(environment.minute)||!Number.isFinite(environment.calendarEpoch))return;
  cloudCampaign.clock={
   minute:environment.minute,calendarEpoch:environment.calendarEpoch,automatic:environment.automatic===true,
   rate:Number.isFinite(environment.rate)?environment.rate:1,sentAt:environment.sentAt?.toMillis()??Date.now()
  };
  applyCloudCampaignClock();
 },()=>{cloudCampaign.clock=null;});
}

function jumpCloudCampaignActor(){
 const actor=activeActor();
 if(!cloudCampaign.active||!actor||actor.hp<=0||actorIncapacitated(actor)||actor.sleepPose||actor.seatPose||liftRides.has(actor))return;
 let dx=Number(Boolean(keys.d||keys.arrowright))-Number(Boolean(keys.a||keys.arrowleft));
 let dy=Number(Boolean(keys.s||keys.arrowdown))-Number(Boolean(keys.w||keys.arrowup));
 if(!dx&&!dy){dx=actor.facingX||0;dy=actor.facingY||Number(!dx);}
 if(attemptJump(actor,dx,dy))cloudCampaign.nextWrite=0;
}

function stopCloudCampaign(){
 cloudCampaign.unsubscribe?.();
 cloudCampaign.unsubscribe=null;
 cloudCampaign.stopEnvironment?.();
 cloudCampaign.stopEnvironment=null;
 cloudCampaign.clock=null;
 cloudCampaign.active=false;
 cloudCampaign.id=null;
 cloudCampaign.actorId=null;
 cloudCampaign.committed=null;
}
function watchCloudCampaignPositions(cloud,id){
 cloudCampaign.unsubscribe?.();
 const collection=cloud.store.collection(cloud.db,'mesa2dCampaigns',id,'positions');
 cloudCampaign.unsubscribe=cloud.store.onSnapshot(collection,snapshot=>{
  for(const change of snapshot.docChanges()){
   const position=change.doc.data();
   const actor=state.entities.find(ent=>ent.id===change.doc.id&&ent.sceneId===position.sceneId&&ent.floor===position.floor);
   if(actor&&(!guestPage||actor.id!==cloudCampaign.actorId))applyCloudCampaignPosition(actor,position);
  }
 },()=>{
  stopCloudCampaign();
  if(guestPage){
   guestToken=null;guestActorId=null;guestLastUpdate=0;
   const dialog=document.getElementById('playerSessionLogin');
   if(!dialog.open)dialog.showModal();
   sessionStatus(cloudCampaignText('Sincronização interrompida. Confira a conexão e entre novamente.','同步已中断。请检查连接后重新登录。'));
  }
 });
}
async function cloudCampaignGuestLogin(form){
 if(cloudCampaign.pending||cloudCampaign.active)return;
 cloudCampaign.pending=true;
 sessionStatus(cloudCampaignText('Entrando na campanha…','正在进入战役…'));
 try{
  const cloud=await connectCloudCampaign();
  const {store,db,auth,authSdk}=cloud;
  const credentials=[form.elements.email.value.trim(),form.elements.password.value];
  const choices=form.elements.actor;
  let actorId=choices.hidden?'':choices.value;
  if(!actorId){
   await authSdk.setPersistence(auth,authSdk.browserSessionPersistence);
   await authSdk.signInWithEmailAndPassword(auth,...credentials);
   form.elements.password.value='';
  }
  const user=auth.currentUser;
  const access=(await store.getDocFromServer(store.doc(db,'mesa2dPlayerAccess',user.uid))).data();
  if(!access?.actorIds?.length)throw Error('no-character');
  const id=access.campaignId;
  const sheets=await Promise.allSettled(access.actorIds.map(async actorId=>{
   const doc=await store.getDocFromServer(cloudCampaignRef(cloud,id,'actors',actorId));
   return {actorId,actor:JSON.parse(doc.data().sheet)};
  }));
  const available=sheets.filter(result=>result.status==='fulfilled').map(result=>result.value);
  if(!available.length)throw Error('no-character');
  if(!actorId&&available.length>1){
   choices.replaceChildren(...available.map(({actorId,actor})=>new Option(actor.name,actorId)));
   choices.hidden=false;form.elements.email.disabled=true;form.elements.password.disabled=true;
   sessionStatus(cloudCampaignText('Escolha seu personagem.','请选择你的角色。'));
   return;
  }
  actorId=actorId||available[0].actorId;
  const actor=available.find(entry=>entry.actorId===actorId)?.actor;
  if(!actor)throw Error('no-character');
  const position=(await store.getDocFromServer(cloudCampaignRef(cloud,id,'positions',actorId))).data();
  const sceneDoc=await store.getDocFromServer(cloudCampaignRef(cloud,id,'scenes',position.sceneId));
  const snapshot=JSON.parse(await unpackMesaCloudSnapshot(sceneDoc.data().snapshot));
  Object.assign(actor,{...cloudCampaignPosition(position),sceneId:position.sceneId,floor:position.floor});
  snapshot.entities=snapshot.entities.filter(ent=>ent.id!==actorId).concat(actor);
  snapshot.selectedEntityId=actorId;snapshot.currentFloor=actor.floor;
  Object.assign(cloudCampaign,{active:true,id,actorId,committed:cloudCampaignPosition(actor),nextWrite:0});
  guestActorId=actorId;guestToken='firebase';
  installPlayerSnapshot({snapshot});
  watchCloudCampaignPositions(cloud,id);
  watchCloudCampaignEnvironment(cloud,id,position.sceneId);
 }catch(error){
  stopCloudCampaign();
  guestToken=null;guestActorId=null;guestLastUpdate=0;
  sessionStatus(error.message==='no-character'||error.code==='permission-denied'?
   cloudCampaignText('Esta conta não tem um personagem publicado na campanha.','此账号没有已发布的战役角色。'):
   error.code==='auth/invalid-credential'?
    cloudCampaignText('E-mail ou senha incorretos.','邮箱或密码错误。'):
    cloudCampaignText('Não foi possível conectar à campanha.','无法连接到战役。'));
 }finally{cloudCampaign.pending=false;}
}
function tickCloudCampaignMovement(elapsed){
 if(!cloudCampaign.active||!guestPage)return;
 applyCloudCampaignClock();
 const actor=activeActor();
 if(!actor)return;
 if(!(actor.jumpUntil>performance.now())&&!document.querySelector('dialog[open]')&&playerControls.slice(0,8).some(key=>keys[key]))stepControlledActor(actor,elapsed,keys,true);
 const now=performance.now();
 if(cloudCampaign.pending||now<cloudCampaign.nextWrite)return;
 const next=cloudCampaignPosition(actor);
 if(cloudPositionFields.every(field=>next[field]===cloudCampaign.committed[field]))return;
 cloudCampaign.pending=true;
 cloudCampaign.nextWrite=now+900;
 const id=cloudCampaign.id;
 connectCloudCampaign().then(async cloud=>{
  const ref=cloudCampaignRef(cloud,id,'positions',actor.id);
  return cloud.store.runTransaction(cloud.db,async transaction=>{
   const previous=(await transaction.get(ref)).data();
   if(!previous||previous.sceneId!==actor.sceneId||previous.floor!==actor.floor)throw Error('position-changed');
   transaction.update(ref,{...next,revision:previous.revision+1});
  });
 }).then(()=>{
  if(cloudCampaign.id===id)cloudCampaign.committed=next;
 }).catch(error=>{
  if(cloudCampaign.id!==id)return;
  if(error.code==='permission-denied'||error.message==='position-changed'){
   stopCloudCampaign();guestToken=null;guestActorId=null;guestLastUpdate=0;
   const dialog=document.getElementById('playerSessionLogin');
   if(!dialog.open)dialog.showModal();
   sessionStatus(cloudCampaignText('O acesso ou a posição mudou. Entre novamente.','访问权限或位置已变更，请重新登录。'));
  }else sessionStatus(cloudCampaignText('Conexão interrompida. Tentando salvar a posição…','连接中断，正在重试保存位置…'));
 }).finally(()=>{cloudCampaign.pending=false;});
}
async function publishCloudCampaign(cloud,output){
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
  if(!scenes.has(actor.sceneId)){
   const snapshot=playerSnapshot(actor,{publicOnly:true});
   snapshot.communicationContacts=[];
   scenes.set(actor.sceneId,await packMesaCloudSnapshot(JSON.stringify(snapshot)));
  }
  const sheet=JSON.stringify(actor);
  if(new TextEncoder().encode(sheet).length>800000)throw Error('sheet-too-large');
  sheets.set(actor.id,sheet);
 }
 await store.setDoc(campaign,{ownerUid:id,name:state.scenes[state.activeSceneId].name});
 const savedPositions=await store.getDocsFromServer(store.collection(db,'mesa2dCampaigns',id,'positions'));
 const positions=new Map(savedPositions.docs.map(doc=>[doc.id,doc.data()]));
 const previousAccess=await store.getDocsFromServer(store.collection(db,'mesa2dPlayerAccess'));
 const batch=store.writeBatch(db);
 for(const [sceneId,snapshot] of scenes)batch.set(cloudCampaignRef(cloud,id,'scenes',sceneId),{snapshot});
 for(const {actor,sourceId} of actors){
  batch.set(cloudCampaignRef(cloud,id,'actors',actor.id),{sheet:sheets.get(actor.id),sourceId});
  const previous=positions.get(actor.id);
  if(!previous||previous.sceneId!==actor.sceneId||previous.floor!==actor.floor){
   batch.set(cloudCampaignRef(cloud,id,'positions',actor.id),{type:'pc',sceneId:actor.sceneId,floor:actor.floor,
    ...cloudCampaignPosition(actor),revision:(previous?.revision??-1)+1});
  }
  positions.delete(actor.id);
 }
 for(const actorId of positions.keys())batch.delete(cloudCampaignRef(cloud,id,'positions',actorId));
 for(const doc of previousAccess.docs){
  if(doc.data().campaignId===id&&!accessByOwner.has(doc.id))batch.delete(doc.ref);
 }
 for(const [ownerUid,actorIds] of accessByOwner){
  batch.set(store.doc(db,'mesa2dPlayerAccess',ownerUid),{campaignId:id,actorIds});
 }
 await batch.commit();
 cloudCampaign.id=id;
 cloudEnvironmentCheck=0;
 cloudEnvironmentLast=null;
 watchCloudCampaignPositions(cloud,id);
 tickCloudCampaignEnvironment();
 output.textContent=cloudCampaignText(
  'Personagens publicados: '+actors.length+'. Sem vínculo: '+(candidates.length-actors.length)+'.',
  '已发布角色：'+actors.length+'。未关联角色：'+(candidates.length-actors.length)+'。');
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
function initCloudCampaign(){
 if(!cloudCampaignEnabled)return;
 if(guestPage){
  const form=document.querySelector('#playerSessionLogin form');
  const label=form.querySelector('label');
  label.replaceChildren();
  const email=document.createElement('input');email.type='email';email.name='email';email.required=true;email.className='ctrl';
  email.autocomplete='username';email.placeholder=cloudCampaignText('E-mail da Mesa Estelar','星际桌游账号邮箱');
  email.setAttribute('aria-label',email.placeholder);
  const password=document.createElement('input');password.type='password';password.name='password';password.required=true;password.className='ctrl';
  password.autocomplete='current-password';password.placeholder=cloudCampaignText('Senha','密码');
  password.setAttribute('aria-label',password.placeholder);
  const select=document.createElement('select');select.name='actor';select.className='ctrl';select.hidden=true;
  select.setAttribute('aria-label',cloudCampaignText('Personagem','角色'));
  label.append(email,password,select);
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
   cloudCampaign.id=cloud.auth.currentUser.uid;
   watchCloudCampaignPositions(cloud,cloudCampaign.id);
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
 invite.before(form,publish);
 connectCloudCampaign().then(cloud=>{
  if(cloud.auth.currentUser&&!cloud.auth.currentUser.isAnonymous){
   form.hidden=true;
   cloudCampaign.id=cloud.auth.currentUser.uid;
   watchCloudCampaignPositions(cloud,cloudCampaign.id);
  }
 }).catch(()=>{});
}
