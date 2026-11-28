const henEgg='Ovo de galinha';
const henArt=new Image();
henArt.src='assets/creatures/galinha_do_sergio.svg';
let nextHenCall=0;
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
 if(hen.sceneId!==owner.sceneId||hen.floor!==owner.floor||!Number.isFinite(hen.x)||Math.hypot(hen.x-owner.x,hen.y-owner.y)>130){
  hen.sceneId=owner.sceneId;hen.floor=owner.floor;hen.x=owner.x-15;hen.y=owner.y+19;
 }
 const dx=owner.x-hen.x,dy=owner.y-hen.y,d=Math.hypot(dx,dy);
 if(d>29){const step=Math.min(d-27,elapsed*175);hen.x+=step*dx/d;hen.y+=step*dy/d;}
}
function henAction(owner,action,food){
 if(guestCommand('hen',{operation:action,food}))return;
 const hen=sergioHen(owner);
 if(!hen||owner!==activeActor()||owner.hp<=0||actorIncapacitated(owner))return;
 if(action==='release'&&hen.packed){hen.packed=false;delete hen.sceneId;}
 else if(!hen.packed&&Math.hypot(hen.x-owner.x,hen.y-owner.y)<=65){
  if(action==='pack')hen.packed=true;
  else if(action==='collect'&&hen.eggs>0){
   owner.inventory.push(henEgg);hen.eggs--;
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
 const angle=Math.atan2(owner.y-hen.y,owner.x-hen.x);
 ctx.save();ctx.translate(hen.x,hen.y);ctx.rotate(angle);
 ctx.drawImage(henArt,-41,-41,82,82);
 ctx.restore();
}
function openHenMenu(sx,sy,clientX,clientY){
 const owner=activeActor(),hen=owner?.hen;
 if(!hen||hen.packed||hen.sceneId!==state.activeSceneId||hen.floor!==state.currentFloor)return false;
 const {wx,wy}=screenToWorld(sx,sy);
 if(Math.hypot(wx-hen.x,wy-hen.y)>16||Math.hypot(owner.x-hen.x,owner.y-hen.y)>65)return false;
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
