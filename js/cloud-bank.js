// Reuse the main Mesa Estelar Firebase app configuration and account.
const mesaFirebaseConfig = {
  apiKey: 'AIzaSyC298c9kpwDc4r6VL2Ryrpgzj0M5LdZSGE',
  authDomain: 'd100-mesa-estelar.firebaseapp.com',
  projectId: 'd100-mesa-estelar',
  appId: '1:1000414403401:web:fae7d2feaad04cc8bd9898'
};
const mesaCloudDialog = document.getElementById('cloudBankDialog');
const mesaCloudStatus = document.getElementById('cloudStatus');
let mesaCloud = null;
let mesaCloudConnection = null;

function setMesaCloudStatus(message) {
  mesaCloudStatus.textContent = message;
}

function refreshMesaCloudAccount(user) {
  document.getElementById('cloudLoginForm').hidden = Boolean(user);
  document.getElementById('cloudAccountControls').hidden = !user;
  document.getElementById('cloudAccountEmail').textContent = user?.email || '';
  if(typeof refreshRollSharing==='function'&&state)refreshRollSharing();
}

function connectMesaCloud() {
  if (mesaCloudConnection) return mesaCloudConnection;
  mesaCloudConnection = Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
  ]).then(async ([appSdk, authSdk, storeSdk]) => {
    const app = appSdk.initializeApp(mesaFirebaseConfig, 'mesa-estelar-2d');
    const auth = authSdk.getAuth(app);
    const db = storeSdk.getFirestore(app);
    await auth.authStateReady();
    mesaCloud = {auth, db, authSdk, storeSdk};
    authSdk.onAuthStateChanged(auth, refreshMesaCloudAccount);
    refreshMesaCloudAccount(auth.currentUser);
    return mesaCloud;
  }).catch(error => {
    mesaCloudConnection = null;
    throw error;
  });
  return mesaCloudConnection;
}

function openMesaCloud() {
  if(personalWorkshop)return;
  if (!mesaCloudDialog.open) mesaCloudDialog.showModal();
  if (mesaCloud) return;
  setMesaCloudStatus('Conectando ao Mesa Estelar…');
  connectMesaCloud().then(() => {
    if (!mesaCloudDialog.dataset.busy) setMesaCloudStatus('');
  }).catch(() => setMesaCloudStatus('Não foi possível conectar ao Firebase.'));
}

async function mesaCloudAction(action) {
  if (mesaCloudDialog.dataset.busy) return false;
  mesaCloudDialog.dataset.busy = 'true';
  try {
    const cloud = await connectMesaCloud();
    return await action(cloud);
  } catch (error) {
    const messages = {
      'auth/invalid-credential': 'E-mail ou senha incorretos.',
      'auth/invalid-email': 'Informe um e-mail válido.',
      'auth/user-disabled': 'Esta conta está desativada.',
      'auth/too-many-requests': 'Muitas tentativas. Tente novamente mais tarde.',
      'permission-denied': 'O Firebase recusou o acesso ao banco desta conta.',
      'unavailable': 'O Firebase está indisponível. Tente novamente.'
    };
    setMesaCloudStatus(messages[error.code] || error.bankMessage || 'Não foi possível concluir a operação no Firebase.');
    return false;
  } finally {
    delete mesaCloudDialog.dataset.busy;
  }
}

function mesaBankError(bankMessage) {
  return Object.assign(new Error(bankMessage), {bankMessage});
}

function loginMesaCloud(event) {
  event.preventDefault();
  const password = document.getElementById('cloudPassword');
  const credentials = [document.getElementById('cloudEmail').value.trim(), password.value];
  password.value = '';
  setMesaCloudStatus('Entrando…');
  return mesaCloudAction(async ({auth, authSdk}) => {
    await authSdk.signInWithEmailAndPassword(auth, ...credentials);
    setMesaCloudStatus('Conta conectada. Agora você pode salvar ou abrir seu banco.');
  });
}

function logoutMesaCloud() {
  return mesaCloudAction(async ({auth, authSdk}) => {
    await authSdk.signOut(auth);
    setMesaCloudStatus('Conta desconectada.');
  });
}

function writeMesaBank(db, store, ref, expected, bank) {
  return store.runTransaction(db, async transaction => {
    const profile = await transaction.get(ref);
    if (!profile.exists()) throw mesaBankError('Abra sua conta no Mesa Estelar principal antes de salvar aqui.');
    if ((profile.data().mesaEstelar2dBank?.revision || null) !== expected) {
      throw mesaBankError('A versão na nuvem mudou. Abra o banco da nuvem antes de sobrescrevê-lo.');
    }
    transaction.update(ref, {mesaEstelar2dBank:bank});
  });
}

const MESA_CLOUD_BANK_LIMIT = 800000;
const MESA_GZIP_PREFIX = 'gzip:';

async function packMesaCloudSnapshot(snapshot) {
  const bytes = new TextEncoder().encode(snapshot);
  if (bytes.length <= MESA_CLOUD_BANK_LIMIT) return snapshot;
  if (typeof CompressionStream !== 'function' || typeof DecompressionStream !== 'function') {
    throw mesaBankError('Este navegador não consegue compactar o banco. Exporte uma cópia em JSON.');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  const encodedLength = MESA_GZIP_PREFIX.length + Math.ceil(compressed.length / 3) * 4;
  if (encodedLength > MESA_CLOUD_BANK_LIMIT) {
    throw mesaBankError('Mesmo compactado, o banco excede o limite da nuvem. Exporte uma cópia em JSON.');
  }
  let binary = '';
  for (let i = 0; i < compressed.length; i += 8192) {
    binary += String.fromCharCode(...compressed.subarray(i, i + 8192));
  }
  return MESA_GZIP_PREFIX + btoa(binary);
}

async function unpackMesaCloudSnapshot(value) {
  if (typeof value !== 'string') throw mesaBankError('O banco na nuvem é inválido.');
  if (!value.startsWith(MESA_GZIP_PREFIX)) return value;
  try {
    const bytes = Uint8Array.from(atob(value.slice(MESA_GZIP_PREFIX.length)), c => c.charCodeAt(0));
    if (typeof DecompressionStream === 'function') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      return await new Response(stream).text();
    }
    await import('./vendor/pako-inflate.min.js');
    return globalThis.pako.ungzip(bytes, {to:'string'});
  } catch {
    throw mesaBankError('O banco na nuvem é inválido.');
  }
}

let startupMesaBank=null;
let mesaBankRecoveryStatus='';
let mesaBankWriteBlocked=false;

function parseMesaBank(snapshot){
 try{
  const bank=JSON.parse(snapshot);
  return bank?.scenes?.[bank.activeSceneId]&&Array.isArray(bank.entities)&&
   Object.values(bank.scenes).every(scene=>Array.isArray(scene.floors)&&scene.floors.length)?bank:null;
 }catch{return null;}
}

function isSampleMesaBank(bank){
 return Object.keys(bank.scenes).every(id=>['scene_1','scene_2','vaelkor_facility'].includes(id))&&
  bank.entities.every(({id})=>/^(pc_[12]|npc_1|vaelkor_sentinel_[123])$/.test(id));
}

function saveRecoveredMesaBank(snapshot,previous,revisionKey,revision){
 startupMesaBank=snapshot;
 try{
  const key=mesaLocalBankKey+':before-recovery';
  if(previous&&!localStorage.getItem(key))localStorage.setItem(key,previous);
  localStorage.setItem(mesaLocalBankKey,snapshot);
  if(revision)localStorage.setItem(revisionKey,revision);
 }catch{
  mesaBankRecoveryStatus=sessionLabel('Banco recuperado nesta aba. Exporte uma cópia JSON para guardar.',
   '本标签页已载入存档。请导出 JSON 保存副本。');
 }
}

async function recoverPublishedMesaCampaign(cloud,id){
 const {store,db}=cloud;
 const positions=await store.getDocsFromServer(store.collection(db,'mesa2dCampaigns',id,'positions'));
 if(!positions.docs.length)return null;
 const scenes=new Map(),actors=new Map();
 const sceneIds=[...new Set(positions.docs.map(doc=>doc.data().sceneId))];
 await Promise.all(sceneIds.map(async sceneId=>{
  const ref=cloudCampaignRef(cloud,id,'scenes',sceneId);
  const doc=await store.getDocFromServer(ref);
  const published=JSON.parse(await unpackMesaCloudSnapshot(doc.data()?.snapshot));
  if(!published.scene?.floors?.length||!Array.isArray(published.entities))throw Error('invalid-published-scene');
  return [sceneId,published];
 })).then(results=>{
  for(const [sceneId,published] of results){
   scenes.set(sceneId,published);
   for(const actor of published.entities)actors.set(actor.id,actor);
  }
 });
 await Promise.all(positions.docs.map(async doc=>{
  const ref=cloudCampaignRef(cloud,id,'actors',doc.id);
  const sheet=await store.getDocFromServer(ref);
  if(!sheet.exists())return;
  const position=doc.data();
  const previous=actors.get(doc.id);
  const actor=JSON.parse(sheet.data().sheet);
  actors.set(doc.id,{...actor,...cloudCampaignPosition(position),sceneId:position.sceneId,floor:position.floor,
   ...(position.appearance?{appearance:position.appearance}:{}),
   ...(Number.isFinite(previous?.hp)?{hp:previous.hp}:{})});
 }));
 const [activeSceneId,published]=scenes.entries().next().value;
 const view={...createInitialState(),mode:'gm',activeSceneId,currentFloor:0,
  modeScenes:{gm:activeSceneId,architect:activeSceneId},scenes:Object.fromEntries([...scenes].map(([id,value])=>[id,value.scene])),
  entities:[...actors.values()],selectedEntityId:positions.docs[0].id,gmTransferIds:[],recoveredPublishedOnly:true};
 for(const key of ['worldDay','worldCalendarEpoch','daylightMinute','timeOfDay']){
  if(published[key]!==undefined)view[key]=published[key];
 }
 return JSON.stringify(view);
}

async function recoverMesaBankOnStartup(){
 if(guestPage||personalWorkshop||workshopPreview)return;
 let previous=null;
 try{previous=localStorage.getItem(mesaLocalBankKey);}catch{}
 const local=parseMesaBank(previous);
 if(local&&!isSampleMesaBank(local)&&!local.recoveredPublishedOnly)return;
 mesaBankWriteBlocked=true;
 try{
  const cloud=await connectCloudCampaign();
  const id=cloud.auth.currentUser?.uid;
  if(!id)return;
  const revisionKey='mesa-firebase-bank-revision:'+id;
  const scoped=localStorage.getItem(mesaLocalBankKey+':'+id);
  const scopedBank=parseMesaBank(scoped);
  if(scopedBank&&!isSampleMesaBank(scopedBank)&&!scopedBank.recoveredPublishedOnly){
   mesaBankRecoveryStatus=sessionLabel('Banco local recuperado.','已恢复本地存档。');
   saveRecoveredMesaBank(scoped,previous,revisionKey);
   mesaBankWriteBlocked=false;
   return;
  }
  const profile=await cloud.store.getDocFromServer(cloud.store.doc(cloud.db,'usuarios',id));
  const bank=profile.data()?.mesaEstelar2dBank;
  if(bank){
   const snapshot=await unpackMesaCloudSnapshot(bank.snapshot);
   const decoded=parseMesaBank(snapshot);
   if(decoded&&!isSampleMesaBank(decoded)&&!decoded.recoveredPublishedOnly){
    mesaBankRecoveryStatus=sessionLabel('Banco recuperado da nuvem.','已恢复云端存档。');
    saveRecoveredMesaBank(snapshot,previous,revisionKey,bank.revision);
    mesaBankWriteBlocked=false;
    return;
   }
  }
  if(local?.recoveredPublishedOnly){
   mesaBankRecoveryStatus=sessionLabel('Cópia publicada carregada. Falta o banco completo.',
    '已打开发布副本，完整存档仍未找到。');
   return;
  }
  const published=await recoverPublishedMesaCampaign(cloud,id);
  if(published){
   mesaBankRecoveryStatus=sessionLabel('Mapas e personagens publicados recuperados. Falta o banco completo.',
    '已恢复发布过的地图和角色，完整存档仍未找到。');
   saveRecoveredMesaBank(published,previous,revisionKey);
   return;
  }
  mesaBankWriteBlocked=Boolean(bank||local?.recoveredPublishedOnly);
 }catch{
  mesaBankRecoveryStatus=sessionLabel('Não foi possível verificar o banco na nuvem. Confira em Nuvem antes de publicar.',
   '暂时无法核对云端存档。请先在「Nuvem」中查看，再发布。');
 }
}

function runMesaCloudBank(action) {
  if(personalWorkshop)return false;
  setMesaCloudStatus(action === 'save' ? 'Salvando no site…' : 'Buscando o banco salvo…');
  return mesaCloudAction(async ({auth, db, storeSdk:store}) => {
    const user = auth.currentUser;
    if (!user) throw mesaBankError('Entre com sua conta do Mesa Estelar.');
    const ref = store.doc(db, 'usuarios', user.uid);
    const revisionKey = 'mesa-firebase-bank-revision:' + user.uid;
    if (action === 'save') {
      if(mesaBankWriteBlocked||state.recoveredPublishedOnly)throw mesaBankError('Abra o banco completo antes de salvar na nuvem.');
      const snapshot = snapshotState();
      const cloudSnapshot = await packMesaCloudSnapshot(snapshot);
      const revision = crypto.randomUUID();
      await writeMesaBank(db, store, ref, localStorage.getItem(revisionKey), {revision, snapshot:cloudSnapshot});
      setMesaCloudStatus('Banco salvo na nuvem.');
      try {
        localStorage.setItem(mesaLocalBankKey, snapshot);
        localStorage.setItem(revisionKey, revision);
      } catch {
        setMesaCloudStatus('Banco salvo na nuvem. A cópia local não pôde ser salva.');
      }
      logEvent('💾 Banco salvo na nuvem.');
      playMapSavedSound();
      return true;
    }

    const profile = await store.getDocFromServer(ref);
    const bank = profile.data()?.mesaEstelar2dBank;
    if (!bank) throw mesaBankError('Ainda não há banco salvo para esta conta.');
    const snapshot = await unpackMesaCloudSnapshot(bank.snapshot);
    const incoming = JSON.parse(snapshot);
    if (!incoming.scenes?.[incoming.activeSceneId] || !Array.isArray(incoming.entities) ||
        !Object.values(incoming.scenes).every(scene => Array.isArray(scene.floors) && scene.floors.length)) {
      throw mesaBankError('O banco na nuvem é inválido.');
    }
    if (!confirm(translateSiteText('Abrir este banco no lugar do banco atual? Você pode desfazer com Ctrl+Z.'))) {
      setMesaCloudStatus('Abertura cancelada.');
      return false;
    }
    finishEdit();
    const previous = snapshotState();
    beginEdit();
    try {
      restoreState(snapshot);
      localStorage.setItem(mesaLocalBankKey, snapshotState());
      localStorage.setItem(revisionKey, bank.revision);
    } catch {
      restoreState(previous);
      throw mesaBankError('Não foi possível abrir o banco na nuvem.');
    } finally {
      finishEdit();
    }
    mesaBankWriteBlocked=false;
    resumeCloudCampaignHost().catch(()=>{});
    setMesaCloudStatus('Banco aberto da nuvem.');
    return true;
  });
}

mesaCloudDialog.addEventListener('close', () => {
  document.getElementById('cloudPassword').value = '';
});
if(!guestPage)connectMesaCloud().catch(() => {});
