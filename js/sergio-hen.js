const henEgg='Ovo de galinha';
const henArt=new Image();
henArt.src='assets/creatures/galinha_do_sergio.svg';
let nextHenCall=0;
const henRoam=new WeakMap();
const henReach=94;
function henCanStand(owner,x,y){
 const scene=state.scenes[owner.sceneId],floor=scene?.floors[owner.floor];
 return Boolean(floor)&&waterDepthAt(floor,x,y)!=='deep'&&
  canMoveTo(owner.floor,x,y,false,null,null,null,scene);
}
function henSpot(owner,angle,radii){
 for(const radius of radii)for(let i=0;i<12;i++){
  const direction=angle+i*Math.PI/6;
  const x=owner.x+Math.cos(direction)*radius,y=owner.y+Math.sin(direction)*radius;
  if(henCanStand(owner,x,y))return {x,y};
 }
 return null;
}
function placeHen(owner,hen){
 const spot=henSpot(owner,Math.PI/8,[51,40,30,19]);
 if(!spot)return false;
 Object.assign(hen,spot,{sceneId:owner.sceneId,floor:owner.floor,action:'idle',heading:Math.PI/8});
 henRoam.delete(owner);
 return true;
}
function advanceHen(owner,hen,elapsed,now){
 const distance=Math.hypot(hen.x-owner.x,hen.y-owner.y);
 if(hen.sceneId!==owner.sceneId||hen.floor!==owner.floor||!Number.isFinite(distance)||distance>175){
  placeHen(owner,hen);
  return;
 }
 let roam=henRoam.get(owner);
 if(!roam){roam={until:0,target:null};henRoam.set(owner,roam);}
 const regroup=distance>80||distance<36;
 if((regroup&&!roam.regroup)||now>=roam.until){
  const bearing=Math.atan2(hen.y-owner.y,hen.x-owner.x);
  const angle=regroup?bearing:bearing+(Math.random()-.5)*2.3;
  roam.target=henSpot(owner,angle,regroup?[50,39,30]:[49+Math.random()*18,38]);
  roam.regroup=regroup;
  roam.until=now+2400;
 }
 if(!roam.target)return;
 const dx=roam.target.x-hen.x,dy=roam.target.y-hen.y,d=Math.hypot(dx,dy);
 const step=Math.min(d,elapsed*(regroup?106:39));
 if(d>2){
  const x=hen.x+step*dx/d,y=hen.y+step*dy/d;
  const floor=state.scenes[owner.sceneId].floors[owner.floor];
  const separation=Math.hypot(x-owner.x,y-owner.y);
  if(separation>=36||separation>distance){
   if(henCanStand(owner,x,y)&&Math.abs(reliefAt(floor,x,y)-reliefAt(floor,hen.x,hen.y))<=.25){
    Object.assign(hen,{x,y,heading:Math.atan2(dy,dx),action:'walk'});
    return;
   }
  }
 }
 roam.target=null;
 roam.until=now+(regroup?350:1300+Math.random()*2000);
 hen.action=regroup||d>2?'idle':'scratch';
}
function henText(pt,zh){return siteLanguage==='zh-CN'?zh:pt;}
function sergioHen(owner){
 if(owner?.type!=='pc'||normalizeEquipmentName(owner.name).trim()!=='sergio leone')return null;
 return owner.hen??={lastDay:worldDay(),eggs:0,packed:false};
}
function updateSergioHen(elapsed){
 const viewer=activeActor(),visibleHen=viewer?.hen;
 if(visibleHen&&!visibleHen.packed&&viewer.sceneId===state.activeSceneId&&viewer.floor===state.currentFloor&&performance.now()>=nextHenCall){
  nextHenCall=performance.now()+22000+Math.random()*14000;
  playGameSound('hen',.095);
 }
 if(guestPage)return;
 const owner=state.entities.find(ent=>ent.type==='pc'&&normalizeEquipmentName(ent.name).trim()==='sergio leone');
 const hen=sergioHen(owner);if(!hen)return;
 const day=worldDay();
 if(day>hen.lastDay){hen.eggs+=day-hen.lastDay;hen.lastDay=day;saveBank(true);}
 if(hen.packed||!owner.sceneId)return;
 advanceHen(owner,hen,elapsed,performance.now());
}
function henAction(owner,action,food){
 if(guestCommand('hen',{operation:action,food}))return;
 const hen=sergioHen(owner);
 if(!hen||owner!==activeActor()||owner.hp<=0||actorIncapacitated(owner))return;
 if(action==='release'&&hen.packed){hen.packed=false;delete hen.sceneId;}
 else if(!hen.packed&&hen.sceneId===owner.sceneId&&hen.floor===owner.floor&&Math.hypot(hen.x-owner.x,hen.y-owner.y)<=henReach){
  if(action==='pack')hen.packed=true;
  else if(action==='collect'&&hen.eggs>0){
   if(!storeGatheredFood(owner,henEgg)){
    worldNotice(henText('Sem espaço no inventário.','背包没有空位。'));return;
   }
   hen.eggs--;
   worldNotice(henText('Ovo recolhido.','已收取鸡蛋。'));
  }else if(action==='feed'&&characterItems[food]?.use==='food'&&owner.inventory.includes(food)){
   const i=owner.inventory.indexOf(food);
   owner.inventory.splice(i,1);owner.inventoryCells?.splice(i,1);
   hen.fedDay=worldDay();worldNotice(henText('A galinha comeu.','母鸡吃了你喂的食物。'));
  }else return;
 }else return;
 if(!playerHostView)playGameSound('hen',.18);
 saveBank();updateUI();
}
function drawSergioHen(owner){
 const hen=owner.hen;if(!hen||hen.packed||hen.sceneId!==owner.sceneId||hen.floor!==owner.floor)return;
 if(!henArt.complete||!henArt.naturalWidth)return;
 const now=performance.now()/1000;
 const walking=hen.action==='walk',scratching=hen.action==='scratch';
 const phase=now*(walking?18:13);
 ctx.save();ctx.translate(hen.x,hen.y);ctx.rotate(hen.heading||0);
 if(scratching){
  const stroke=(now*3)%1;
  ctx.fillStyle='#ae9570';
  for(let i=0;i<4;i++){
   ctx.globalAlpha=(1-stroke)*.75;
   ctx.fillRect(-5-stroke*(7+i*2),(-1)**i*(4+i*1.8),1.5,1.5);
  }
  ctx.globalAlpha=1;
 }
 if(walking||scratching){
  ctx.strokeStyle='#d9952a';ctx.lineWidth=1.4;ctx.lineCap='round';
  for(const side of [-1,1]){
   const stride=walking?Math.sin(phase)*side*3:side===1?Math.sin(phase)*4:0;
   const x=1+stride,y=side*7;
   ctx.beginPath();ctx.moveTo(stride*.6,side*3);ctx.lineTo(x,y);
   ctx.lineTo(x+3,y+side);ctx.stroke();
  }
 }
 ctx.rotate(walking?Math.sin(phase)*.045:scratching?Math.sin(phase)*.075:0);
 ctx.drawImage(henArt,-46,-46,92,92);
 ctx.restore();
}
function openHenMenu(sx,sy,clientX,clientY){
 const owner=activeActor(),hen=owner?.hen;
 if(!hen||hen.packed||hen.sceneId!==state.activeSceneId||hen.floor!==state.currentFloor)return false;
 const {wx,wy}=screenToWorld(sx,sy);
 if(Math.hypot(wx-hen.x,wy-hen.y)>16||Math.hypot(owner.x-hen.x,owner.y-hen.y)>henReach)return false;
 closeArchitectContextMenu();
 const menu=document.createElement('div');menu.id='architectContextMenu';menu.className='architect-context-menu';
 const add=(label,action,food)=>{
  const button=document.createElement('button');button.type='button';button.textContent=label;
  button.onclick=()=>{closeArchitectContextMenu();henAction(owner,action,food);};menu.append(button);
 };
 add(henText('Colocar na mochila','放进背包'),'pack');
 if(hen.eggs)add(henText('Recolher ovo','收取鸡蛋')+' ('+hen.eggs+')','collect');
 for(const food of new Set(owner.inventory.filter(item=>characterItems[item]?.use==='food'))){
  add(henText('Dar ','喂食：')+characterItemName(food),'feed',food);
 }
 document.body.append(menu);
 menu.style.left=Math.max(0,Math.min(clientX,innerWidth-menu.offsetWidth-6))+'px';
 menu.style.top=Math.max(0,Math.min(clientY,innerHeight-menu.offsetHeight-6))+'px';
 return true;
}
function renderHenPouch(owner){
 const root=document.getElementById('henPouch');
 root.replaceChildren();
 if(owner.hen?.packed){
  const button=characterActionButton(henText('🐔 Soltar galinha da mochila','🐔 把母鸡从背包里放出来'),()=>henAction(owner,'release'));
  root.append(button);
 }
}
