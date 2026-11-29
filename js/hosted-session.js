// Loaded by the campaign server. The GitHub Pages build keeps its local mode.
const hostedPlayer={session:null,busy:false,commands:[],nextInput:0};
let hostedAdminKey='';
let hostedRevision=0;

async function hostedRequest(operation,body={},secret=''){
 const response=await fetch('/mesa-session/'+operation,{
  method:'POST',headers:{'Content-Type':'application/json',...(secret?{Authorization:'Bearer '+secret}:{})},
  body:JSON.stringify(body)
 });
 const payload=await response.json();
 if(!response.ok)throw Object.assign(new Error(payload.error),{status:response.status,code:payload.error});
 return payload;
}
function hostedText(pt,zh){return sessionLabel(pt,zh);}
function hostedError(error){
 if(error.code==='campaign-changed')return hostedText('A campanha mudou no servidor. Baixe a versão atual antes de publicar.','服务器上的战役已更新。请先下载最新版本。');
 if(error.code==='invalid-code')return hostedText('Código inválido ou revogado.','邀请码无效或已撤销。');
 if(error.code==='admin-required')return hostedText('Chave do Mestre inválida.','主持人密钥无效。');
 if(error.code==='unknown-character')return hostedText('O personagem precisa estar num cenário publicado.','角色必须在已发布的场景中。');
 return hostedText('Falha ao comunicar com o servidor da campanha.','无法连接战役服务器。');
}
async function hostedGuestLogin(form){
 if(hostedPlayer.busy||hostedPlayer.session)return;
 const code=form.elements.password.value.trim();
 form.elements.password.value='';
 hostedPlayer.busy=true;
 sessionStatus(hostedText('Entrando na campanha…','正在进入战役…'));
 try{
  const {session,snapshot}=await hostedRequest('login',{code});
  hostedPlayer.session=session;guestToken=session;guestActorId=snapshot.selectedEntityId;
  installPlayerSnapshot({snapshot});
 }catch(error){sessionStatus(hostedError(error));}
 finally{hostedPlayer.busy=false;}
}
async function hostedPlayerTick(){
 if(!hostedPlayer.session||hostedPlayer.busy||performance.now()<hostedPlayer.nextInput)return;
 hostedPlayer.busy=true;
 hostedPlayer.nextInput=performance.now()+95;
 const command=hostedPlayer.commands.shift()||{action:'input',data:{keys:Object.fromEntries(
  playerControls.map(key=>[key,Boolean(keys[key]&&!document.querySelector('dialog[open]'))])
 )}};
 try {
  const {snapshot}=await hostedRequest('play',command,hostedPlayer.session);
  installPlayerSnapshot({snapshot});
 }catch(error){
  if(error.status===401){
   hostedPlayer.session=null;hostedPlayer.commands.length=0;guestToken=null;guestActorId=null;guestLastUpdate=0;
   const dialog=document.getElementById('playerSessionLogin');
   if(!dialog.open)dialog.showModal();
   sessionStatus(hostedText('Sessão encerrada. Digite o código novamente.','会话已结束，请重新输入邀请码。'));
  }else if(error.status!==429)sessionStatus(hostedError(error));
 }finally{hostedPlayer.busy=false;}
}
function setupHostedSession(){
 if(guestPage){
  guestLogin=hostedGuestLogin;
  tickPlayerSession=hostedPlayerTick;
  guestCommand=(action,data={})=>{
   if(hostedPlayer.session&&action!=='input'&&hostedPlayer.commands.length<25)hostedPlayer.commands.push({action,data});
   return true;
  };
  return;
 }
 const dialog=document.getElementById('playerSessionHost');
 const output=dialog.querySelector('output');
 const localButton=dialog.querySelector('[onclick="generatePlayerPassword()"]');
 localButton.hidden=true;
 dialog.querySelector('p').textContent=hostedText(
  'Publique a campanha uma vez. Depois envie o link e o código ao jogador.',
  '先发布战役，再把链接和邀请码发给玩家。');
 const controls=document.createElement('div');controls.className='row';
 const key=document.createElement('input');key.type='password';key.className='ctrl';key.autocomplete='off';
 key.placeholder=hostedText('Chave do Mestre','主持人密钥');key.setAttribute('aria-label',key.placeholder);
 controls.append(key);
 const run=(label,handler)=>{
  const button=document.createElement('button');button.type='button';button.className='btn';button.textContent=label;
  button.onclick=async ()=>{
   if(dialog.dataset.busy)return;
   dialog.dataset.busy='true';
   try{
    hostedAdminKey=key.value.trim()||hostedAdminKey;
    key.value='';
    output.textContent=await handler();
   }catch(error){output.textContent=hostedError(error);}
   finally{delete dialog.dataset.busy;}
  };
  controls.append(button);
 };
 run(hostedText('Publicar campanha','发布战役'),async ()=>{
  const published=await hostedRequest('publish',{revision:hostedRevision,snapshot:snapshotState()},hostedAdminKey);
  hostedRevision=published.revision;
  return hostedText('Campanha publicada.','战役已发布。');
 });
 run(hostedText('Baixar campanha','下载战役'),async ()=>{
  const current=await hostedRequest('read',{},hostedAdminKey);
  if(!current.snapshot)return hostedText('Nenhuma campanha publicada.','尚未发布战役。');
  if(!confirm(hostedText('Carregar a versão do servidor nesta aba?','要在这个标签页加载服务器版本吗？')))return '';
  restoreState(current.snapshot);saveBank(true);
  hostedRevision=current.revision;
  return hostedText('Campanha carregada.','已加载战役。');
 });
 run(hostedText('Gerar código','生成邀请码'),async ()=>{
  const {code}=await hostedRequest('invite',{actorId:dialog.querySelector('select').value},hostedAdminKey);
  return code;
 });
 localButton.after(controls);
 openPlayerSessionHost=()=>{
  if(state.mode!=='gm')return;
  const select=dialog.querySelector('select');
  select.replaceChildren(...state.entities.filter(ent=>ent.type==='pc'&&state.scenes[ent.sceneId]?.floors[ent.floor])
   .map(ent=>new Option(ent.name,ent.id)));
  dialog.querySelector('a').href=playerLink().href;
  output.textContent='';
  dialog.showModal();
 };
}
document.addEventListener('DOMContentLoaded',setupHostedSession);
