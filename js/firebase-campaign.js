const cloudCampaign={
 connection:null, id:null, actorId:null, unsubscribe:null, active:false,
 committed:null, pending:false, nextWrite:0
};
const cloudCampaignEnabled=Boolean(globalThis.mesa2dCampaignFirebase);
const cloudPositionFields=['x','y','facingX','facingY'];
function cloudCampaignText(pt,zh){return sessionLabel(pt,zh);}

function connectCloudCampaign(){
 if(!cloudCampaign.connection)cloudCampaign.connection=Promise.all([
  import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
  import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
  import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
 ]).then(async ([appSdk,authSdk,store])=>{
  const app=appSdk.initializeApp(globalThis.mesa2dCampaignFirebase,guestPage?'mesa-2d-campaign-guest':'mesa-2d-campaign-master');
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
function stopCloudCampaign(){
 cloudCampaign.unsubscribe?.();
 cloudCampaign.unsubscribe=null;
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
   sessionStatus(cloudCampaignText('Sincronização interrompida. Confira a conexão ou entre com um novo código.','同步已中断。请检查连接或输入新邀请码。'));
  }
 });
}
async function cloudCampaignGuestLogin(form){
 if(cloudCampaign.pending||cloudCampaign.active)return;
 const code=form.elements.password.value.trim();
 if(!/^[a-f0-9]{48}$/.test(code)){
  sessionStatus(cloudCampaignText('Digite o código de jogador da campanha na nuvem.','请输入云端战役邀请码。'));
  return;
 }
 cloudCampaign.pending=true;
 sessionStatus(cloudCampaignText('Entrando na campanha…','正在进入战役…'));
 try{
  const cloud=await connectCloudCampaign();
  const {store,db,auth,authSdk}=cloud;
  if(!auth.currentUser?.isAnonymous){
   if(auth.currentUser)await authSdk.signOut(auth);
   await authSdk.setPersistence(auth,authSdk.browserSessionPersistence);
   await authSdk.signInAnonymously(auth);
  }
  const proof=await passwordDigest(code);
  const inviteDoc=await store.getDocFromServer(store.doc(db,'mesa2dInvites',proof));
  if(!inviteDoc.exists())throw Error('invalid-invite');
  const {campaignId:id,actorId}=inviteDoc.data();
  await store.setDoc(cloudCampaignRef(cloud,id,'members',auth.currentUser.uid),{actorId,proof});
  const positionRef=cloudCampaignRef(cloud,id,'positions',actorId);
  const position=(await store.getDocFromServer(positionRef)).data();
  const [actorDoc,sceneDoc]=await Promise.all([
   store.getDocFromServer(cloudCampaignRef(cloud,id,'actors',actorId)),
   store.getDocFromServer(cloudCampaignRef(cloud,id,'scenes',position.sceneId))
  ]);
  const snapshot=JSON.parse(await unpackMesaCloudSnapshot(sceneDoc.data().snapshot));
  const actor=JSON.parse(actorDoc.data().sheet);
  Object.assign(actor,{...cloudCampaignPosition(position),sceneId:position.sceneId,floor:position.floor});
  snapshot.entities=snapshot.entities.filter(ent=>ent.id!==actorId).concat(actor);
  snapshot.selectedEntityId=actorId;snapshot.currentFloor=actor.floor;
  Object.assign(cloudCampaign,{active:true,id,actorId,committed:cloudCampaignPosition(actor),nextWrite:0});
  guestActorId=actorId;guestToken='firebase';
  installPlayerSnapshot({snapshot});
  watchCloudCampaignPositions(cloud,id);
  form.elements.password.value='';
 }catch(error){
  stopCloudCampaign();
  guestToken=null;guestActorId=null;guestLastUpdate=0;
  sessionStatus(error.code==='permission-denied'||error.message==='invalid-invite'?
   cloudCampaignText('Código inválido, expirado ou revogado.','邀请码无效、已过期或已撤销。'):
   cloudCampaignText('Não foi possível conectar à campanha.','无法连接到战役。'));
 }finally{cloudCampaign.pending=false;}
}
function tickCloudCampaignMovement(elapsed){
 if(!cloudCampaign.active||!guestPage)return;
 const actor=activeActor();
 if(!actor)return;
 if(!document.querySelector('dialog[open]')&&playerControls.slice(0,8).some(key=>keys[key]))stepControlledActor(actor,elapsed,keys,true);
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
 const actors=state.entities.filter(ent=>ent.type==='pc'&&state.scenes[ent.sceneId]?.floors[ent.floor]);
 const scenes=new Map();
 const sheets=new Map();
 for(const actor of actors){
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
 const batch=store.writeBatch(db);
 for(const [sceneId,snapshot] of scenes)batch.set(cloudCampaignRef(cloud,id,'scenes',sceneId),{snapshot});
 for(const actor of actors){
  batch.set(cloudCampaignRef(cloud,id,'actors',actor.id),{sheet:sheets.get(actor.id)},{merge:true});
  const previous=positions.get(actor.id);
  if(!previous||previous.sceneId!==actor.sceneId||previous.floor!==actor.floor){
   batch.set(cloudCampaignRef(cloud,id,'positions',actor.id),{type:'pc',sceneId:actor.sceneId,floor:actor.floor,
    ...cloudCampaignPosition(actor),revision:(previous?.revision??-1)+1});
  }
  positions.delete(actor.id);
 }
 for(const actorId of positions.keys())batch.delete(cloudCampaignRef(cloud,id,'positions',actorId));
 await batch.commit();
 cloudCampaign.id=id;
 watchCloudCampaignPositions(cloud,id);
 output.textContent=cloudCampaignText('Campanha publicada. Gere um código para cada jogador.','战役已发布。请为每位玩家生成邀请码。');
}
async function inviteCloudCampaignActor(cloud,actorId){
 const owner=cloud.auth.currentUser;
 if(!owner||owner.isAnonymous||!actorId)throw Error('owner-required');
 const {store,db}=cloud,id=owner.uid;
 const code=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
 const proof=await passwordDigest(code);
 const batch=store.writeBatch(db);
 batch.set(store.doc(db,'mesa2dInvites',proof),{
  campaignId:id,actorId,enabled:true,expiresAt:store.Timestamp.fromMillis(Date.now()+7*86400000)
 });
 batch.update(cloudCampaignRef(cloud,id,'actors',actorId),{activeInvite:proof});
 await batch.commit();
 return code;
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
 if(!cloudCampaignEnabled||guestPage)return;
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
 invite.onclick=()=>run(async cloud=>{output.textContent=await inviteCloudCampaignActor(cloud,dialog.querySelector('select').value);});
 dialog.querySelector('p').textContent=cloudCampaignText('O código permite entrar mesmo com a aba do Mestre fechada.','主持人关闭页面后，玩家仍可使用邀请码登录。');
 invite.before(form,publish);
 connectCloudCampaign().then(cloud=>{
  if(cloud.auth.currentUser&&!cloud.auth.currentUser.isAnonymous){
   form.hidden=true;
   cloudCampaign.id=cloud.auth.currentUser.uid;
   watchCloudCampaignPositions(cloud,cloudCampaign.id);
  }
 }).catch(()=>{});
}
