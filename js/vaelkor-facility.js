const VAELKOR_MAP='vaelkor_facility';
const antidoteParts=['Amostra do agente V','Reagente neutralizante','Catalisador de estabilização'];
const facilityNodes={
 panel:{x:657,y:390,label:'Painel de segurança',color:'#49d6e7'},
 hatch:{x:540,y:397,label:'Escotilha de manutenção',color:'#78adc9'},
 return:{x:540,y:550,label:'Escotilha de retorno',color:'#78adc9'},
 sample:{x:470,y:565,label:'Amostra do agente V',color:'#6ce4a1',part:0},
 reagent:{x:745,y:390,label:'Reagente neutralizante',color:'#6ce4a1',part:1},
 catalyst:{x:952,y:390,label:'Catalisador de estabilização',color:'#6ce4a1',part:2},
 terminal:{x:1160,y:330,label:'Terminal de arquivos',color:'#6ce9ff'}
};
function facilityWall(floor,x1,y1,x2,y2){
 floor.walls.push({x1,y1,x2,y2,width:16,material:'scifiBulkhead',style:'futurist'});
}
function buildVaelkorFacility(){
 const upper=createEmptyFloor(), lower=createEmptyFloor();
 upper.level=0;lower.level=-1;
 upper.bounds=upper.terrainBounds={x:60,y:145,w:1240,h:300};
 lower.bounds=lower.terrainBounds={x:415,y:480,w:205,h:155};
 upper.areas.push({x:60,y:145,w:1240,h:300,mat:'scifiMetal'},...[
  [70,155,220,'cyberFloor'],[308,155,190,'scifiGrate'],[520,155,172,'scifiMetal'],
  [713,155,165,'scifiGrate'],[900,155,131,'scifiMetal'],[1050,155,238,'cyberFloor']
 ].map(([x,y,w,mat])=>({x,y,w,h:278,mat})));
 for(const [x1,y1,x2,y2] of [[60,145,1300,145],[60,445,1300,445],[60,145,60,445],[1300,145,1300,445]])facilityWall(upper,x1,y1,x2,y2);
 for(const [x,y,name] of [[300,290,'lockdown'],[510,290,'maintenance'],[702,290,'laser'],[888,290,'laboratory'],[1041,290,'archive']]){
  facilityWall(upper,x,145,x,y-42);facilityWall(upper,x,y+42,x,445);
  upper.doors.push({x,y,width:84,orient:'v',style:'futurist',mechanism:'sliding',open:name!=='laser',facilityDoor:name});
 }
 lower.areas.push({x:415,y:480,w:205,h:155,mat:'scifiGrate'});
 for(const [x1,y1,x2,y2] of [[415,480,620,480],[415,635,620,635],[415,480,415,635],[620,480,620,635]])facilityWall(lower,x1,y1,x2,y2);
 upper.props.push(...[
  [125,190,'neonTubeMagenta'],[385,190,'industrialPipe'],[470,375,'industrialGenerator'],
  [760,190,'scifiConsole'],[935,180,'medBed'],[1225,180,'futureLightPanel'],[1250,380,'cargoContainer']
 ].map(([x,y,type])=>({x,y,type,style:'futurist'})));
 return {name:'Estação V-17 · Arquivo Vaelkor',style:'futurist',floors:[upper,lower],
  weather:{mode:'clear',kind:'clear'},facility:{security:true}};
}
function installVaelkorFacility(){
 if(state.vaelkorFacilityInstalled)return;
 state.vaelkorFacilityInstalled=true;
 if(state.scenes[VAELKOR_MAP])return;
 state.scenes[VAELKOR_MAP]=buildVaelkorFacility();
 for(const [index,x,y] of [[1,420,242],[2,595,284],[3,813,263]]){
  state.entities.push({id:'vaelkor_sentinel_'+index,name:'Sentinela V-0'+index,type:'npc',role:'Monstro',species:'Robô',
   sceneId:VAELKOR_MAP,floor:0,x,y,hp:13,maxHp:13,hunger:100,attitude:'Hostil',naturalArmor:3,
   facilityPatrol:{x,y,phase:index},autoCreatureAttack:true,inventory:[],
   attrs:{FOR:12,DES:11,CON:12,INT:8,TAM:11,POD:8,CAR:3}});
 }
}
function facilityTerminalMessage(){
 return siteLanguage==='zh-CN'?
  'V-17 档案｜Vaelkor 的护盾依赖外置中继器。行动顺序：先切断战区两台中继器，再攻击护盾短暂消失时露出的核心。V 型毒剂解药：在终端混合 V 型毒剂样本和中和剂，最后加入稳定催化剂。样本在检修舱，中和剂在消毒区，催化剂在实验室。':
  'ARQUIVO V-17 · O escudo de Vaelkor depende de dois relés externos. Desligue os dois relés na arena e ataque o núcleo durante a queda do escudo. ANTÍDOTO · No terminal, misture a amostra do agente V com o reagente neutralizante e adicione o catalisador por último. A amostra está na manutenção, o reagente na descontaminação e o catalisador no laboratório.';
}
function interactVaelkorFacility(actor){
 const scene=getScene();
 if(!scene.facility||actor.sceneId!==state.activeSceneId)return false;
 const entries=Object.entries(facilityNodes).filter(([id])=>(id==='return'||id==='sample')===(actor.floor===1));
 const nearest=entries.map(([id,node])=>({id,node,d:Math.hypot(node.x-actor.x,node.y-actor.y)})).sort((a,b)=>a.d-b.d)[0];
 if(!nearest||nearest.d>39)return false;
 const {id,node}=nearest;
 if(id==='hatch'||id==='return'){
  const floor=id==='hatch'?1:0,x=566,y=id==='hatch'?550:397;
  if(!canMoveTo(floor,x,y)||!stairLandingUnoccupied(scene,floor,x,y,actor.id)){say(actor,'Escotilha bloqueada.');return true;}
  actor.floor=floor;actor.x=x;actor.y=y;
  state.currentFloor=floor;updateFloorLabel();
 }else if(id==='panel'){
  scene.facility.security=false;
  const barrier=scene.floors[0].doors.find(d=>d.facilityDoor==='laser');
  if(barrier)barrier.open=true;
  say(actor,siteLanguage==='zh-CN'?'监控和激光门已关闭。':'Câmeras e barreira laser desativadas.');
 }else if(id==='terminal'){
  let text=facilityTerminalMessage();
  if(antidoteParts.every(part=>actor.inventory.includes(part))){
   for(const part of antidoteParts){const index=actor.inventory.indexOf(part);actor.inventory.splice(index,1);actor.inventoryCells?.splice(index,1);}
   actor.inventory.push('Antídoto V-17');actor.facilityAntidoteMade=true;
   text+=' '+(siteLanguage==='zh-CN'?'V-17 解毒剂已合成。':'Antídoto V-17 sintetizado.');
  }
  worldNotice(text);
 }else if(!actor.facilityAntidoteMade&&!actor.inventory.includes(antidoteParts[node.part])){
  actor.inventory.push(antidoteParts[node.part]);say(actor,'Recolhido: '+node.label);
 }
 updateUI();saveBank();return true;
}
const facilityHitAt=new WeakMap();
function facilitySweepAngle(index,now){return Math.sin(now/1350+index*1.8)*1.1+Math.PI/2;}
function updateVaelkorHazards(now,elapsed){
 const scene=getScene();
 if(guestPage||state.mode==='architect'||!scene.facility)return;
 const floor=scene.floors[0];
 const actors=state.entities.filter(ent=>ent.sceneId===state.activeSceneId&&ent.floor===0&&ent.hp>0);
 if(state.currentFloor===0){
  for(const robot of actors){
   const patrol=robot.facilityPatrol;
   if(!patrol||robot===activeActor()||robot===draggingEntity||actors.some(ent=>ent.type==='pc'&&Math.hypot(robot.x-ent.x,robot.y-ent.y)<175))continue;
   const target=patrol.x+Math.sin(now/2400+patrol.phase)*42;
   const move=Math.sign(target-robot.x)*Math.min(Math.abs(target-robot.x),34*elapsed);
   if(move&&canWalkStep(robot,robot.x+move,robot.y)){robot.x+=move;markEntityWalking(robot,130);}
  }
 }
 if(!scene.facility.security)return;
 for(const actor of state.entities){
  if(actor.type!=='pc'||actor.hp<=0||actor.sceneId!==state.activeSceneId||actor.floor!==0||now<(facilityHitAt.get(actor)||0))continue;
  const cameraHit=[{x:410,y:165},{x:600,y:165}].some(({x,y},i)=>{
   const dx=actor.x-x,dy=actor.y-y;
   return Math.hypot(dx,dy)<170&&Math.cos(Math.atan2(dy,dx)-facilitySweepAngle(i,now))>.92&&!crossesWall(floor,x,y,actor.x,actor.y);
  });
  const laser=Math.abs(actor.x-702)<18&&Math.abs(actor.y-290)<42;
  if(!cameraHit&&!laser)continue;
  facilityHitAt.set(actor,now+3500);
  actor.hp=Math.max(0,actor.hp-(laser?4:2));
  say(actor,laser?'⚡ Barreira laser':'⚠ Alarme: defesa automática');
  if(actor===activeActor())updateUI();
  saveBank(true);
 }
}
function drawVaelkorFacility(scene){
 if(!scene.facility)return;
 const lower=state.currentFloor===1,now=Date.now();
 ctx.save();ctx.translate(state.camera.x,state.camera.y);ctx.scale(state.camera.zoom,state.camera.zoom);
 for(const [id,node] of Object.entries(facilityNodes)){
  if((id==='return'||id==='sample')!==lower)continue;
  ctx.fillStyle='#172532';ctx.strokeStyle=node.color;ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(node.x-13,node.y-10,26,20,4);ctx.fill();ctx.stroke();
  ctx.fillStyle=node.color;ctx.font='600 11px system-ui';ctx.textAlign='center';
  ctx.fillText(node.label,node.x,node.y+27);
  if(id==='hatch'||id==='return'){
   for(let i=-8;i<=8;i+=4)ctx.fillRect(node.x+i,node.y-6,2,12);
  }else ctx.fillRect(node.x-6,node.y-3,12,6);
 }
 if(!lower){
  const labels=siteLanguage==='zh-CN'?['入口','监控区','检修区','消毒区','实验室','档案室']:
   ['ENTRADA','VIGILÂNCIA','MANUTENÇÃO','DESCONTAMINAÇÃO','LABORATÓRIO','ARQUIVO'];
  ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#8ddceb';
  [175,407,602,793,964,1165].forEach((x,index)=>ctx.fillText(labels[index],x,175));
 }
 if(!lower&&scene.facility.security){
  for(const [{x,y},index] of [[{x:410,y:165},0],[{x:600,y:165},1]]){
   const angle=facilitySweepAngle(index,now);
   ctx.fillStyle='#ed8f4940';ctx.beginPath();ctx.moveTo(x,y);
   ctx.arc(x,y,170,angle-.40,angle+.40);ctx.closePath();ctx.fill();
   ctx.fillStyle='#f1a15d';ctx.fillRect(x-7,y-5,14,10);
  }
  ctx.strokeStyle='#ff596d';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(702,251);ctx.lineTo(702,329);ctx.stroke();
 }
 ctx.restore();
}
