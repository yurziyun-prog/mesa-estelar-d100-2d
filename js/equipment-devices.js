const TRANSLATOR_COMMUNICATOR='Tradutor-Comunicador';
const COMMUNICATORS=new Set(['Comunicador pessoal','Comunicador portátil','Comunicador Completo',TRANSLATOR_COMMUNICATOR]);
function isCommunicator(name){return COMMUNICATORS.has(name);}
function twoHandedItem(name){
 const item=characterItems[name];
 return item?.slot==='hand'&&/rifle|carabina|canhao|lancador|escopeta|metralhadora|lanca|cajado|^arco|besta/.test(normalizeEquipmentName(item.data?.id||name));
}
function normalizeEquipmentName(name){
 return String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
}
function fullBodyArmorName(ent){
 const name=ent.equipment?.body;
 const item=characterItems[name];
 return item?.armor&&normalizeEquipmentName(item.data?.locaisProtegidos)==='todo o corpo'?name:null;
}
function armorCoversSlot(ent,slot){
 const suit=fullBodyArmorName(ent);
 return Boolean(suit&&(slot==='feet'||slot==='head'&&ent.armorHelmetOff!==suit));
}
function armorHelmetActionLabel(attach){
 return attach?sessionLabel('Recolocar capacete do traje','装回套装头盔'):
  sessionLabel('Retirar capacete do traje','摘下套装头盔');
}
function setArmorHelmet(ent,attach){
 const suit=fullBodyArmorName(ent);
 if(!suit||ent!==getSelectedEntity()||!['gm','player'].includes(state.mode))return;
 const localLoadout=canEditCloudLoadout(ent);
 if(!localLoadout&&guestCommand('armor-helmet',{attach}))return;
 if(!localLoadout)beginEdit();
 if(attach)delete ent.armorHelmetOff;
 else ent.armorHelmetOff=suit;
 clearEquipmentLight(ent,'head');
 if(localLoadout)saveCloudLocalLoadout(ent);
 else{finishEdit();updateUI();saveBank();}
}
function effectiveWornEquipment(ent){
 const equipment=ent.equipment||{};
 const suit=fullBodyArmorName(ent);
 return suit?{...equipment,...(armorCoversSlot(ent,'head')?{head:suit}:{}),feet:suit}:equipment;
}
function canEquipInSlot(name,slot){
 const preferred=characterItems[name]?.slot;
 return Boolean(preferred)&&(preferred===slot||preferred==='hand'&&slot==='leftHand'&&!twoHandedItem(name));
}
function setEquippedItem(ent,name,slot,fromSlot){
 if(slot==='feet'&&armorCoversSlot(ent,slot))return false;
 if(slot==='head'&&fullBodyArmorName(ent))ent.armorHelmetOff=fullBodyArmorName(ent);
 if(slot==='body'&&ent.equipment?.body!==name)delete ent.armorHelmetOff;
 const equipment=ent.equipment??={};
 if(fromSlot&&fromSlot!==slot){delete equipment[fromSlot];clearEquipmentLight(ent,fromSlot);}
 if(slot==='leftHand'&&twoHandedItem(equipment.hand)){delete equipment.hand;clearEquipmentLight(ent,'hand');}
 if(slot==='hand'&&twoHandedItem(name)){delete equipment.leftHand;clearEquipmentLight(ent,'leftHand');}
 if(equipment[slot]!==name)clearEquipmentLight(ent,slot);
 equipment[slot]=name;
}
function migrateEquipmentSlots(ent){
 const equipment=ent.equipment;
 if(!equipment?.light)return;
 if(!equipment.leftHand&&!twoHandedItem(equipment.hand)){
  equipment.leftHand=equipment.light;
  if(ent.lanternLit)(ent.equipmentLights??={}).leftHand=equipment.light;
 }
 delete equipment.light;
 delete ent.lanternLit;
}
function equipmentLightItem(ent,slot){
 if(slot==='head'&&armorCoversSlot(ent,'head'))return fullBodyArmorName(ent);
 return ent.equipment?.[slot];
}
function equipmentLightCapable(ent,slot){
 const name=equipmentLightItem(ent,slot);
 if(slot==='head'){
  const item=characterItems[name];
  return Boolean(name&&(armorCoversSlot(ent,'head')||item?.armor||/capacete|helmet/.test(normalizeEquipmentName(name))));
 }
 if(slot==='wrist')return isCommunicator(name)&&name!==TRANSLATOR_COMMUNICATOR;
 return characterItems[name]?.use==='light';
}
function equipmentLightOn(ent,slot){
 return Boolean(ent.equipmentLights?.[slot]&&ent.equipmentLights[slot]===equipmentLightItem(ent,slot)&&equipmentLightCapable(ent,slot));
}
function clearEquipmentLight(ent,slot){if(ent.equipmentLights)delete ent.equipmentLights[slot];}
function equipmentLightAction(ent,slot){
 return [equipmentLightOn(ent,slot)?sessionLabel('Apagar luz','关灯'):sessionLabel('Acender luz','开灯'),
  ()=>toggleEquipmentLight(ent,slot)];
}
function toggleEquipmentLight(ent,slot){
 if(ent!==getSelectedEntity()||!['gm','player'].includes(state.mode)||!equipmentLightCapable(ent,slot))return;
 if(queueCloudLoadoutChange(ent,{operation:'light',slot}))return;
 const personal=canEditCloudLoadout(ent);
 if(!personal&&guestCommand('light',{slot}))return;
 if(!personal)beginEdit();
 if(equipmentLightOn(ent,slot))clearEquipmentLight(ent,slot);
 else (ent.equipmentLights??={})[slot]=equipmentLightItem(ent,slot);
 if(personal)saveCloudLocalLoadout(ent);
 else{finishEdit();updateUI();saveBank();}
}
function damageAfterArmor(target,damage,penetration=0){
 const equipment=effectiveWornEquipment(target);
 const worn=['body','head','feet'].map(slot=>Number(characterItems[equipment[slot]]?.data?.pa)||0);
 const sheet=target.mesaSourceSheet||{};
 const specified=target.naturalArmor??sheet.armaduraNatural??sheet.paNatural??sheet.pa??(typeof sheet.armadura==='number'?sheet.armadura:undefined);
 const form=target.creature?.form;
 const natural=specified!==undefined&&specified!==null&&specified!==''?Number(specified)||0:
   ({rock:4,reptile:2,insect:2,serpent:1,beast:1}[form]||0);
 const protection=Math.max(natural,...worn);
 return Math.max(0,damage-Math.max(0,protection-penetration));
}
function equippedCommunicator(ent){
 return isCommunicator(ent?.equipment?.wrist)&&ent.inventory?.includes(ent.equipment.wrist);
}
function openCharacterMessages(){
 if(!equippedCommunicator(activeActor()))return;
 const actor=activeActor();
 if(actor.unreadCommunications){if(!guestCommand('message-read'))markCharacterMessagesRead(actor);}
 renderCharacterMessages();
 document.getElementById('characterMessages').showModal();
}
function renderCharacterMessages(){
 const actor=activeActor();if(!equippedCommunicator(actor))return;
 const dialog=document.getElementById('characterMessages');
 const select=dialog.querySelector('[name=recipient]'),previous=select.value;
 select.replaceChildren(...communicationContacts(actor).map(ent=>new Option(ent.name,ent.id)));
 select.setAttribute('aria-label',sessionLabel('Destinatário','收件人'));
 dialog.querySelector('[name=message]').setAttribute('aria-label',sessionLabel('Mensagem','消息'));
 if([...select.options].some(o=>o.value===previous))select.value=previous;
 const zh=siteLanguage==='zh-CN';
 dialog.querySelector('h3').textContent=zh?'角色通讯':'Comunicações';
 dialog.querySelector('[name=message]').placeholder=zh?'输入消息':'Escreva uma mensagem';
 dialog.querySelector('[type=submit]').textContent=zh?'发送':'Enviar';
 dialog.querySelector('[type=submit]').disabled=!select.options.length;
 dialog.querySelector('[data-close]').textContent=zh?'关闭':'Fechar';
 const inbox=dialog.querySelector('[data-messages]');
 const messages=actor.communications||[];
 inbox.replaceChildren(...messages.map(message=>{
  const entry=document.createElement('p');
  entry.textContent=message.direction+' '+message.name+' · '+message.text;
  return entry;
 }));
}
function communicationContacts(actor){
 return guestPage?guestCommunicationContacts:state.entities
  .filter(ent=>ent!==actor&&ent.type==='pc'&&ent.inventory?.some(isCommunicator))
  .map(({id,name})=>({id,name}));
}
function markCharacterMessagesRead(actor){
 if(!equippedCommunicator(actor)||!actor.unreadCommunications)return;
 actor.unreadCommunications=0;
 saveBank(true);updateCharacterClock();
}
function sendCharacterMessage(form){
 const data={recipient:form.elements.recipient.value,text:form.elements.message.value.trim()};
 if(!data.text||!data.recipient)return;
 if(!guestCommand('message',data)&&!deliverCharacterMessage(activeActor(),data))return;
 form.elements.message.value='';
 renderCharacterMessages();
}
function deliverCharacterMessage(actor,{recipient,text}){
 if(!equippedCommunicator(actor)||typeof text!=='string')return false;
 const target=state.entities.find(ent=>ent.id===recipient&&ent!==actor&&ent.type==='pc'&&ent.inventory?.some(isCommunicator));
 text=text.trim().slice(0,500);
 if(!target||!text)return false;
 beginEdit();
 (actor.communications??=[]).push({direction:'→',name:target.name,text});
 (target.communications??=[]).push({direction:'←',name:actor.name,text});
 (state.gmCommunications??=[]).push({from:actor.name,to:target.name,text});
 const unread=target.unreadCommunications||0;
 target.unreadCommunications=unread+1;
 const saved=saveBank(true);
 if(!saved){
  actor.communications.pop();target.communications.pop();state.gmCommunications.pop();
  target.unreadCommunications=unread;
 }
 finishEdit();
 return saved;
}
function openGmCommunications(){
 if(state.mode!=='gm'||guestPage)return;
 const dialog=document.getElementById('gmCommunications');
 dialog.querySelector('h3').textContent=sessionLabel('Cópias das mensagens','消息副本');
 dialog.querySelector('[data-close]').textContent=sessionLabel('Fechar','关闭');
 renderGmCommunications();
 dialog.showModal();
}
function renderGmCommunications(){
 if(guestPage||state.mode!=='gm')return;
 const list=document.querySelector('#gmCommunications [data-messages]');
 const messages=state.gmCommunications||[];
 list.replaceChildren(...messages.map(({from,to,text})=>{
  const row=document.createElement('p');row.textContent=from+' → '+to+' · '+text;return row;
 }));
 if(!messages.length)list.textContent=sessionLabel('Nenhuma mensagem.','暂无消息。');
}
function openEquipmentOptions(actions){
 const dialog=document.getElementById('equipmentOptions');
 dialog.querySelector('h3').textContent=sessionLabel('Ações do equipamento','装备操作');
 dialog.querySelector('[data-close]').textContent=sessionLabel('Fechar','关闭');
 dialog.querySelector('[data-actions]').replaceChildren(...actions.map(([label,run])=>
  characterActionButton(label,()=>{dialog.close();run();})));
 dialog.showModal();
}
function openCommunicatorOptions(ent){
 if(ent!==activeActor()||!equippedCommunicator(ent))return;
 const actions=[[sessionLabel('Enviar mensagem','发送消息'),openCharacterMessages],
  [sessionLabel('Alarmes e lembretes','闹钟与提醒'),openWorldReminders]];
 if(ent.equipment.wrist===TRANSLATOR_COMMUNICATOR)
  actions.push([sessionLabel('Traduzir fala ou texto','翻译对话或文字'),openCommunicatorTranslation]);
 if(equipmentLightCapable(ent,'wrist'))actions.push([
  equipmentLightOn(ent,'wrist')?sessionLabel('Apagar luz','关灯'):sessionLabel('Acender luz','开灯'),
  ()=>toggleEquipmentLight(ent,'wrist')]);
 openEquipmentOptions(actions);
}
function openCommunicatorTranslation(){
 const actor=activeActor();
 if(!equippedCommunicator(actor)||actor.equipment.wrist!==TRANSLATOR_COMMUNICATOR)return;
 const dialog=document.getElementById('communicatorTranslation');
 const form=dialog.querySelector('form'),select=form.elements.speaker;
 const nearby=state.entities.filter(ent=>ent.type==='npc'&&(ent.speech||ent.lastNpcSpeech)&&ent.sceneId===actor.sceneId&&
  ent.floor===actor.floor&&Math.hypot(ent.x-actor.x,ent.y-actor.y)<=128);
 select.replaceChildren(new Option(sessionLabel('Digitar ou colar texto','输入或粘贴文字'),''),
  ...nearby.map(ent=>new Option(ent.name,ent.speech||ent.lastNpcSpeech)));
 select.onchange=()=>{form.elements.sourceText.value=select.value;};
 form.reset();
 form.querySelector('output').textContent='';
 dialog.querySelector('h3').textContent=sessionLabel('Tradutor-Comunicador','翻译通讯器');
 dialog.querySelector('[data-close]').textContent=sessionLabel('Fechar','关闭');
 form.querySelector('[type=submit]').textContent=sessionLabel('Traduzir','翻译');
 form.elements.sourceText.placeholder=sessionLabel('Fala ou texto original','对话或原文');
 form.elements.language.setAttribute('aria-label',sessionLabel('Idioma de origem','原文语言'));
 form.elements.language.options[0].text=sessionLabel('Detectar idioma','自动检测语言');
 const codes=['en','pt','zh','es','fr','de','it','ja','ru','ko'];
 const names=new Intl.DisplayNames([siteLanguage==='zh-CN'?'zh':'pt'],{type:'language'});
 form.elements.language.replaceChildren(form.elements.language.options[0],...codes.map(code=>new Option(names.of(code),code)));
 dialog.showModal();
}
async function translateCommunicatorText(form){
 const actor=activeActor();
 if(!equippedCommunicator(actor)||actor.equipment.wrist!==TRANSLATOR_COMMUNICATOR)return;
 const text=form.elements.sourceText.value.trim(),output=form.querySelector('output');
 if(!text)return;
 const ptToZh=siteLanguage==='zh-CN';
 const known=ptToZh?translateSiteText(text):text;
 if(known!==text){output.textContent=known;return;}
 const targetLanguage=ptToZh?'zh':'pt';
 const button=form.querySelector('[type=submit]');
 const unavailable=sessionLabel('Tradução indisponível neste navegador ou para este idioma.','当前浏览器或该语言暂不支持翻译。');
 button.disabled=true;
 output.textContent=sessionLabel('Preparando tradução…','正在准备翻译…');
 let detector,translator;
 try{
  let sourceLanguage=form.elements.language.value;
  if(!sourceLanguage&&globalThis.LanguageDetector){
   detector=await LanguageDetector.create();
   [ {detectedLanguage:sourceLanguage}={} ]=await detector.detect(text);
  }
  if(sourceLanguage===targetLanguage){output.textContent=text;return;}
  if(!sourceLanguage||!globalThis.Translator){output.textContent=unavailable;return;}
  translator=await Translator.create({sourceLanguage,targetLanguage,monitor(m){
   m.addEventListener('downloadprogress',event=>{
    output.textContent=sessionLabel('Baixando tradução…','正在下载翻译模型…')+' '+Math.round(event.loaded*100)+'%';
   });
  }});
  output.textContent=await translator.translate(text);
 }catch(error){output.textContent=unavailable;}
 finally{detector?.destroy();translator?.destroy();button.disabled=false;}
}
