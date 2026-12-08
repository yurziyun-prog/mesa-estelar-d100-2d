const RIVER_RUINS='river_ruins';
const riverRuinsClues=[
 {id:'tracks',x:427,y:309,pt:'Pegadas na lama',zh:'泥地脚印',
  hint:'Duas pessoas seguiram pela margem até a ponte. Uma bota tinha a sola rachada.',
  hintZh:'两个人沿河岸走到了桥边。其中一人的靴底有裂纹。'},
 {id:'marker',x:705,y:407,pt:'Marco de pedra',zh:'石标',
  hint:'A face gravada aponta para montante. O mesmo símbolo se repete nas ruínas.',
  hintZh:'刻有符号的一面朝向上游。遗迹里也有同样的符号。'},
 {id:'relay',x:759,y:263,pt:'Relé soterrado',zh:'半埋的中继器',
  hint:'O relé pertence a uma instalação mais recente. Um cabo segue em direção à muralha.',
  hintZh:'这台中继器来自较新的设施。有一根电缆通向石墙。'}
];

function installRiverRuins(){
 if(state.riverRuinsInstalled||state.scenes[RIVER_RUINS])return;
 const home=state.scenes.scene_1,floor=home?.floors[0],bounds=floor?.terrainBounds||floor?.bounds;
 if(!home?.sanctuaryPassage||!bounds)return;
 const x=bounds.x+bounds.w-40;
 const y=[.62,.76,.44,.86].map(fraction=>bounds.y+bounds.h*fraction).find(candidate=>
  Math.hypot(home.sanctuaryPassage.x-x,home.sanctuaryPassage.y-candidate)>120&&
  !waterDepthAt(floor,x,candidate)&&canMoveTo(0,x,candidate,false,null,null,null,home));
 if(y===undefined)return;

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
 home.investigationPassage={x,y,destination:RIVER_RUINS};
 state.scenes[RIVER_RUINS]={name:'Ruínas do Rio',style:'normal',floors:[wild],
  investigationPassage:{x:105,y:376,destination:'scene_1'}};
 state.entities.push({id:'river_ruins_guardian',name:'Vigia das Ruínas',role:'Fera',type:'npc',species:'Réptil',
  sceneId:RIVER_RUINS,floor:0,x:842,y:160,hp:24,maxHp:24,hunger:100,inventory:[],
  attrs:{FOR:13,DES:12,CON:12,TAM:13,INT:8,POD:10,CAR:7},attitude:'Neutro',
  autoCreatureAttack:true,creature:{form:'reptile',color:'#777c9a',scale:1.35}});
 state.riverRuinsInstalled=true;
}

function riverClueAt(x,y){
 if(state.activeSceneId!==RIVER_RUINS||state.currentFloor!==0)return null;
 const actor=activeActor();
 if(actor?.type!=='pc'||actor.sceneId!==RIVER_RUINS||actor.floor!==0)return null;
 return riverRuinsClues.find(point=>Math.hypot(x-point.x,y-point.y)<=19);
}

function investigateRiverClue(x,y){
 const clue=riverClueAt(x,y);
 if(!clue)return false;
 const actor=activeActor();
 const floor=getScene().floors[0];
 if(actor.hp<=0||actorIncapacitated(actor)||actor.sleepPose)return true;
 if(Math.hypot(actor.x-clue.x,actor.y-clue.y)>65||crossesWall(floor,actor.x,actor.y,clue.x,clue.y)){
  worldNotice(sessionLabel('Aproxime-se do vestígio por um caminho livre.','请从没有障碍的方向接近线索。'));
  return true;
 }
 const evidence=actor.investigationEvidence||[];
 const label=sessionLabel(clue.pt,clue.zh);
 if(evidence.includes(clue.id)){
  worldNotice(label+' · '+sessionLabel(clue.hint,clue.hintZh));
  return true;
 }
 const configured=actor.skillsD100?.find(skill=>skill.name==='Investigação'&&Number.isFinite(skill.total));
 const skill=configured||{name:'Investigação',total:Math.max(1,Math.min(95,mesaSkillBase('INT*2',actor.attrs)))};
 if(!rollD100Skill(actor,skill)){
  worldNotice(label+' · '+sessionLabel('Você ainda não conseguiu interpretar o vestígio.','你还没能解读这条线索。'));
  return true;
 }
 beginEdit();
 actor.investigationEvidence=[...evidence,clue.id];
 finishEdit();saveBank(true);
 worldNotice(label+' · '+sessionLabel(clue.hint,clue.hintZh));
 return true;
}

function drawRiverRuinsClues(g){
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
  }else{
   avatarShape(g,'#576d6b',[[-14,6],[-10,-8],[9,-9],[14,2],[9,8],[-11,10]]);
   g.fillStyle='#91ddd0';g.fillRect(-6,-4,12,3);
   g.strokeStyle='#aa8662';g.lineWidth=2;g.beginPath();g.moveTo(11,4);g.quadraticCurveTo(22,5,21,-4);g.stroke();
  }
  g.restore();
 }
}
