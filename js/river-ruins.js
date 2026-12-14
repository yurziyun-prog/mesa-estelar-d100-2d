const RIVER_RUINS='river_ruins';
const RIVER_CHART='Croqui das Ruínas do Rio';
const RIVER_TREASURE='Selo de bronze das Ruínas';
const riverTreasureSite={id:'cache',x:799,y:312,pt:'Pedras soltas',zh:'松动的碎石',
 hint:'Sob as pedras, a marca da sola rachada termina numa camada de terra revolvida.',
 hintZh:'碎石下，裂纹鞋印停在一层翻动过的泥土旁。'};
const riverRuinsTraps=[
 {id:'slab',x:652,y:395,radius:14,damage:6,pt:'Laje instável',zh:'松动的石板',
  hint:'A laje cede ao peso. Passe pela lateral do caminho.',hintZh:'这块石板受力会下陷。请从小路一侧绕过。'},
 {id:'field',x:868,y:310,radius:16,damage:8,specialty:'eletronica',pt:'Emissor avariado',zh:'损坏的发射器',
  hint:'O emissor descarrega energia quando alguém pisa na placa. Contorne o círculo.',hintZh:'踩上圆盘会触发能量释放。请绕过圆盘。'}
];
const riverRuinsClues=[
 {id:'tracks',x:427,y:309,specialty:'rastrear',pt:'Pegadas na lama',zh:'泥地脚印',
  hint:'Duas pessoas seguiram pela margem até a ponte. Uma bota tinha a sola rachada.',
  hintZh:'两个人沿河岸走到了桥边。其中一人的靴底有裂纹。'},
 {id:'marker',x:705,y:407,pt:'Marco de pedra',zh:'石标',
  hint:'A face gravada aponta para montante. O mesmo símbolo se repete nas ruínas.',
  hintZh:'刻有符号的一面朝向上游。遗迹里也有同样的符号。'},
 {id:'relay',x:759,y:263,specialty:'eletronica',pt:'Relé soterrado',zh:'半埋的中继器',
  hint:'O relé pertence a uma instalação mais recente. Um cabo segue em direção à muralha.',
  hintZh:'这台中继器来自较新的设施。有一根电缆通向石墙。'},
 riverTreasureSite,...riverRuinsTraps
];

function installRiverRuins(bank=state){
 if(bank.scenes[RIVER_RUINS]){stockRiverRuinsChart(bank);return;}
 if(bank.riverRuinsInstalled)return;
 const home=bank.scenes.scene_1,floor=home?.floors[0],bounds=floor?.terrainBounds||floor?.bounds;
 if(!bounds)return;
 if(home.investigationPassage?.destination!==RIVER_RUINS){
  if(!home.sanctuaryPassage)return;
  const x=bounds.x+bounds.w-40;
  const y=[.62,.76,.44,.86].map(fraction=>bounds.y+bounds.h*fraction).find(candidate=>
   Math.hypot(home.sanctuaryPassage.x-x,home.sanctuaryPassage.y-candidate)>120&&
   !waterDepthAt(floor,x,candidate)&&canMoveTo(0,x,candidate,false,null,null,null,home));
  if(y===undefined)return;
  home.investigationPassage={x,y,destination:RIVER_RUINS};
 }

 const wild=createEmptyFloor('mesaGrass');
 wild.level=0;
 wild.terrainBounds={x:56,y:48,w:976,h:660};
 wild.bounds={...wild.terrainBounds};
 for(const [x,y,w,h,mat] of [
  [88,348,350,55,'mesaDrySoil'],[388,237,85,120,'mud'],
  [465,48,115,660,'riverWater'],[443,367,151,64,'bridge'],
  [580,380,270,57,'mesaDrySoil'],[684,117,233,135,'patchyBedrock'],
  [716,249,139,56,'mossJointPaving']
 ])wild.areas.push({x,y,w,h,mat,...(mat==='riverWater'?{water:{color:'#366d68',depth:'deep',waves:.35}}:{})});
 for(const [x1,y1,x2,y2] of [[679,106,916,106],[679,106,679,221],[916,106,916,267],[814,267,916,267]])
  wild.walls.push({x1,y1,x2,y2,width:14,material:'wallCastle',color:'#747b6a'});
 for(const [x,y,type,scale] of [[138,215,'tree',1.25],[220,461,'fruitTree',1.13],
  [322,232,'bush',1.15],[276,565,'tree',1.3],[420,136,'rock',1.12],[600,154,'tree',1.2],
  [607,543,'bush',1.2],[674,532,'tree',1.15],[838,474,'rock',1.22],[935,553,'tree',1.2],
  [963,192,'bush',1.1],[786,203,'cargoContainer',1]])
  wild.props.push({x,y,type,scale});
 bank.scenes[RIVER_RUINS]={name:'Ruínas do Rio',style:'normal',floors:[wild],
  investigationPassage:{x:105,y:376,destination:'scene_1'}};
 bank.entities.push({id:'river_ruins_guardian',name:'Vigia das Ruínas',role:'Fera',type:'npc',species:'Réptil',
  sceneId:RIVER_RUINS,floor:0,x:842,y:160,hp:24,maxHp:24,hunger:100,inventory:[],
  attrs:{FOR:13,DES:12,CON:12,TAM:13,INT:8,POD:10,CAR:7},attitude:'Neutro',
  autoCreatureAttack:true,creature:{form:'reptile',color:'#777c9a',scale:1.35}});
 bank.riverRuinsInstalled=true;
 stockRiverRuinsChart(bank);
}

function stockRiverRuinsChart(bank=state){
 if(bank.riverRuinsChartInstalled)return;
 const chests=bank.scenes.scene_1?.floors[1]?.chests||[];
 const chest=chests.find(entry=>entry.x===585&&entry.y===310)||
  (chests.length===1?chests[0]:null);
 if(!chest)return;
 const loot=chest.loot??=[];
 if(!loot.includes(RIVER_CHART)&&!bank.entities.some(actor=>actor.inventory?.includes(RIVER_CHART)))loot.push(RIVER_CHART);
 bank.riverRuinsChartInstalled=true;
}

function drawRiverChartIcon(g){
 avatarShape(g,'#d7b982',[[-10,-9],[0,-7],[10,-9],[10,8],[0,10],[-10,7]]);
 g.strokeStyle='#4c776e';g.lineWidth=2;
 g.beginPath();g.moveTo(-2,-6);g.quadraticCurveTo(3,-1,-1,8);g.stroke();
 g.strokeStyle='#79563a';g.lineWidth=1.5;
 g.beginPath();g.moveTo(-7,1);g.lineTo(5,1);g.stroke();
}

function drawRiverTreasureIcon(g){
 avatarShape(g,'#ac784b',[[-10,-5],[-5,-10],[5,-10],[10,-5],[10,5],[5,10],[-5,10],[-10,5]]);
 g.strokeStyle='#e2b477';g.lineWidth=1.5;
 g.beginPath();g.arc(0,0,6,0,Math.PI*2);g.stroke();
 g.strokeStyle='#385c53';g.lineWidth=2;
 g.beginPath();g.moveTo(0,-4);g.lineTo(0,4);g.moveTo(-4,-1);g.lineTo(4,-1);g.stroke();
}

function drawRiverChart(g){
 g.fillStyle='#ddc38e';g.fillRect(0,0,320,178);
 const paper=(fill,points)=>{
  g.beginPath();g.moveTo(...points[0]);points.slice(1).forEach(point=>g.lineTo(...point));
  g.closePath();g.fillStyle=fill;g.fill();
 };
 paper('#f0d7a2',[[7,11],[115,7],[208,11],[311,6],[308,73],[313,165],[182,171],[83,166],[10,170],[13,77]]);
 g.strokeStyle='#688778';g.lineWidth=24;g.beginPath();g.moveTo(20,88);
 g.bezierCurveTo(105,60,155,100,219,83);g.quadraticCurveTo(257,73,302,90);g.stroke();
 g.strokeStyle='#99aa8a';g.lineWidth=2;g.beginPath();g.moveTo(22,85);
 g.bezierCurveTo(105,57,155,97,219,80);g.quadraticCurveTo(257,70,299,87);g.stroke();
 paper('#8b6950',[[148,58],[160,57],[164,115],[152,116]]);
 g.strokeStyle='#d5b27a';g.lineWidth=1.5;
 for(let y=64;y<113;y+=6){g.beginPath();g.moveTo(151,y);g.lineTo(160,y);g.stroke();}
 g.fillStyle='#7e654b';
 for(const [x,y] of [[115,48],[126,52],[134,52],[141,58]]){g.beginPath();g.ellipse(x,y,3,5,-.7,0,Math.PI*2);g.fill();}
 g.strokeStyle='#785642';g.lineWidth=3;g.beginPath();g.moveTo(153,127);g.lineTo(164,127);g.stroke();
 paper('#785642',[[168,127],[161,120],[161,134]]);
 g.strokeStyle='#8c6548';g.lineWidth=4;g.beginPath();g.moveTo(232,122);g.lineTo(280,122);
 g.lineTo(280,149);g.lineTo(249,149);g.moveTo(231,135);g.lineTo(231,145);g.stroke();
}

function openRiverRuinsChart(actor){
 if(!actor.inventory?.includes(RIVER_CHART))return;
 const dialog=document.getElementById('riverChartDialog'),art=document.getElementById('riverChartArt');
 const evidence=actor.investigationEvidence||[];
 const canOrient=evidence.includes('tracks')&&evidence.includes('marker');
 const title=characterItemName(RIVER_CHART);
 document.getElementById('riverChartTitle').textContent=title;
 art.setAttribute('aria-label',sessionLabel(
  'Rio na horizontal, ponte ao meio, pegadas acima e ruínas abaixo, à direita. A face gravada do marco aponta para a direita do papel.',
  '河流横贯纸面，中间有桥。脚印在桥上方，遗迹在右下方。石标刻字的一面朝纸面右侧。'));
 drawRiverChart(art.getContext('2d'));
 document.getElementById('riverChartNote').textContent=sessionLabel('Nota à mão · O norte fica contra a corrente.','手写注记：北方在逆流方向。');
 document.getElementById('riverChartClose').textContent=sessionLabel('Fechar','关闭');
 const directions=document.getElementById('riverChartDirections');
 const result=document.getElementById('riverChartResult');
 const journal=document.getElementById('riverChartClues');
 const discovered=riverRuinsClues.filter(clue=>evidence.includes(clue.id));
 journal.hidden=discovered.length===0;
 if(journal.hidden)journal.open=false;
 journal.querySelector('summary').textContent=sessionLabel(
  `Pistas descobertas (${discovered.length})`,`已发现的线索（${discovered.length}）`);
 journal.querySelector('dl').replaceChildren(...discovered.flatMap(clue=>{
  const name=document.createElement('dt'),hint=document.createElement('dd');
  name.textContent=sessionLabel(clue.pt,clue.zh);
  hint.textContent=sessionLabel(clue.hint,clue.hintZh);
  return [name,hint];
 }));
 const refresh=()=>{
  directions.hidden=!canOrient||Boolean(actor.riverChartOriented);
  if(actor.riverChartOriented){
   result.textContent=sessionLabel('O norte fica à direita no croqui. ','草图右侧是北方。')+
    (evidence.includes('relay')?
     sessionLabel('O cabo leva à muralha. Procure na faixa de pedras soltas entre o relé e a muralha.','沿电缆可到石墙。搜索中继器和墙之间的碎石带。'):
     sessionLabel('Examine o relé perto das ruínas para restringir a busca.','查看遗迹旁的中继器，缩小搜索范围。'));
  }else{
   result.textContent=canOrient?
    sessionLabel('Compare as pegadas e o marco gravado com o desenho. Para que lado fica o norte?','对照图上的脚印和石标。哪一侧是北方？'):
    sessionLabel('Examine as pegadas e o marco de pedra para orientar o croqui.','先查看脚印和石标，再确定草图的方位。');
  }
 };
 directions.replaceChildren(...[
  ['↑','up','Acima','上方'],['→','right','À direita','右侧'],['↓','down','Abaixo','下方'],['←','left','À esquerda','左侧']
 ].map(([arrow,direction,pt,zh])=>characterActionButton(arrow+' '+sessionLabel(pt,zh),()=>{
  if(!actor.inventory.includes(RIVER_CHART)||!canOrient||actor.riverChartOriented)return;
  if(guestPage&&!cloudPractice){
   if(guestCommand('inspect',{riverNorth:direction}))
    result.textContent=sessionLabel('Aguardando confirmação do Mestre…','正在等待主持人确认…');
  }else if(orientRiverChart(actor,direction)){
   refresh();
   document.getElementById('riverChartClose').focus();
  }else result.textContent=riverChartWrongNorth();
 })));
 refresh();
 if(!dialog.open)dialog.showModal();
}

function riverChartWrongNorth(){
 return sessionLabel('Essa direção não acompanha a face gravada do marco.','这个方向与石标刻字的一面不一致。');
}

function riverChartAnswerNotice(answer){
 if(answer==='wrong-direction')return riverChartWrongNorth();
 if(answer==='resting')return sessionLabel('Acorde para orientar o croqui.','醒来后才能确定草图的方位。');
 return '';
}

function orientRiverChart(actor,direction){
 if(actor.type!=='pc'||!actor.inventory.includes(RIVER_CHART)||actor.riverChartOriented||
    !['tracks','marker'].every(id=>actor.investigationEvidence?.includes(id)))return false;
 if(direction!=='right')return false;
 beginEdit();
 actor.riverChartOriented=true;
 finishEdit();saveBank(true);
 return true;
}

function mergeRiverProgress(actor,progress){
 if(!progress)return;
 if(Array.isArray(progress.evidence))actor.investigationEvidence=riverRuinsClues.map(point=>point.id)
  .filter(id=>actor.investigationEvidence?.includes(id)||progress.evidence.includes(id));
 if(progress.oriented===true)actor.riverChartOriented=true;
}

function riverTrapBadgeOffset(radius,zoom){
 return radius+11/zoom;
}

function riverClueAt(x,y,{includeTrapBadges=false,touch=false}={}){
 if(state.activeSceneId!==RIVER_RUINS||state.currentFloor!==0)return null;
 const actor=activeActor();
 if(actor?.type!=='pc'||actor.sceneId!==RIVER_RUINS||actor.floor!==0||mesaPreviewActor)return null;
 const {zoom}=state.camera;
 if(includeTrapBadges){
  const markedTrap=riverRuinsTraps.find(trap=>actor.investigationEvidence?.includes(trap.id)&&
   Math.hypot(x-trap.x,y-trap.y+riverTrapBadgeOffset(trap.radius,zoom))*zoom<=12);
  if(markedTrap)return markedTrap;
 }
 // A zoomed-out clue must still be large enough to tap without enlarging the
 // world-space interaction used by the Master.
 let reach=touch?Math.max(19,Math.min(32,14/zoom)):19;
 let closest=null;
 for(const point of riverRuinsClues){
  const distance=Math.hypot(x-point.x,y-point.y);
  if(distance>reach)continue;
  closest=point;
  reach=distance;
 }
 return closest;
}

function riverRuinsSkill(actor,name,formula){
 return actor.skillsD100?.find(skill=>skill.name===name&&Number.isFinite(skill.total))||
  {name,total:Math.max(1,Math.min(95,mesaSkillBase(formula,actor.attrs||{})||0))};
}

function riverEvidenceSkill(actor,clue){
 const investigation=riverRuinsSkill(actor,'Investigação','INT*2');
 if(!clue.specialty)return investigation;
 const [,specialtyName]=mesaCharacterSkills.find(([id])=>id===clue.specialty);
 const specialty=actor.skillsD100?.find(skill=>Number.isFinite(skill.total)&&
  (skill.id===clue.specialty||!skill.id&&skill.name===specialtyName));
 return specialty?.total>investigation.total?specialty:investigation;
}

function riverClueHint(clue,tap){
 const hint=sessionLabel(clue.hint,clue.hintZh);
 if(clue!==riverTreasureSite)return hint;
 return hint+' '+(tap?
  sessionLabel('Aproxime-se e toque em Interagir para escavar.','靠近后点按“互动”进行挖掘。'):
  sessionLabel('Aproxime-se e pressione E para escavar.','靠近后按 E 挖掘。'));
}

function riverClueRollNotice({clueId,skill,roll,target},tap){
 const clue=riverRuinsClues.find(point=>point.id===clueId);
 if(!clue||typeof skill!=='string'||!Number.isFinite(roll)||!Number.isFinite(target))return '';
 const label=sessionLabel(clue.pt,clue.zh);
 const feedback=roll<=target?riverClueHint(clue,tap):
  sessionLabel('Você ainda não conseguiu interpretar o vestígio.','你还没能解读这条线索。');
 return label+' · '+mesaSkillLabel(skill)+' '+roll+'/'+target+' · '+feedback;
}

function investigateRiverClue(x,y,tap=false,onRoll=null){
 const clue=riverClueAt(x,y);
 if(!clue)return false;
 const actor=activeActor();
 const evidence=actor.investigationEvidence||[];
 const known=evidence.includes(clue.id);
 const online=guestPage&&!cloudPractice;
 // A confirmed clue is already on the character sheet. Only discoveries
 // need a new request to the Master.
 if(online&&(!known||!cloudCampaign.active||cloudPracticeSwitching||cloudGuestMapPending(actor)))
  return guestCommand('inspect',{x,y});
 const floor=getScene().floors[0];
 if(actor.hp<=0||actorIncapacitated(actor)||actor.sleepPose)return true;
 const report=message=>{
  worldNotice(message);
  if(tap&&!online)say(actor,message);
 };
 if(Math.hypot(actor.x-clue.x,actor.y-clue.y)>65||crossesWall(floor,actor.x,actor.y,clue.x,clue.y)){
  report(sessionLabel('Aproxime-se do vestígio por um caminho livre.','请从没有障碍的方向接近线索。'));
  return true;
 }
 if(clue.radius&&getScene().riverSprungTraps?.includes(clue.id)){
  report(sessionLabel('O mecanismo já disparou.','这个机关已经触发过了。'));
  return true;
 }
 if(clue===riverTreasureSite){
  if(getScene().riverTreasureRecovered){
   report(sessionLabel('O esconderijo já foi escavado.','这个藏匿点已经挖掘过了。'));
   return true;
  }
  if(!actor.riverChartOriented||!evidence.includes('relay')){
   report(sessionLabel('Cruze o croqui orientado com a pista do relé para examinar as pedras.','先确定草图的方位，再结合中继器的线索查看碎石。'));
   return true;
  }
 }
 if(known){
  report(sessionLabel(clue.pt,clue.zh)+' · '+riverClueHint(clue,tap));
  return true;
 }
 const skill=riverEvidenceSkill(actor,clue),roll=d100Roll();
 publishSkillRoll(actor,skill,roll,skill.total);
 const result={clueId:clue.id,skill:skill.name,roll,target:skill.total};
 onRoll?.(result);
 if(roll<=skill.total){
  beginEdit();
  actor.investigationEvidence=[...evidence,clue.id];
  finishEdit();saveBank(true);
 }
 report(riverClueRollNotice(result,tap));
 return true;
}

function riverTrapContact(actor,floor,sprung,id){
 return riverRuinsTraps.find(point=>(id===undefined||point.id===id)&&!sprung?.includes(point.id)&&
  Math.hypot(actor.x-point.x,actor.y-point.y)<=point.radius&&
  !crossesWall(floor,actor.x,actor.y,point.x,point.y));
}

function riverTrapOutcomeNotice({id,damage,checks,spent}){
 const trap=riverRuinsTraps.find(point=>point.id===id);
 if(!trap)return '';
 if(spent)return sessionLabel('O mecanismo já disparou.','这个机关已经触发过了。');
 if(!Number.isFinite(damage)||!Array.isArray(checks)||!checks.length||
    !checks.every(check=>typeof check?.skill==='string'&&Number.isFinite(check.roll)&&Number.isFinite(check.target)))return '';
 const [dodge,resistance]=checks;
 const evaded=dodge.roll<=dodge.target;
 const resisted=resistance&&resistance.roll<=resistance.target;
 const outcome=evaded?sessionLabel('Você escapou com Esquiva.','你通过闪避躲开了机关。'):
  (resisted?sessionLabel('A resistência reduziu o dano. ','体质检定减轻了伤害。'):'')+
  sessionLabel('Dano: ','伤害：')+damage+' PV';
 const rolled=checks.map(({skill,roll,target})=>mesaSkillLabel(skill)+' '+roll+'/'+target).join(' · ');
 return sessionLabel(trap.pt,trap.zh)+' · '+rolled+' · '+outcome;
}

function rollRiverTrap(actor,trap){
 const rolls=[];
 const check=(name,formula)=>{
  const skill=riverRuinsSkill(actor,name,formula),roll=d100Roll();
  rolls.push({skill,roll});
  return roll<=skill.total;
 };
 const evaded=check('Esquiva','DES*2');
 const resisted=!evaded&&check('Resistência','CON*2');
 const damage=evaded?0:resisted?Math.floor(trap.damage/2):trap.damage;
 const result={id:trap.id,damage,checks:rolls.map(({skill,roll})=>({skill:skill.name,roll,target:skill.total}))};
 return {damage,rolls,result,notice:riverTrapOutcomeNotice(result)};
}

function triggerRiverTrap(actor,floor){
 if(actor.type!=='pc'||actor.floor!==0||actor.hp<=0)return false;
 const scene=getScene();
 const trap=riverTrapContact(actor,floor,scene.riverSprungTraps);
 if(!trap)return false;
 if(guestPage&&!cloudPractice&&!mesaPreviewActor&&cloudCampaign.active){
  if(performance.now()>=(cloudCampaign.nextTrapAttempt??0)&&!actionSending&&
     (!cloudActionFeedback||cloudActionFeedback.delayed)){
   cloudCampaign.nextTrapAttempt=performance.now()+1200;
   submitCloudWorldAction('interact',{riverTrap:trap.id});
  }
  return true;
 }
 if(!localExpeditionActor(actor))return false;
 const {damage,rolls,notice}=rollRiverTrap(actor,trap);
 for(const {skill,roll} of rolls)publishSkillRoll(actor,skill,roll,skill.total);
 beginEdit();
 scene.riverSprungTraps=[...(scene.riverSprungTraps||[]),trap.id];
 actor.hp=Math.max(0,actor.hp-damage);
 finishEdit();saveBank(true);
 if(damage){
  markBattleMotion(actor,'hit',actor.x-trap.x,actor.y-trap.y);
  updateUI();
 }
 say(actor,notice);
 worldNotice(notice);
 return true;
}

function riverExcavationTarget(x,y){
 return Math.hypot(x-riverTreasureSite.x,y-riverTreasureSite.y)<=19;
}

function riverExcavationProblem(actor,floor,recovered,reach=62){
 const site=riverTreasureSite;
 if(Math.hypot(actor.x-site.x,actor.y-site.y)>reach||crossesWall(floor,actor.x,actor.y,site.x,site.y)){
  return sessionLabel('Aproxime-se do esconderijo por um caminho livre.','请从没有障碍的方向接近藏匿点。');
 }
 if(recovered)return sessionLabel('O esconderijo já foi escavado.','这个藏匿点已经挖掘过了。');
 if(!actor.investigationEvidence?.includes(site.id))
  return sessionLabel('Examine as pedras antes de escavar.','挖掘前请查看碎石。');
 if(!diggableAt(floor,site.x,site.y)||damageTargetAt(floor,site.x,site.y))
  return sessionLabel('O esconderijo está coberto e não pode ser escavado.','藏匿点被覆盖，无法挖掘。');
 return '';
}

function riverExcavationSuccess(){
 return sessionLabel('Você desenterrou o selo de bronze das Ruínas.','你挖出了遗迹的青铜印章。');
}

function digRiverTreasure(actor,floor,x,y){
 if(actor.type!=='pc'||actor.sceneId!==RIVER_RUINS||actor.floor!==0||
    !localExpeditionActor(actor)||!riverExcavationTarget(x,y))return false;
 const scene=getScene();
 const problem=riverExcavationProblem(actor,floor,scene.riverTreasureRecovered);
 if(problem){worldNotice(problem);return true;}
 beginEdit();
 scene.riverTreasureRecovered=true;
 actor.inventory.push(RIVER_TREASURE);
 finishEdit();saveBank(true);updateUI();
 const message=riverExcavationSuccess();
 worldNotice(message);
 if(touchPointer.matches)say(actor,message);
 return true;
}

function interactRiverExcavation(actor,floor){
 const {id,x,y}=riverTreasureSite;
 return actor.sceneId===RIVER_RUINS&&actor.floor===0&&
  actor.investigationEvidence?.includes(id)&&Math.hypot(actor.x-x,actor.y-y)<=38&&
  digRiverTreasure(actor,floor,x,y);
}

function drawRiverRuinsClues(g,scene,actor){
 for(const clue of riverRuinsClues){
  g.save();g.translate(clue.x,clue.y);
  if(clue.id==='tracks'){
   g.rotate(-.43);
   g.fillStyle='#594636';g.strokeStyle='#c1a68b';g.lineWidth=.85;
   for(const [x,y] of [[-9,11],[3,4],[-5,-4],[7,-12]]){
    g.beginPath();g.ellipse(x,y,3.8,6.1,.22,0,Math.PI*2);g.fill();g.stroke();
   }
  }else if(clue.id==='marker'){
   avatarShape(g,'#91a18c',[[-9,9],[-8,-10],[-3,-15],[6,-14],[9,-7],[8,9]]);
   g.fillStyle='#456257';g.fillRect(-2,-9,4,12);g.fillRect(-5,-5,10,3);
  }else if(clue.id==='relay'){
   avatarShape(g,'#576d6b',[[-14,6],[-10,-8],[9,-9],[14,2],[9,8],[-11,10]]);
   g.fillStyle='#91ddd0';g.fillRect(-6,-4,12,3);
   g.strokeStyle='#aa8662';g.lineWidth=2;g.beginPath();g.moveTo(11,4);g.quadraticCurveTo(22,5,21,-4);g.stroke();
  }else if(clue===riverTreasureSite){
   const recovered=scene.riverTreasureRecovered;
   g.fillStyle=recovered?'#42332c':'#79664f';
   g.beginPath();g.ellipse(0,2,16,8,-.25,0,Math.PI*2);g.fill();
   avatarShape(g,'#7c8470',[[-16,4],[-14,-2],[-8,-5],[-4,0],[-7,6]]);
   avatarShape(g,'#a09a80',[[5,6],[9,0],[16,1],[19,5],[13,9]]);
   avatarShape(g,'#898672',[[1,-7],[6,-10],[12,-8],[13,-4],[4,-2]]);
  }else{
   const sprung=scene.riverSprungTraps?.includes(clue.id);
   const spotted=actor?.investigationEvidence?.includes(clue.id);
   const slab=clue.id==='slab';
   avatarShape(g,sprung?'#51493d':slab?'#797964':'#59655c',[[-12,0],[-7,-8],[5,-9],[11,-4],[12,5],[2,9],[-8,6]]);
   g.strokeStyle=sprung?'#262821':slab?'#57594b':'#849288';g.lineWidth=1.5;
   g.beginPath();g.moveTo(-7,-3);g.lineTo(-1,-1);g.lineTo(-3,4);g.lineTo(6,5);g.stroke();
   if(!slab){g.fillStyle=sprung?'#484c40':'#7ba79a';g.fillRect(4,-4,4,2);}
   if(spotted)drawRiverTrapWarning(g,clue.radius,sprung);
  }
  g.restore();
 }
}

function drawRiverTrapWarning(g,radius,sprung){
 const zoom=state.camera.zoom;
 if(!sprung){
  // Keep the hazard outline in world units so it shows the contact radius.
  g.beginPath();g.arc(0,0,radius,0,Math.PI*2);
  g.strokeStyle='#1d211c';g.lineWidth=3.5/zoom;g.stroke();
  g.setLineDash([4/zoom,3/zoom]);
  g.strokeStyle='#ffdb82';g.lineWidth=1.5/zoom;g.stroke();
  g.setLineDash([]);
 }
 // Keep the status readable when the player zooms out.
 g.translate(0,-riverTrapBadgeOffset(radius,zoom));g.scale(1/zoom,1/zoom);
 g.fillStyle='#192420';g.strokeStyle=sprung?'#afc4bb':'#ffdb82';g.lineWidth=1.5;
 g.beginPath();
 if(sprung)g.arc(0,0,8,0,Math.PI*2);
 else{g.moveTo(0,-9);g.lineTo(9,7);g.lineTo(-9,7);g.closePath();}
 g.fill();g.stroke();
 g.lineWidth=1.8;g.lineCap='round';g.beginPath();
 if(sprung){g.moveTo(-3.5,0);g.lineTo(-1,2.5);g.lineTo(4,-2.5);}
 else{g.moveTo(0,-3);g.lineTo(0,1);g.moveTo(0,4);g.lineTo(0,4.2);}
 g.stroke();
}
