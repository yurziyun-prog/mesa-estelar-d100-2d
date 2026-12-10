const legacyCharacterItems={
 'Espada Curta':{slot:'hand'},'Lança':{slot:'hand'},'Cajado Arcano':{slot:'hand'},'Pistola':{slot:'hand'},
 'Espada':{slot:'hand'},'Cajado':{slot:'hand'},'Arco':{slot:'hand'},'Escudo':{slot:'hand'},
 'Gorro de viagem':{slot:'head'},'Casaco de viagem':{slot:'body',color:'#577282'},
 'Colete de couro':{slot:'body',color:'#76543e'},'Botas':{slot:'feet'},
 'Lanterna de Óleo':{slot:'hand',use:'light'},
 'Mochila de Viagem':{slot:'pack',capacity:8,data:{nome_zh:'旅行背包',preco:'45',descricao:'Mochila com oito espaços.',descricao_zh:'提供八个背包格。'}},
 'Fruta colhida':{use:'food',nutrition:16,data:{nome_zh:'采摘的水果'}},
 'Peixe pescado':{use:'food',nutrition:22,data:{nome_zh:'钓到的鱼'}},
 'Ovo de galinha':{use:'food',nutrition:12,data:{nome_zh:'鸡蛋'}},
 [sanctuaryKey]:{data:{nome_zh:'卡利科设备仓库门卡'}},
 [RIVER_CHART]:{data:{nome_zh:'河畔遗迹草图',
   descricao:'Um desenho antigo da ponte e das ruínas, sem indicação clara do norte.',
   descricao_zh:'一张画有桥梁和遗迹的旧草图，北方未明确标出。'}},
 [RIVER_TREASURE]:{data:{nome_zh:'遗迹青铜印章',
   descricao:'Um selo de bronze com o mesmo traço gravado no marco de pedra.',
   descricao_zh:'一枚青铜印章，刻有与石标相同的符号。'}},
 [sanctuaryPulse]:{slot:'hand',data:{nome_zh:'休眠发射器',
   descricao:'Equipamento veterinário de Calico. Equipe na mão e use E perto do Lagarto de Basalto.',
   descricao_zh:'卡利科兽医设备。装备到手上，在玄武岩蜥蜴附近按 E。'}},
 'Ração':{use:'food'},'Poção':{use:'heal'}
};
const characterSlots={head:'Cabeça',body:'Tronco',feet:'Pés',hand:'Mão direita',leftHand:'Mão esquerda',wrist:'Pulso',waist:'Cintura',pack:'Mochila equipada'};
const characterItems=Object.assign(Object.create(null),legacyCharacterItems);
for(const data of mesaItemCatalog){
 const {id,categoria}=data;
 const food=/^racao|^refeicao/.test(id)||['Alimentos e Bebidas','Comida'].includes(categoria)&&!/^agua|bolsa_agua/.test(id);
 const slot=isCommunicator(data.nome)||id==='relogio_pulso'||id==='despertador_portatil'?'wrist':id==='mochila_avancada'?'pack':categoria==='Armas'?'hand':id==='lanterna'?'hand':
   /capacete|chapeu/.test(id)?'head':id==='botas_couro'?'feet':id==='cinto_utilitario'?'waist':
   ['Armaduras','Roupas'].includes(categoria)?'body':null;
 const color={armadura_leve:'#70849a',armadura_militar:'#54664d',biomesh:'#496a70',
   biomesh_leve:'#626d8a',capa_viajante:'#465e45',roupa_viajante:'#936c49',coleto_balistico:'#454b52'}[id]
   ||(categoria==='Armaduras'?'#70849a':'#8b6853');
 characterItems[data.nome]={data,slot,color,capacity:id==='mochila_avancada'?16:undefined,armor:categoria==='Armaduras',
   use:id==='lanterna'?'light':food?'food':null};
}
function characterItemName(name){
 return siteLanguage==='zh-CN'&&characterItems[name]?.data?.nome_zh||translateSiteText(name);
}

const avatarDefaults={hornStyle:'swept',body:'balanced',helmet:'none',helmetColor:'#4f6075',hairStyle:'short',hair:'#62442a',eyes:'#292229',skin:'#e6b48d',clothing:'#688aab'};
let editedCharacterId=null;
let characterEditorMap=null;

function characterIdentity(ent){
 const saved=ent.species||'Humano';
 const key=saved.trim().toLowerCase();
 const legacyForm=ent.appearance?.form;
 const species=legacyForm==='dragon'?'Dracônico':legacyForm==='crocodile'?'Crocodiliano':
   key==='humana'?'Humano':key==='grey'?'Grey Alto':saved;
 const sex=ent.sex||(key==='humana'?'Feminino':'');
 return {species,sex};
}

function characterAppearance(ent){
 const {form:legacyForm,...appearance}=ent.appearance||{};
 const form=characterVisualForm(characterIdentity(ent).species);
 const skin={dragon:'#a47953',crocodile:'#637e52',robot:'#8296aa'}[form]||avatarDefaults.skin;
 return {...avatarDefaults,skin,clothing:ent.color||avatarDefaults.clothing,...appearance};
}

function characterVisualForm(species){
 return characterSpecies.find(([name])=>name===species)?.[2]||'human';
}

function characterAnatomy(ent,a){
 const {species,sex}=characterIdentity(ent);
 const form=characterVisualForm(species);
 const height=species==='Grey Alto'?1.23:species==='Grey Pequeno'?.78:
   form==='zutariano'?.86:form==='dragon'?1.13:1;
 const build=a.body==='slim'?-2:a.body==='broad'?2.5:0;
 const shoulders=11+build+(sex==='Feminino'?-1:sex==='Masculino'?1:0);
 const hips=8.6+build+(sex==='Feminino'?1.8:sex==='Masculino'?-0.5:0);
 const waist=7.7+build+(sex==='Feminino'?-.55:0);
 return {form,sex,height,shoulders,hips,waist,arms:form==='insect'?4:2};
}

function avatarShape(g,color,points){
 g.fillStyle=color;g.strokeStyle='#202935';g.lineWidth=1.1;
 g.beginPath();g.moveTo(...points[0]);
 for(const point of points.slice(1))g.lineTo(...point);
 g.closePath();g.fill();g.stroke();
}

function professionOutfit(role){
 const title=String(role||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
 if(/polic|militar|guarda|xerife|marechal|mercenar|assass/.test(title))return 'uniform';
 if(/medic|curand|quim|cient|bio|alquim|veterin/.test(title))return 'clinic';
 if(/sacerd|monge|mission|psiqu/.test(title))return 'robe';
 if(/engenh|mecan|ferrei|minera|eletric|operar|tecnic|cozinh|gari/.test(title))return 'work';
 if(/explor|cacad|arqueo|marinh|pirata|pesc|piloto|lenhad|colono/.test(title))return 'travel';
 if(/advog|diplom|bancar|comerci|administ|polit|profess|juiz|acad/.test(title))return 'formal';
 return 'casual';
}

function drawProfessionDetails(g,outfit,half,hips){
 const line=(color,width,points)=>{
   g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(...points[0]);
   for(const p of points.slice(1))g.lineTo(...p);
   g.stroke();
 };
 if(outfit==='uniform'){
   for(const side of [-1,1])line('#b5bec5',2,[[side*half,-6],[side*5,-8]]);
   g.fillStyle='#dfbc68';g.beginPath();g.arc(4,-2,1.4,0,Math.PI*2);g.fill();
 }else if(outfit==='clinic'||outfit==='formal'){
   const trim=outfit==='clinic'?'#d8deda':'#ccc2a2';
   for(const side of [-1,1])line(trim,1.4,[[side*5,-8],[side*2,-2],[0,2]]);
   line('rgba(10,19,26,.7)',1.1,[[0,2],[0,6]]);
   if(outfit==='clinic')line('#d8deda',1.6,[[3,0],[7,0],[7,3],[3,3]]);
 }else if(outfit==='work'||outfit==='travel'){
   line('#8a6746',2.6,[[-half+2,-7],[1,-.8],[hips-1,7]]);
   g.fillStyle='#9c7951';g.beginPath();g.roundRect(-hips,3,5,5,1);g.fill();
 }else if(outfit==='robe'){
   line('#c7ad72',2.3,[[-half+1,-5],[-4,-2],[4,-2],[half-1,-5]]);
   line('#c7ad72',1.8,[[0,-1],[0,7]]);
 }
}

function avatarShading(g,color,x,y,w,h){
 const gradient=g.createLinearGradient(x,y,x+w,y+h);
 gradient.addColorStop(0,'#ffffff32');
 gradient.addColorStop(.45,'#ffffff00');
 gradient.addColorStop(1,'#0f172a6a');
 g.save();
 g.clip();
 g.fillStyle=color;
 g.fillRect(x,y,w,h);
 g.fillStyle=gradient;
 g.fillRect(x,y,w,h);
 g.restore();
}

function shadeAvatarColor(color,target,amount){
 const value=parseInt(/^#[0-9a-f]{6}$/i.test(color)?color.slice(1):'a47953',16);
 return '#'+[16,8,0].map(shift=>{
  const channel=(value>>shift)&255;
  return Math.round(channel+(target-channel)*amount).toString(16).padStart(2,'0');
 }).join('');
}
const dragonHornProfiles={
 swept:[[4,-20],[7,-25],[15,-31],[12,-24],[11,-19],[8,-17]],
 upright:[[4,-20],[4,-25],[8,-33],[11,-35],[9,-28],[11,-21],[8,-17]],
 curved:[[5,-20],[11,-22],[16,-27],[16,-32],[19,-29],[19,-24],[14,-18],[8,-17]],
 short:[[5,-19],[7,-23],[12,-26],[11,-20],[9,-17]],
 none:[]
};
function drawDragonHorns(g,style){
 const points=Object.hasOwn(dragonHornProfiles,style)?dragonHornProfiles[style]:dragonHornProfiles.swept;
 if(!points.length)return;
 for(const side of [-1,1]){
  g.save();g.scale(side,1);
  const ivory=g.createLinearGradient(6,-18,14,-32);
  ivory.addColorStop(0,'#806951');ivory.addColorStop(.53,'#c7aa85');ivory.addColorStop(1,'#f7e6bb');
  avatarShape(g,ivory,points);
  g.restore();
 }
}

function drawScaledAvatarHead(g,a,form,cap,sex){
 const crocodile=form==='crocodile';
 const female=sex==='Feminino';
 if(crocodile){
   // Três quartos: crânio baixo, focinho comprido e mandíbula em um plano separado.
   avatarShape(g,a.skin,[[-10,-16],[-7,-22],[1,-22],[6,-18],[11,-15],[19,-15],[22,-12],[21,-8],
     [16,-5],[7,-4],[-1,-5],[-8,-9]]);
   avatarShape(g,'#a8ad83',[[-3,-10],[5,-9],[15,-9],[21,-11],[20,-7],[15,-5],[6,-4],[1,-6]]);
   g.strokeStyle='#293932';g.lineWidth=.85;g.beginPath();
   g.moveTo(-3,-11);g.bezierCurveTo(5,-8,14,-11,21,-11);g.stroke();
   g.fillStyle='#e8dfb5';
   for(const [x,y] of [[4,-9.6],[8,-9.9],[13,-10.3],[17,-10.7]]){
     g.beginPath();g.moveTo(x,y);g.lineTo(x+1.4,y-.25);g.lineTo(x+.6,y+1.6);g.fill();
   }
 }else{
   // Os chifres seguem para trás. O focinho tem dois planos de escamas, sem linha escura sob o queixo.
   const width=female?8:10;
   drawDragonHorns(g,a.hornStyle);
   for(const side of [-1,1]){
     avatarShape(g,a.skin,[[side*(width-1),-17],[side*(width+5),-20],[side*(width+2),-12],[side*(width-1),-10]]);
   }
   avatarShape(g,a.skin,[[-width,-17],[-5,-23],[3,-23],[width,-19],[width+1,-14],[7,-9],[4,-5],[-2,-5],[-7,-9]]);
   avatarShape(g,'#c8a77e',[[-5,-10],[1,-11],[8,-10],[8,-7],[4,-5],[-2,-5],[-5,-7]]);
   g.fillStyle='#e3c295';g.beginPath();g.ellipse(2,-10,5,1.7,-.16,0,Math.PI*2);g.fill();
   g.strokeStyle='#75563f';g.lineWidth=.6;g.beginPath();
   g.moveTo(-4,-8);g.quadraticCurveTo(2,-6.8,7,-8.5);g.stroke();
 }
 const eyes=crocodile?[[-5,-17],[5,-16.7]]:female?[[-4.2,-15.7],[4.7,-15.6]]:[[-5,-16],[5,-16]];
 for(const [x,y] of eyes){
   g.fillStyle='#32413b';g.beginPath();g.ellipse(x,y,2.5,1.4,-.16,0,Math.PI*2);g.fill();
   g.fillStyle='#e8bf75';g.beginPath();g.ellipse(x,y,1.85,1,-.16,0,Math.PI*2);g.fill();
   g.fillStyle=a.eyes;g.fillRect(x-.33,y-.85,.66,1.6);
 }
 g.fillStyle='#293b34';
 for(const [x,y] of crocodile?[[16,-13],[19,-13]]:[[1,-10.8],[4,-11]])g.fillRect(x,y,1.16,.73);
 g.fillStyle='#ffffff41';
 for(const [x,y] of [[-6,-19],[-2,-21],[2,-20],[7,-13],[11,-13]])g.fillRect(x,y,1.6,.7);
 if(cap)avatarShape(g,'#6b513b',[[-11,-20],[-7,-23],[-5,-25],[5,-25],[8,-22],[12,-20],[7,-19],[-9,-19]]);
}

function drawScaledAvatarBack(g,a,form){
 const crocodile=form==='crocodile';
 avatarShape(g,a.skin,crocodile?[[4,6],[14,9],[21,14],[26,13],[23,18],[16,19],[6,15]]
   :[[4,8],[12,12],[21,16],[25,12],[23,18],[15,20],[5,14]]);
 g.strokeStyle='#ffffff4a';g.lineWidth=.75;g.beginPath();
 g.moveTo(9,13);g.quadraticCurveTo(17,18,23,16);g.stroke();
 for(const [x,y] of [[13,10],[17,12],[21,14]]){
   avatarShape(g,'#47514b',[[x-2,y+1],[x,y-2],[x+2,y+2]]);
 }
 if(form==='dragon')for(const side of [-1,1]){
   g.save();g.scale(side,1);
   const rim=shadeAvatarColor(a.skin,12,.46);
   const membrane=g.createLinearGradient(8,6,24,-23);
   membrane.addColorStop(0,shadeAvatarColor(a.skin,12,.24));
   membrane.addColorStop(.54,shadeAvatarColor(a.skin,255,.43));
   membrane.addColorStop(1,shadeAvatarColor(a.skin,255,.24));
   g.beginPath();
   g.moveTo(6,5);g.quadraticCurveTo(9,-12,23,-23);
   g.quadraticCurveTo(26,-17,26,-11);g.quadraticCurveTo(23,-1,24,10);
   g.quadraticCurveTo(19,3,16,11);g.quadraticCurveTo(13,6,10,10);g.closePath();
   g.fillStyle=membrane;g.fill();g.strokeStyle=rim;g.lineWidth=2;g.stroke();
   g.beginPath();g.moveTo(7,5);g.quadraticCurveTo(14,-5,23,-22);
   g.moveTo(8,6);g.quadraticCurveTo(16,-3,24,9);
   g.moveTo(8,6);g.quadraticCurveTo(13,1,16,10);
   g.strokeStyle=rim;g.lineWidth=.9;g.stroke();
   g.beginPath();g.moveTo(12,-8);g.quadraticCurveTo(17,-17,22,-20);
   g.strokeStyle='#fff7eb77';g.lineWidth=.8;g.stroke();
   g.restore();
 }
}

function drawAvatarHead(g,a,form,cap,sex){
 if(a.helmet!=='none'){
   avatarShape(g,a.helmetColor,[[-10,-19],[-5,-24],[5,-24],[10,-19],[11,-9],[7,-3],[-7,-3],[-11,-9]]);
   g.fillStyle='#121b27';g.fillRect(-8,-16,16,5);
   g.fillStyle=a.helmet==='visor'?a.eyes:'#8b9eb0';g.fillRect(-6,-15,12,1.5);
   g.fillStyle='rgba(255,255,255,.3)';g.fillRect(-4,-22,8,1);
   if(a.helmet==='closed')g.fillRect(-1,-10,2,5);
   return;
 }
 if(form==='dragon'||form==='crocodile'){
   drawScaledAvatarHead(g,a,form,cap,sex);
   return;
 }
 if(form==='reptilian'||form==='thalassian'){
   const snout=form==='reptilian'?-2:-4;
   if(form==='thalassian'){
     avatarShape(g,a.skin,[[-5,-17],[-15,-19],[-9,-6]]);
     avatarShape(g,a.skin,[[5,-17],[15,-19],[9,-6]]);
   }
   avatarShape(g,a.skin,[[-9,-17],[-5,-21],[5,-21],[9,-17],[7,-10],[7,snout],[-7,snout],[-7,-10]]);
   g.fillStyle='rgba(24,30,32,.57)';
   g.fillRect(-5,snout-2,10,1);g.fillRect(-4,snout-6,1.5,1.5);g.fillRect(2.5,snout-6,1.5,1.5);
 }else if(form==='insect'){
   for(const side of [-1,1]){
     g.strokeStyle='#202935';g.lineWidth=2.6;g.beginPath();
     g.moveTo(side*3,-20);g.quadraticCurveTo(side*7,-30,side*14,-28);g.stroke();
     g.strokeStyle=a.skin;g.lineWidth=1.15;g.stroke();
   }
   avatarShape(g,a.skin,[[-9,-17],[-5,-22],[5,-22],[9,-17],[7,-10],[3,-7],[-3,-7],[-7,-10]]);
   for(const side of [-1,1]){
     g.fillStyle='#121825';g.beginPath();g.ellipse(side*5.7,-16,3.65,4.35,side*.38,0,Math.PI*2);g.fill();
     g.fillStyle=a.eyes;g.beginPath();g.ellipse(side*6.7,-17.5,1.5,2.1,side*.38,0,Math.PI*2);g.fill();
     g.fillStyle='#ffffffa0';g.fillRect(side*6.7-.35,-18.4,.7,1.2);
     avatarShape(g,a.skin,[[side*6,-12],[side*7,-8],[side*2,-4],[side*3,-9]]);
   }
   if(cap)avatarShape(g,'#67513e',[[-8,-20],[-4,-23],[5,-23],[9,-20]]);
   return;
 }else if(form==='robot'){
   avatarShape(g,'#4c5d70',[[-11,-17],[-9,-20],[9,-20],[11,-17],[11,-10],[8,-5],[-8,-5],[-11,-10]]);
   avatarShape(g,a.skin,[[-8,-19],[-5,-23],[5,-23],[8,-19],[8,-10],[5,-6],[-5,-6],[-8,-10]]);
   avatarShape(g,'#253747',[[-7,-17],[-4,-19],[4,-19],[7,-17],[5,-12],[-5,-12]]);
   g.fillStyle='#80e3da';g.fillRect(-5,-16,10,1.7);
   g.fillStyle='#516273';for(const x of [-4,-1,2])g.fillRect(x,-9,1.1,2);
   g.fillStyle='#bfcbd7';g.fillRect(-4,-21,8,.8);
   return;
 }else{
   if(form==='nymari'||form==='aeral'){
     avatarShape(g,a.skin,[[-8,-15],[-14,-20],[-10,-10],[-7,-9]]);
     avatarShape(g,a.skin,[[8,-15],[14,-20],[10,-10],[7,-9]]);
   }
   const large=form==='grey'||form==='arisian';
   const faceWidth=large?11:sex==='Feminino'?7.6:8.35;
   const jaw=sex==='Feminino'?faceWidth*.67:faceWidth*.80;
   g.strokeStyle='#28323b';g.lineWidth=.85;
   g.beginPath();
   g.moveTo(-faceWidth,-14);
   g.bezierCurveTo(-faceWidth,-26,faceWidth,-26,faceWidth,-14);
   g.quadraticCurveTo(faceWidth,-7.2,jaw,-5.8);
   g.quadraticCurveTo(0,-2.3,-jaw,-5.8);
   g.quadraticCurveTo(-faceWidth,-7.2,-faceWidth,-14);
   g.closePath();
   avatarShading(g,a.skin,-faceWidth-1,-25,2*faceWidth+2,25);
   g.stroke();
   if(!large&&(a.hairStyle!=='shaved'||cap)){
     g.fillStyle=cap?'#ad9261':a.hair;
     g.beginPath();g.moveTo(-faceWidth,-13);
     g.bezierCurveTo(-faceWidth-1,-25,faceWidth-1,-26,faceWidth+.5,-15);
     g.quadraticCurveTo(faceWidth*.32,-17.5,-.8,-19.5);
     g.quadraticCurveTo(-faceWidth*.45,-15.2,-faceWidth,-13);g.fill();
     g.strokeStyle='rgba(245,219,182,.24)';g.lineWidth=.65;
     for(let i=0;i<3;i++){
       g.beginPath();g.moveTo(-faceWidth+2+i*2,-17.5-i);
       g.quadraticCurveTo(-2+i,-23,3+i,-21);g.stroke();
     }
   }
   g.fillStyle='rgba(122,72,60,.23)';
   for(const side of [-1,1]){
     g.beginPath();g.ellipse(side*5,-9.3,1.85,1.1,0,0,Math.PI*2);g.fill();
   }
   g.strokeStyle='rgba(80,47,42,.69)';g.lineWidth=.63;
   g.beginPath();g.moveTo(.2,-13);g.quadraticCurveTo(.3,-11,1.2,-10.2);g.quadraticCurveTo(.2,-9.4,-1,-9.9);g.stroke();
   g.strokeStyle='rgba(93,48,47,.76)';
   g.beginPath();g.moveTo(-2.4,-7.5);g.quadraticCurveTo(0,-6.7,2.4,-7.5);g.stroke();
   g.fillStyle='rgba(255,227,197,.40)';
   g.fillRect(-.7,-12.2,.7,1.7);
   if(form==='grey'){
     g.fillStyle=a.eyes;
     for(const x of [-5,5]){g.beginPath();g.ellipse(x,-14,3,2,.3,0,Math.PI*2);g.fill();}
     return;
   }
 }
 for(const side of [-1,1]){
   g.fillStyle='#eee4d1';
   g.beginPath();g.ellipse(side*3.5,-13,1.8,1.0,0,0,Math.PI*2);g.fill();
   g.fillStyle=a.eyes;g.beginPath();g.arc(side*3.5,-13,.83,0,Math.PI*2);g.fill();
   g.fillStyle='#fff3d8';g.fillRect(side*3.7-.45,-13.46,.38,.38);
   g.strokeStyle='rgba(28,20,23,.68)';g.lineWidth=.6;
   g.beginPath();g.moveTo(side*1.9,-15.1);g.quadraticCurveTo(side*3.7,-15.8,side*5.5,-15.05);g.stroke();
 }
}

function drawInsectBody(g,a,ent,half,hips,cloth,stride){
 const equipped=effectiveWornEquipment(ent);
 const suit=fullBodyArmorName(ent);
 const plating=suit?cloth:a.skin;
 const limb=(points,width)=>{
   g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(...points[0]);
   for(const point of points.slice(1))g.lineTo(...point);
   g.strokeStyle='#202935';g.lineWidth=width+1.8;g.stroke();
   g.strokeStyle=plating;g.lineWidth=width;g.stroke();
 };
 // Abdômen em placas, visível atrás do tronco.
 avatarShape(g,a.skin,[[2,2],[11,5],[17,13],[18,19],[13,19],[6,14],[1,7]]);
 g.strokeStyle='#202935';g.lineWidth=.9;
 for(const [x,y] of [[8,11],[11,14],[14,17]]){
   g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+3,y-1,x+4,y-3);g.stroke();
 }
 for(const side of [-1,1]){
   const lift=side*stride;
   limb([[side*hips*.44,7],[side*(hips*.65+1),13],[side*hips*.6,17+lift]],3.8);
   if(equipped.feet)avatarShape(g,suit?cloth:'#664937',[[side*(hips*.6-2),15+lift],[side*(hips*.6+2),15+lift],[side*(hips*.6+3),19+lift],[side*(hips*.6-1),19+lift]]);
   else for(const toe of [-1,1])limb([[side*hips*.6,17+lift],[side*hips*.6+toe*2.8,19+lift]],1.3);
   for(const [root,elbow,tip] of [[-6,-4,-9],[0,6,11]]){
     const x=side*(half+4),y=tip+lift;
     limb([[side*(half-2),root],[side*(half+3),elbow],[x,y]],3.5);
     avatarShape(g,plating,[[side*(half+1),elbow-2],[side*(half+5),elbow-1],[x,y],[side*(half+2),elbow+2]]);
     if(suit){avatarShape(g,cloth,[[x-2,y-2],[x+2,y-2],[x+2.6,y+2],[x-2,y+2]]);continue;}
     limb([[x,y],[x+side*2.5,y-1],[x+side*2,y-3]],1.2);
     limb([[x,y],[x+side*2.5,y+1]],1.2);
   }
 }
 avatarShape(g,cloth,[[-half+1,-7],[-5,-11],[5,-11],[half-1,-7],[hips-2,1],[hips-1,8],[0,12],[-hips+1,8],[-hips+2,1]]);
 for(const [y,w] of [[-5,half-2],[-1,hips-1],[3,hips-2],[7,hips-2]]){
   g.strokeStyle='#202935b0';g.lineWidth=1.05;g.beginPath();
   g.moveTo(-w,y);g.quadraticCurveTo(0,y+4,w,y);g.stroke();
 }
 if(equipped.body)for(const side of [-1,1]){
   avatarShape(g,cloth,[[side*5,-10],[side*(half+1),-10],[side*(half+2),-6],[side*6,-5]]);
 }
 if(equipped.waist){g.fillStyle='#ced5df';g.fillRect(-2,6,4,3);}
}

const nesCreatureSheet=new Image();
nesCreatureSheet.src='assets/creatures/nes-bestiary.png';

function hasNesDeathFrame(ent){
 const row=ent.creature?.nesRow;
 return Number.isInteger(row)&&row>=0&&row<30&&(row<22||row>25)&&Boolean(nesCreatureSheet.naturalWidth);
}

function drawNesCreature(g,ent,stride,facingX){
 const row=ent.creature.nesRow;
 if(!Number.isInteger(row)||row<0||row>=30||!nesCreatureSheet.naturalWidth)return false;
 const moving=stride!==0&&!terrainMotionPreference.matches;
 const frame=ent.hp<=0?(hasNesDeathFrame(ent)?3:0):moving?[0,1,2,1][Math.floor(performance.now()/120)%4]:0;
 const size=40*creatureRenderScale(ent);
 g.save();
 g.imageSmoothingEnabled=false;
 if(facingX<0)g.scale(-1,1);
 g.drawImage(nesCreatureSheet,frame*32,(row+(ent.creature.nesVariant===1?30:0))*32,32,32,-size/2,14-size,size,size);
 g.restore();
 return true;
}

function drawCharacterAppearance(g,ent,stride=0,rear=false,facingX=0){
 if(ent.sanctuaryArt==='hauler'){drawSanctuaryHauler(g,rear,stride);return;}
 if(ent.sanctuaryArt==='lizard'){drawBasaltLizard(g,ent,stride,facingX<0||!facingX&&rear);return;}
 if(ent.facilityPatrol&&!rear){drawFacilityRobot(g,ent,stride);return;}
 if(ent.creature){
   if(drawNesCreature(g,ent,stride,facingX))return;
   const now=performance.now(),pose=tokenBattlePose(ent,now);
   const design={...ent.creature,flying:creatureIsFlying(ent),sex:ent.sex,scale:creatureRenderScale(ent),
     individualSeed:ent.creature.individualSeed??(ent.spawnedFrom?creatureIndividualSeed(ent.id):undefined)};
   drawMesaCreature(g,design,stride,creatureArtKey(ent),ent.hp>0&&!terrainMotionPreference.matches?now:null,
     rear,pose?.tentacle?pose:pose?.kind==='melee',facingX);
   return;
 }
 const a=characterAppearance(ent);
 const {form,sex,height,shoulders:half,hips,waist,arms}=characterAnatomy(ent,a);
 const equipped=effectiveWornEquipment(ent);
 const suit=fullBodyArmorName(ent);
 const species=characterIdentity(ent).species;
 const cyborg=species==='Ciborgue';
 const imperial=species==='Robô imperial',piloted=species==='Robô pilotado';
 const cloth=equipped.body?wearableItemColor(ent,equipped.body,characterItems[equipped.body]?.color||a.clothing):a.clothing;
 const traveler=characterItems[equipped.body]?.data?.id==='roupa_viajante';
 const outfit=equipped.body?(characterItems[equipped.body]?.armor?'uniform':'travel'):professionOutfit(ent.role);
 g.save();
 g.translate(0,18*(1-height));g.scale(1,height);
 if(equipped.pack&&!rear){
   const large=characterItems[equipped.pack]?.capacity>=16;
   avatarShape(g,large?'#735137':'#8a6948',[[-half-4,-8],[-half, -12],[half,-12],[half+4,-8],
     [half+4,5],[half,10],[-half,10],[-half-4,5]]);
 }
 if(species==='Blyntzyn'){
   g.translate(0,5);g.scale(.85,.76);
   for(const side of [-1,1])avatarShape(g,'#699c9a80',[[side*5,5],[side*20,-13],[side*21,-5],[side*13,7]]);
 }
 if(piloted)for(const side of [-1,1])avatarShape(g,'#64788a',[[side*7,-10],[side*18,-9],[side*17,5],[side*11,7]]);
 if(imperial)for(const side of [-1,1])avatarShape(g,'#a88a51',[[side*5,-11],[side*16,-13],[side*17,-5],[side*8,-3]]);
 if(form==='insect'&&species!=='Humanoide parasitado')drawInsectBody(g,a,ent,half,hips,cloth,stride);
 else{
 if(!rear)drawAvatarAppendages(g,a,form);
 const scaled=form==='dragon'||form==='crocodile';
 const mechanical=form==='robot';
 const leg=suit?cloth:mechanical?'#566b7e':scaled?a.skin:'#353e4e';
 const boots=suit?cloth:equipped.feet?wearableItemColor(ent,equipped.feet,'#664937'):mechanical?'#394756':scaled?a.skin:'#242a36';
 g.lineCap='round';
 for(const side of [-1,1]){
   const lift=side*stride;
   g.strokeStyle=leg;g.lineWidth=5.7;g.beginPath();
   if(ent.seatPose){
     const knee=side*hips*.85;
     g.moveTo(side*hips*.48,8);g.quadraticCurveTo(knee,10,knee,16);g.stroke();
     g.strokeStyle=boots;g.lineWidth=5.1;g.beginPath();g.moveTo(knee,16);g.lineTo(knee+side*2,19);g.stroke();
     continue;
   }
   g.moveTo(side*hips*.48,8);g.quadraticCurveTo(side*hips*.53,12,side*hips*.60,16+lift);g.stroke();
   g.strokeStyle=boots;g.lineWidth=5.1;g.beginPath();
   g.moveTo(side*hips*.60,15+lift);g.lineTo(side*hips*.65,18+lift);g.stroke();
   if(scaled&&!equipped.feet){
     const toe=side*hips*.65;
     for(const offset of [-1.8,0,1.8])avatarShape(g,'#d3c09d',[[toe+offset-.6,17+lift],[toe+offset+.6,17+lift],[toe+offset,20+lift]]);
   }
   if(mechanical){
     g.fillStyle='#a2b7c7';g.fillRect(side*hips*.53-1.8,11+lift,3.6,1.6);
   }
 }
 if(a.hairStyle==='long'&&a.helmet==='none'&&['human','nymari','aeral','zutariano'].includes(form)){
   g.fillStyle=a.hair;g.beginPath();g.ellipse(0,-12,10,13,0,0,Math.PI*2);g.fill();
 }
 for(let pair=0;pair<(species==='Humanoide parasitado'?1:arms/2);pair++){
   for(const side of [-1,1]){
     const bend=pair?7:4,root=pair?0:-6;
     const handX=side*(half+bend),handY=(pair?13:7)+side*stride;
     g.strokeStyle=pair&&!suit?a.skin:cloth;g.lineWidth=pair?3.8:5.1;
     g.beginPath();g.moveTo(side*(half-1),root);
     g.quadraticCurveTo(side*(half+bend+1),root+5,handX,handY);g.stroke();
     if(suit||mechanical)avatarShape(g,suit?cloth:'#99adbd',[[handX-2.2,handY-2],[handX+2.2,handY-2],[handX+2.5,handY+2],[handX-1.8,handY+3]]);
     else{
       g.fillStyle=a.skin;g.beginPath();g.ellipse(handX,handY,2.15,2.8,-side*.22,0,Math.PI*2);g.fill();
       if(scaled)for(const offset of [-1,1])avatarShape(g,'#d3c09d',[[handX+offset-.5,handY+1.7],[handX+offset+.5,handY+1.7],[handX+offset,handY+3.7]]);
     }
   }
 }
 g.fillStyle=cloth;g.strokeStyle='#202935';g.lineWidth=1.3;
 g.beginPath();g.moveTo(-half,-6);
 g.quadraticCurveTo(-half,-11,-4,-10);
 g.quadraticCurveTo(0,-7,4,-10);
 g.quadraticCurveTo(half,-11,half,-6);
 g.bezierCurveTo(half,-2,waist,1,hips,8);
 g.quadraticCurveTo(hips*.7,13,0,12);
 g.quadraticCurveTo(-hips*.7,13,-hips,8);
 g.bezierCurveTo(-waist,1,-half,-2,-half,-6);g.closePath();
 avatarShading(g,cloth,-half-1,-11,half*2+2,25);
 g.stroke();
 g.strokeStyle='rgba(29,26,35,.42)';g.lineWidth=.7;
 for(const side of [-1,1]){
   g.beginPath();g.moveTo(side*(half-1.8),-3.5);
   g.quadraticCurveTo(side*(waist-1),.6,side*(hips-1.5),5);g.stroke();
 }
 g.strokeStyle='rgba(236,220,201,.27)';g.lineWidth=.75;
 g.beginPath();g.moveTo(-hips+2,10.2);g.quadraticCurveTo(0,12,hips-2,10.2);g.stroke();
 if(traveler){
   avatarShape(g,'#d8b48b',[[-5,-9],[0,-6],[5,-9],[3,-3],[-2,-3]]);
   g.strokeStyle='#d9ac7c';g.lineWidth=.8;g.beginPath();
   g.moveTo(-2,-3);g.lineTo(-2,7);g.moveTo(2,-3);g.lineTo(2,7);g.stroke();
   for(const side of [-1,1]){
    avatarShape(g,'#a77850',[[side*4,1],[side*8,1],[side*8,5],[side*4,5]]);
   }
 }else drawProfessionDetails(g,outfit,half,hips);
 if(ent.sanctuaryArt==='keeper'){
   g.fillStyle='#c9a85d';g.fillRect(4,-4.5,4,2.7);
   g.fillStyle='#525835';g.fillRect(5,-3.6,2,.8);
 }
 if(equipped.body){
   g.strokeStyle='#e0d1b65e';g.lineWidth=.65;
   for(const side of [-1,1]){
     g.beginPath();g.moveTo(side*(half-3),-6);g.quadraticCurveTo(side*(waist-2),1,side*(hips-2),6);g.stroke();
     g.fillStyle='#28303a';g.fillRect(side*(half-3)-.7,-5,1.4,1.4);
   }
 }
 if(mechanical){
   const metal=g.createLinearGradient(-10,-8,8,8);
   metal.addColorStop(0,'#b5c9d7');metal.addColorStop(.42,'#586e83');metal.addColorStop(1,'#2e4254');
   for(const side of [-1,1]){
     avatarShape(g,metal,[[side*5,-8],[side*(half+4),-8],[side*(half+5),-4],[side*(half+2),-1],[side*6,-3]]);
   }
   avatarShape(g,metal,[[-8,-7],[8,-7],[7,1],[3,5],[-3,5],[-7,1]]);
   avatarShape(g,'#293c4b',[[-3,-5],[3,-5],[4,-1],[0,2],[-4,-1]]);
   g.fillStyle='#87ddd7';g.fillRect(-2,-3,4,1.5);
   g.fillStyle='#151f2c';
   for(const side of [-1,1])for(let slat=0;slat<3;slat++)g.fillRect(side*5-1,2+slat*1.3,2,.6);
 }
 g.strokeStyle='rgba(232,217,204,.35)';g.lineWidth=1;
 g.beginPath();g.moveTo(-4,-7);g.quadraticCurveTo(0,-3,4,-7);g.stroke();
 g.strokeStyle='rgba(18,23,32,.60)';g.lineWidth=2.3;
 g.beginPath();g.moveTo(-hips+1,7);g.quadraticCurveTo(0,9,hips-1,7);g.stroke();
 g.fillStyle=equipped.waist?'#ced5df':'#bd9e6e';g.fillRect(-1.8,6.6,equipped.waist?5:3.6,3);
 }
 if(cyborg){
   avatarShape(g,'#62798a',[[-half-2,-6],[-half+3,-8],[-half+1,-1],[-half-4,0]]);
   g.fillStyle='#7ee1d9';g.fillRect(-half-.7,-5,2.4,.9);
 }
 if(equipped.pack){
   g.strokeStyle='#bb9267';g.lineWidth=1.6;
   for(const side of [-1,1]){
     g.beginPath();g.moveTo(side*(half-3),-9);g.lineTo(side*(half-3),4);g.stroke();
   }
 }
 if(rear){
   drawCharacterRearDetails(g,ent,a,equipped,cloth,half,hips,stride);
   g.restore();
   return;
 }
 const helmet=characterItems[equipped.head];
 const hat=helmet&&!helmet.armor&&/chapeu|gorro/.test(normalizeEquipmentName(equipped.head));
 const cowboyHat=helmet?.data?.id==='chapeu_cauboi';
 const headAppearance=helmet?.armor?{...a,helmet:'visor',helmetColor:wearableItemColor(ent,equipped.head,helmet.color)}:
   hat||suit&&ent.armorHelmetOff===suit?{...a,helmet:'none'}:a;
 drawAvatarHead(g,headAppearance,form,hat?null:equipped.head,sex);
 if(headAppearance.helmet==='none'){
   if(piloted){avatarShape(g,'#38606d',[[-7,-17],[-5,-22],[5,-22],[8,-16],[6,-10],[-6,-10]]);
     g.fillStyle='#8ed5df';g.fillRect(-4,-19,7,1.5);}
   if(cyborg){g.fillStyle='#46606e';g.fillRect(5,-20,3,7);g.fillStyle='#81dccd';g.fillRect(5.5,-16,2,.85);}
   if(imperial){avatarShape(g,'#a88a51',[[-9,-18],[-6,-25],[0,-23],[6,-25],[9,-18],[5,-14],[-5,-14]]);
     g.fillStyle='#dc6f58';g.fillRect(-5,-15.3,10,1.3);}
   if(species==='Humanoide parasitado')avatarShape(g,'#6d5463',[[0,-24],[9,-25],[12,-17],[8,-11],[4,-17]]);
 }
 if(hat)drawWornHat(g,cowboyHat,wearableItemColor(ent,equipped.head,cowboyHat?'#805d45':'#57718d'));
 if(equipped.hand)drawCharacterHeldItem(g,equipped.hand,half+4,(form==='insect'?11:8)+stride);
 if(equipped.leftHand){
   g.save();g.scale(-1,1);drawCharacterHeldItem(g,equipped.leftHand,half+4,8-stride);g.restore();
 }
 g.restore();
}

function drawAvatarAppendages(g,a,form){
 if(form==='dragon'||form==='crocodile')drawScaledAvatarBack(g,a,form);
 else if(form==='reptilian'){
   g.strokeStyle=a.skin;g.lineWidth=4;g.lineCap='round';g.beginPath();
   g.moveTo(7,10);g.quadraticCurveTo(19,23,23,14);g.stroke();
 }
}

function drawCharacterRearDetails(g,ent,a,equipped,cloth,half,hips,stride){
 const {form}=characterAnatomy(ent,a);
 const body=characterItems[equipped.body];
 const cloak=body?.data?.id==='capa_viajante';
 avatarShape(g,cloth,cloak?
   [[-half,-8],[half,-8],[hips+5,12],[0,15],[-hips-5,12]]:
   [[-half,-8],[half,-8],[hips,8],[-hips,8]]);
 g.strokeStyle=shadeAvatarColor(cloth,0,.3);g.lineWidth=1;
 g.beginPath();g.moveTo(0,-7);g.lineTo(0,cloak?12:7);g.stroke();
 drawAvatarAppendages(g,a,form);
 if(equipped.pack){
   const width=characterItems[equipped.pack]?.capacity>=16?11:8;
   avatarShape(g,'#775337',[[-width,-7],[-width+3,-10],[width-3,-10],[width,-7],[width,8],[width-3,11],[-width+3,11],[-width,8]]);
   avatarShape(g,'#ab8059',[[-width,-7],[width,-7],[width-1,-1],[0,2],[-width+1,-1]]);
   g.fillStyle='#d3ac77';g.fillRect(-1,-1,2,5);
   g.fillStyle='#583c2c';g.fillRect(-width+2,6,width*2-4,2);
 }
 const head=equipped.head;
 const item=characterItems[head];
 const hat=item&&!item.armor&&/chapeu|gorro/.test(normalizeEquipmentName(head));
 const helmet=item?.armor||!hat&&a.helmet!=='none'&&!(fullBodyArmorName(ent)&&ent.armorHelmetOff===fullBodyArmorName(ent));
 const headColor=helmet?wearableItemColor(ent,head,item?.color||a.helmetColor):
   ['dragon','crocodile','reptilian','insect','robot'].includes(form)||a.hairStyle==='shaved'?a.skin:a.hair;
 if(form==='dragon'&&!helmet)drawDragonHorns(g,a.hornStyle);
 avatarShape(g,headColor,[[-9,-19],[-5,-24],[5,-24],[9,-19],[8,-11],[4,-8],[-4,-8],[-8,-11]]);
 if(helmet){
   g.fillStyle=shadeAvatarColor(headColor,0,.35);g.fillRect(-6,-13,12,2);
 }else if(a.hairStyle==='long'&&!hat&&!['dragon','crocodile','reptilian','insect','robot'].includes(form)){
   avatarShape(g,a.hair,[[-8,-17],[8,-17],[8,-7],[5,-3],[-6,-4],[-9,-8]]);
 }
 if(hat){
   const cowboy=item.data?.id==='chapeu_cauboi';
   drawWornHat(g,cowboy,wearableItemColor(ent,head,cowboy?'#805d45':'#57718d'));
 }
 for(const [side,name] of [[1,equipped.leftHand],[-1,equipped.hand]]){
   if(!name)continue;
   const gripX=half+(form==='dragon'?6:4),gripY=8+side*stride;
   g.save();g.scale(side,1);
   drawCharacterHeldItem(g,name,gripX,gripY);
   if(form==='dragon'){
     avatarShape(g,a.skin,[[gripX-3,gripY-1],[gripX,gripY-1],[gripX+1,gripY+1],[gripX-1,gripY+3],[gripX-3,gripY+2]]);
   }
   g.restore();
 }
}

function characterHandStyle(name){
 const data=characterItems[name]?.data;
 const key=(data?.id||name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/escudo/.test(key))return 'shield';
 if(/arco/.test(key))return 'bow';
 if(/lanca|cajado/.test(key)&&data?.plataforma!=='distancia')return 'staff';
 if(/pistola|rifle|carabina|revolver|blaster|escopeta|fuzil|gauss|canhao/.test(key)||data?.municoesCompativeis)return 'gun';
 return 'blade';
}
function isEnergyBlade(name){
 return characterItems[name]?.data?.familiaArma==='lamina_energia';
}
function drawCharacterHeldItem(g,name,x,y){
 g.save();
 g.translate(x,y);
 g.rotate(.13);
 const style=characterHandStyle(name);
 if(name===sanctuaryPulse){
   drawSanctuaryPulse(g);
 }else if(characterItems[name]?.use==='light'){
   g.fillStyle='#996c32';g.fillRect(-3,-8,6,10);
   g.fillStyle='#f0cf84';g.fillRect(-2,-6,4,5);
 }else if(isEnergyBlade(name)){
   g.lineCap='round';
   for(const [width,color] of [[10,'#4ee9ff33'],[6,'#41cfff9c'],[2.3,'#e5ffff']]){
    g.lineWidth=width;g.strokeStyle=color;g.beginPath();g.moveTo(0,-5);g.lineTo(0,-24);g.stroke();
   }
   avatarShape(g,'#566b7e',[[-2.4,-6],[2.4,-6],[2,3],[-2,3]]);
 }else if(style==='shield'){
   avatarShape(g,'#748b9c',[[-7,-8],[7,-8],[6,1],[0,7],[-6,1]]);
 }else if(style==='gun'){
   const long=/rifle|carabina|fuzil|escopeta|canhao/i.test(name);
   const energy=/laser|phaser|blaster|gauss|energia/i.test(name);
   const tip=long?-25:-13;
   avatarShape(g,'#45586a',[[-3,3],[-3,-5],[-1.8,-5],[-1.8,tip],[2.5,tip],[3.8,-5],[3,1],[.4,1],[.4,3]]);
   g.fillStyle=energy?'#82dddb':'#a1a9ac';g.fillRect(.4,tip+2,.8,long?14:5);
   if(long)avatarShape(g,'#263340',[[-2,2],[2,1],[3,7],[-2,7]]);
 }else if(style==='bow'){
   g.strokeStyle='#bfa278';g.lineWidth=2;
   g.beginPath();g.moveTo(-2,-15);g.quadraticCurveTo(12,-3,-2,9);g.closePath();g.stroke();
 }else if(style==='staff'){
   g.strokeStyle='#aa784f';g.lineWidth=2.5;
   g.beginPath();g.moveTo(0,10);g.lineTo(0,-20);g.stroke();
   g.fillStyle='#b6d6bc';g.fillRect(-2,-21,4,4);
 }else{
   avatarShape(g,'#c3d2dc',[[-2,-4],[-2,-15],[0,-19],[2,-15],[2,-4]]);
   g.fillStyle='#b29456';g.fillRect(-4,-4,8,2);
 }
 g.restore();
}

function drawCharacterPortrait(id,ent){
 const picture=document.getElementById(id),g=picture.getContext('2d');
 g.clearRect(0,0,picture.width,picture.height);
 const light=g.createRadialGradient(picture.width*.47,picture.height*.38,4,
   picture.width*.52,picture.height*.55,picture.width*.62);
 light.addColorStop(0,'#3b5167');light.addColorStop(1,'#121b28');
 g.fillStyle=light;g.fillRect(0,0,picture.width,picture.height);
 const {form}=characterAnatomy(ent,characterAppearance(ent));
 const creatureWidth=ent.creature&&(ent.sanctuaryArt==='lizard'?90*creatureRenderScale(ent):creatureMapWidth(ent));
 const zoom=ent.creature?Math.min(2.2,picture.width/(creatureWidth+10),picture.height/(creatureWidth+10)):form==='dragon'?Math.min(2.2,picture.width/60,picture.height/65):2.2;
 g.save();g.translate(picture.width/2,picture.height/2+(form==='dragon'?10:4));g.scale(zoom,zoom);
 drawCharacterAppearance(g,ent);g.restore();
}

function characterInputAppearance(form){
 const output={};
 for(const key of Object.keys(avatarDefaults))output[key]=form.elements[key].value;
 return output;
}

function setCharacterChoices(select,entries,current,placeholder=null){
 select.replaceChildren();
 if(placeholder!==null)select.add(new Option(translateSiteText(placeholder),''));
 for(const [name,zh] of entries)select.add(new Option(siteLanguage==='zh-CN'&&zh?zh:translateSiteText(name),name));
 if(current&&!Array.from(select.options).some(option=>option.value===current)){
   select.add(new Option(current,current));
 }
 select.value=current;
}

function openCharacterEditor(ent=null){
 if(!['gm','player'].includes(state.mode)||guestPage&&(!ent||ent!==activeActor()||!guestAppearanceKey))return;
 const dialog=document.getElementById('characterEditor'),form=dialog.querySelector('form');
 editedCharacterId=ent?.id||null;
 characterEditorMap={scene:state.activeSceneId,floor:state.currentFloor,mode:state.mode};
 form.reset();
 for(const field of ['name','sex','species','profession','type'])form.elements[field].disabled=guestPage;
 const identity=characterIdentity(ent||{});
 setCharacterChoices(form.elements.sex,[['Feminino'],['Masculino'],['Outro']],identity.sex,'Selecione');
 setCharacterChoices(form.elements.species,characterSpecies,identity.species);
 setCharacterChoices(form.elements.profession,characterProfessions,ent?.role||'','Sem profissão');
 const data={name:ent?.name||'',
   type:ent?.type||'pc',...characterAppearance(ent||{})};
 for(const [key,value] of Object.entries(data))if(form.elements[key])form.elements[key].value=value;
 document.getElementById('characterEditorTitle').textContent=translateSiteText(ent?'Editar personagem':'Novo personagem');
 document.getElementById('characterTypeRow').hidden=Boolean(ent)||state.mode!=='gm';
 const preview=()=>{
   document.getElementById('characterHornStyle').hidden=characterVisualForm(form.elements.species.value)!=='dragon';
   drawCharacterPortrait('characterEditorPortrait',{
   appearance:characterInputAppearance(form),species:form.elements.species.value,sex:form.elements.sex.value,role:form.elements.profession.value,equipment:ent?.equipment
   });
 };
 const palette={dragon:'#9c604b',crocodile:'#6c8b57',robot:'#8593a6',grey:'#929ba3',
   thalassian:'#5b8b94',insect:'#937754',arisian:'#ae8293'};
 let previousForm=characterVisualForm(form.elements.species.value);
 form.oninput=event=>{
   if(event.target.name==='species'){
     const next=characterVisualForm(form.elements.species.value);
     if(form.elements.skin.value===(palette[previousForm]||avatarDefaults.skin)){
       form.elements.skin.value=palette[next]||avatarDefaults.skin;
     }
     previousForm=next;
   }
   preview();
 };
 preview();
 document.getElementById('characterEditorStatus').textContent='';
 dialog.showModal();form.elements.name.focus();
}

function characterSpawnPoint(floor){
 const actor=activeActor(),bounds=floor.terrainBounds||floor.bounds;
 const x=actor?.x??(bounds?bounds.x+bounds.w/2:320);
 const y=actor?.y??(bounds?bounds.y+bounds.h/2:240);
 const points=[[x,y]];
 for(const radius of [40,68,96])for(let i=0;i<12;i++){
   const a=i*Math.PI/6;points.push([x+Math.cos(a)*radius,y+Math.sin(a)*radius]);
 }
 return points.find(([px,py])=>canMoveTo(state.currentFloor,px,py)&&!waterDepthAt(floor,px,py)&&
   !state.entities.some(e=>e.sceneId===state.activeSceneId&&e.floor===state.currentFloor&&Math.hypot(e.x-px,e.y-py)<28));
}

async function saveCharacterEditor(event){
 event.preventDefault();
 const dialog=document.getElementById('characterEditor'),form=event.currentTarget,data=new FormData(form);
 const name=String(data.get('name')||'').trim();
 const old=editedCharacterId?state.entities.find(e=>e.id===editedCharacterId):null;
 const status=document.getElementById('characterEditorStatus');
 if(guestPage){
   if(!old||old!==activeActor()||!guestAppearanceKey)return;
   const appearance=characterInputAppearance(form);
   const button=form.querySelector('[type=submit]');
   if(button.disabled)return;
   button.disabled=true;
   try{
    if(!await saveCloudAppearance(old,appearance))throw Error('unpublished');
    old.appearance=appearance;
    dialog.close();updateUI();
   }catch(error){
    status.textContent=error.code==='permission-denied'?
     sessionLabel('O Mestre precisa atualizar as regras para compartilhar a aparência.','主持人需要更新规则，才能共享角色外观。'):
     sessionLabel('Não foi possível salvar a aparência na nuvem.','无法将角色外观保存到云端。');
   }finally{button.disabled=false;}
   return;
 }
 if(!name){status.textContent=translateSiteText('Informe o nome do personagem.');return;}
 const contextChanged=!characterEditorMap||characterEditorMap.mode!==state.mode||
   (!old&&(characterEditorMap.scene!==state.activeSceneId||characterEditorMap.floor!==state.currentFloor));
 if(contextChanged||(editedCharacterId&&!old)||(old&&state.mode==='player'&&old.id!==activeActor()?.id)){
   status.textContent=translateSiteText('O personagem selecionado mudou. Reabra a edição.');
   return;
 }
 const floor=getScene().floors[state.currentFloor];
 const point=old?null:characterSpawnPoint(floor);
 if(!old&&!point){
   document.getElementById('characterEditorStatus').textContent=translateSiteText('Não há espaço livre próximo para colocar o personagem.');
   return;
 }
 const appearance=characterInputAppearance(form);
 beginEdit();
 const ent=old||instantiateTemplate({name,type:state.mode==='gm'&&data.get('type')==='npc'?'npc':'pc',
   role:'',color:appearance.clothing,icon:'◆',hp:12},...point);
 Object.assign(ent,{name,sex:String(data.get('sex')).trim(),species:String(data.get('species')).trim()||'Humano',
   role:String(data.get('profession')).trim(),appearance});
 normalizeD100Character(ent);
 if(!old)state.entities.push(ent);
 state.selectedEntityId=ent.id;
 finishEdit();
 if(!saveBank()){
   editedCharacterId=ent.id;
   status.textContent=translateSiteText('O navegador não conseguiu salvar a ficha. Exporte um JSON para guardar as alterações.');
   return;
 }
 if(old?.type==='pc'&&cloudCampaign.id){
   try{await saveCloudAppearance(old,appearance);}
   catch{worldNotice(sessionLabel('A aparência foi salva aqui, mas a sincronização falhou.','外观已保存在本机，但同步失败。'));}
 }
 dialog.close();
 if(state.mode==='player')selectPlayerChar(ent.id);
 else {gmPreviewId=ent.id;refreshGmFocus();updateUI();renderGmPullList();}
 if(!old)openD100Sheet(ent);
}

function characterItemAction(ent,name,action,chosenSlot=null,fromSlot=null){
 const equipmentChange=['equip','remove'].includes(action);
 if((equipmentChange||action==='use'&&characterItems[name]?.use==='food')&&queueCloudLoadoutChange(ent,{operation:action,name,slot:chosenSlot,fromSlot}))return;
 const localLoadout=canEditCloudLoadout(ent)&&equipmentChange;
 if(!localLoadout&&guestCommand('equip',{name,operation:action,slot:chosenSlot,fromSlot}))return;
 if(ent!==getSelectedEntity()||!['gm','player'].includes(state.mode)||!ent.inventory.includes(name))return;
 const item=characterItems[name];
 if(!item)return;
 const slot=chosenSlot||item.slot;
 if(action==='equip'&&slot==='feet'&&armorCoversSlot(ent,slot)){
   worldNotice(siteLanguage==='zh-CN'?'请先脱下全身护甲。':'Retire a armadura de corpo inteiro primeiro.');return;
 }
 if(action==='equip'&&slot&&canEquipInSlot(name,slot)){
   if(!localLoadout)beginEdit();
   setEquippedItem(ent,name,slot,fromSlot);
 }else if(action==='remove'&&slot&&ent.equipment?.[slot]===name){
   if(!localLoadout)beginEdit();
   delete ent.equipment[slot];
   if(slot==='body')delete ent.armorHelmetOff;
   clearEquipmentLight(ent,slot);
 }else if(action==='use'&&item.use){
   if(item.use==='light'){toggleEquipmentLight(ent,slot);return;}
   if(item.use==='food'&&ent.hunger>=100||item.use==='heal'&&ent.hp>=ent.maxHp)return;
   if(!localLoadout)beginEdit();
   if(item.use==='food'){
    ent.hunger=Math.min(100,ent.hunger+(item.nutrition??25));
    worldNotice(sessionLabel('Saciedade: ','饱腹度：')+ent.hunger+'%');
   }
   if(item.use==='heal')ent.hp=Math.min(ent.maxHp,ent.hp+5);
   const index=ent.inventory.indexOf(name);
   ent.inventory.splice(index,1);
   ent.inventoryCells?.splice(index,1);
 }else return;
 if(localLoadout)saveCloudLocalLoadout(ent);
 else{finishEdit();updateUI();saveBank();}
}

function characterActionButton(label,handler){
 const button=document.createElement('button');button.type='button';button.className='btn';
 button.textContent=translateSiteText(label);button.onclick=handler;return button;
}

function addCharacterItem(){
 const ent=getSelectedEntity(),name=document.getElementById('characterItemPicker').value;
 if(!ent||state.mode!=='gm'||!Object.hasOwn(characterItems,name))return;
 beginEdit();ent.inventory.push(name);finishEdit();updateUI();saveBank();
}

function backpackLayout(ent){
 const positions=[];
 const used=new Set();
 let next=0;
 for(let index=0;index<ent.inventory.length;index++){
   let cell=ent.inventoryCells?.[index];
   if(!Number.isInteger(cell)||cell<0||cell>ent.inventory.length+24||used.has(cell)){
     while(used.has(next)||ent.inventoryCells?.includes(next))next++;
     cell=next;
   }
   used.add(cell);positions.push(cell);
 }
 return positions;
}

function storeInBackpack(actor,name){
 const layout=backpackLayout(actor);
 const equipped=new Set(equippedInventoryIndices(actor).values());
 const used=new Set(layout.filter((_,index)=>!equipped.has(index)));
 const limit=POCKET_CELLS+backpackCapacity(actor);
 const cells=Array.from({length:limit},(_,i)=>(i+POCKET_CELLS)%limit);
 const free=cells.find(cell=>!used.has(cell));
 if(free===undefined)return false;
 const prior=layout.indexOf(free);
 if(prior>=0){
   let spare=limit;
   while(layout.includes(spare))spare++;
   layout[prior]=spare;
 }
 actor.inventory.push(name);
 actor.inventoryCells=[...layout,free];
 return true;
}
function equippedInventoryIndices(ent){
 const equipped=new Map();
 for(const [slot,name] of Object.entries(ent.equipment||{})){
   const index=ent.inventory.findIndex((item,i)=>item===name&&![...equipped.values()].includes(i));
   if(index>=0)equipped.set(slot,index);
 }
 return equipped;
}

const POCKET_CELLS=8;
function migrateCharacterPack(ent){
 migrateEquipmentSlots(ent);
 if(ent.storageLayoutVersion===1)return;
 const oldPack=(ent.mesaSourceSheet?.inventario?.equipado||[]).find(item=>
   characterItems[item?.nome]?.slot==='pack'&&ent.inventory.includes(item.nome));
 if(oldPack&&!(ent.equipment?.pack))(ent.equipment||={}).pack=oldPack.nome;
 const oldOrder=backpackLayout(ent);
 const worn=new Set(equippedInventoryIndices(ent).values());
 const indices=oldOrder.map((_,i)=>i).sort((a,b)=>Number(worn.has(a))-Number(worn.has(b))||oldOrder[a]-oldOrder[b]);
 ent.inventoryCells=Array(ent.inventory.length);
 indices.forEach((index,cell)=>{ent.inventoryCells[index]=cell;});
 ent.storageLayoutVersion=1;
}
function backpackCapacity(ent){
 return characterItems[ent.equipment?.pack]?.capacity||0;
}
function characterStorage(ent,kind){
 const saved=ent.itemStorage?.[kind];
 if(Array.isArray(saved))return saved;
 return (ent.mesaSourceSheet?.inventario?.[kind]||[]).filter(item=>item?.nome).map(item=>item.nome);
}
function hasVehicleStorage(ent){
 return ent.hasVehicleStorage===true||characterStorage(ent,'veiculo').length>0;
}
function setVehicleStorage(ent,enabled){
 if(state.mode!=='gm'||ent!==getSelectedEntity()||!enabled&&characterStorage(ent,'veiculo').length)return;
 beginEdit();ent.hasVehicleStorage=enabled;finishEdit();updateUI();saveBank();
}
function transferCharacterStorage(ent,kind,index,toStorage){
 if(ent!==getSelectedEntity()||!['gm','player'].includes(state.mode)||
   !['casa','veiculo'].includes(kind)||kind==='veiculo'&&!hasVehicleStorage(ent))return;
 const stored=[...characterStorage(ent,kind)];
 const source=toStorage?ent.inventory:stored;
 const name=source[index];
 if(!name||toStorage&&[...equippedInventoryIndices(ent).values()].includes(index))return;
 if(!toStorage&&ent.inventory.length-equippedInventoryIndices(ent).size>=POCKET_CELLS+backpackCapacity(ent)){
   if(actor===marketActor)alert(translateSiteText('Sem espaço para carregar mais itens.'));
   return;
 }
 beginEdit();
 source.splice(index,1);
 if(toStorage){
   ent.inventoryCells?.splice(index,1);
   stored.push(name);
 }else ent.inventory.push(name);
 (ent.itemStorage||={})[kind]=stored;
 if(kind==='veiculo')ent.hasVehicleStorage=true;
 finishEdit();updateUI();saveBank();
}

function moveBackpackItem(ent,index,cell,fromSlot){
 if(ent!==getSelectedEntity()||!['gm','player'].includes(state.mode)||!ent.inventory[index])return;
 if(fromSlot&&queueCloudLoadoutChange(ent,{operation:'stow',name:ent.inventory[index],cell,fromSlot}))return;
 const positions=backpackLayout(ent);
 const occupant=positions.indexOf(cell);
 if(fromSlot&&occupant>=0&&occupant!==index&&![...equippedInventoryIndices(ent).values()].includes(occupant))return;
 beginEdit();
 if(fromSlot){
   delete ent.equipment[fromSlot];
   if(fromSlot==='body')delete ent.armorHelmetOff;
   clearEquipmentLight(ent,fromSlot);
 }
 if(occupant>=0)positions[occupant]=positions[index];
 positions[index]=cell;
 ent.inventoryCells=positions;
 finishEdit();
 if(canEditCloudLoadout(ent))saveCloudLocalLoadout(ent);
 else{updateUI();saveBank();}
}

function characterItemDetails(name){
 const data=characterItems[name]?.data;
 if(!data)return '';
 const labels={categoria:'Categoria',peso:'Peso',preco:'Preço',pa:'PA',pv:'PV',
   alcanceMetros:'Alcance',dano:'Dano',penetracao:'Penetração',municao:'Munição',
   locaisProtegidos:'Proteção',uso:'Usos',nivelAcesso:'Acesso',material:'Material',municoesCompativeis:'Munição compatível'};
 const fields=Object.entries(labels).filter(([field])=>data[field]&&
   (!['alcanceMetros','penetracao'].includes(field)||data[field]!=='0')).map(([field,label])=>{
     const unit=field==='peso'?' kg':field==='alcanceMetros'?' m':'';
     return translateSiteText(label)+' · '+translateSiteText(data[field])+unit;
   });
 const description=siteLanguage==='zh-CN'&&data.descricao_zh||data.descricao;
 return [description,characterItems[name]?.capacity?translateSiteText('Espaços da mochila')+' · '+characterItems[name].capacity:'',fields.join('  ·  ')].filter(Boolean).join('\n');
}

const equipmentSlotIcons={head:'⛑️',body:'🛡️',feet:'🥾',hand:'🤚',leftHand:'✋',wrist:'⌚',waist:'🪢',pack:'🎒'};
function drawWornHat(g,cowboy,color){
 const brim=cowboy?[[-17,-19],[-14,-21],[-8,-19],[9,-19],[15,-21],[17,-22],[16,-17],[9,-15],[-10,-15]]:
  [[-13,-20],[-8,-21],[8,-21],[13,-20],[11,-17],[-11,-17]];
 const crown=cowboy?[[-9,-19],[-7,-26],[-3,-27],[0,-25],[5,-27],[8,-25],[9,-19]]:
  [[-8,-20],[-6,-26],[5,-26],[8,-20]];
 avatarShape(g,shadeAvatarColor(color,0,.25),brim);
 avatarShape(g,color,crown);
 g.fillStyle=shadeAvatarColor(color,255,.42);
 g.fillRect(cowboy?-8:-7,-21,cowboy?16:14,1.6);
}

function canColorWearable(name){
 return ['head','body','feet'].includes(characterItems[name]?.slot);
}
function isWearableColor(value){
 return typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
}
function wearableItemColor(ent,name,fallback){
 const selected=Object.hasOwn(ent.wearableColors||{},name)?ent.wearableColors[name]:null;
 return isWearableColor(selected)?selected:fallback;
}
function changeWearableColor(ent,name,color){
 if(ent!==getSelectedEntity()||!['gm','player'].includes(state.mode)||
    !canColorWearable(name)||!ent.inventory.includes(name)||color!==null&&!isWearableColor(color))return false;
 if(queueCloudLoadoutChange(ent,{operation:'color',name,color}))return true;
 const local=canEditCloudLoadout(ent);
 if(!local)beginEdit();
 const colors=ent.wearableColors??={};
 if(color===null)delete colors[name];
 else colors[name]=color.toLowerCase();
 if(local)saveCloudLocalLoadout(ent);
 else{finishEdit();updateUI();saveBank();}
 return true;
}
function wearableColorOption(ent,name){
 return [sessionLabel('Escolher cor','选择颜色'),()=>openWearableColor(ent,name)];
}
function openWearableColor(ent,name){
 const dialog=document.getElementById('wearableColorDialog'),form=dialog.querySelector('form');
 const item=characterItems[name];
 const defaultColor=item.slot==='feet'?'#664937':item.armor||!/chapeu|gorro/.test(normalizeEquipmentName(name))?item.color:
  item.data?.id==='chapeu_cauboi'?'#805d45':'#57718d';
 form.querySelector('h3').textContent=sessionLabel('Cor do equipamento','装备颜色');
 form.querySelector('[data-color-item]').textContent=characterItemName(name);
 form.elements.color.value=wearableItemColor(ent,name,defaultColor||'#664937');
 form.elements.color.setAttribute('aria-label',sessionLabel('Cor','颜色'));
 form.querySelector('[type=submit]').textContent=sessionLabel('Aplicar','应用');
 const reset=form.querySelector('[data-default-color]');
 reset.textContent=sessionLabel('Restaurar cor original','恢复原色');
 form.querySelector('[data-cancel-color]').textContent=sessionLabel('Cancelar','取消');
 reset.onclick=()=>{dialog.close();changeWearableColor(ent,name,null);};
 form.onsubmit=event=>{event.preventDefault();dialog.close();changeWearableColor(ent,name,form.elements.color.value);};
 dialog.showModal();
}
function armorPieceIcon(name,slot,colorOverride){
 const icon=document.createElement('canvas');
 icon.width=icon.height=72;
 icon.className='inventory-icon';
 icon.setAttribute('aria-hidden','true');
 const g=icon.getContext('2d'),color=colorOverride||characterItems[name].color;
 g.translate(36,36);g.scale(1.8,1.8);
 if(slot==='head'){
  g.translate(0,14);
  drawAvatarHead(g,{helmet:'visor',helmetColor:color,eyes:'#8b9eb0'});
 }else if(slot==='body'){
  for(const side of [-1,1]){
   g.save();g.scale(side,1);
   avatarShape(g,color,[[7,-11],[15,-11],[18,-5],[15,0],[10,-2]]);
   avatarShape(g,color,[[13,-1],[17,0],[16,11],[12,12],[10,8]]);
   g.restore();
  }
  avatarShape(g,color,[[-11,-11],[-5,-15],[5,-15],[11,-11],[10,5],[6,12],[-6,12],[-10,5]]);
  avatarShape(g,'#2c3849',[[-9,3],[-5,6],[5,6],[9,3],[8,8],[-8,8]]);
  g.fillStyle='#bb9f75';g.fillRect(-2,6,4,3);
 }else{
  for(const side of [-1,1]){
   g.save();g.scale(side,1);
   avatarShape(g,color,[[1,-13],[11,-13],[12,-2],[10,9],[14,12],[13,15],[3,15],[2,7],[3,-1]]);
   avatarShape(g,'#313d51',[[3,0],[11,0],[10,5],[4,5]]);
   g.restore();
  }
 }
 return icon;
}
const emptyEquipmentPaths={
 head:'M4 13v-2a8 8 0 0 1 16 0v5h-5v4h-4v-5H4z M5 11h14',
 body:'M8 4 3 7l2 5 3-2v10h8V10l3 2 2-5-5-3-4 2z',
 feet:'M5 3h6v12l4 2v4H3v-4l2-3z M16 3h5v13',
 hand:'M8 13V5q0-2 2-2t2 2v6-5q2-3 4 0v6-4q2-2 4 0v8q0 5-5 5h-3l-7-6q-1-3 2-2l3 2',
 wrist:'M9 2h6l1 5v10l-1 5H9l-1-5V7z M8 7h8v10H8z',
 waist:'M3 9h18v6H3z M9 8h6v8H9z',
 pack:'M7 7h10l3 4v9H4v-9z M9 7V4h6v3 M7 13h10v4H7z'
};
function emptyEquipmentIcon(slot){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('class','empty-equipment-icon');
 const path=document.createElementNS(ns,'path');
 path.setAttribute('d',emptyEquipmentPaths[slot==='leftHand'?'hand':slot]);
 if(slot==='leftHand')path.setAttribute('transform','translate(24 0) scale(-1 1)');
 svg.append(path);return svg;
}
function drawTravelerClothes(g,color){
 avatarShape(g,color,[[-7,-12],[-15,-9],[-17,2],[-12,5],[-8,0],[-8,10],[8,10],[8,0],[12,5],[17,2],[15,-9],[7,-12]]);
 avatarShape(g,'#d8b48b',[[-5,-12],[0,-8],[5,-12],[3,-4],[-2,-4]]);
 g.strokeStyle='#d9ac7c';g.lineWidth=.8;g.beginPath();
 g.moveTo(-2,-4);g.lineTo(-2,10);g.moveTo(2,-4);g.lineTo(2,10);g.stroke();
 g.fillStyle='#4b352c';g.fillRect(-8,5,16,2.3);
 g.fillStyle='#d9ab62';g.fillRect(-1.8,4.7,3.6,3);
}
const firearmArtwork={
 blaster_palma:{shape:'palm',metal:'#74678d',light:'#ff9add'},
 pistola_blaster:{shape:'pistol',metal:'#815b57',light:'#ffb274',upper:'vent'},
 pistola_gauss:{shape:'pistol',metal:'#5c796b',light:'#c6e990',upper:'coil'},
 pistola_laser:{shape:'pistol',metal:'#586f90',light:'#70ecff',upper:'beam'},
 pistola_phaser:{shape:'pistol',metal:'#71628c',light:'#cbb2ff',upper:'cell'},
 carabina_blaster:{shape:'carbine',metal:'#795d4b',light:'#ffae6b',upper:'vent'},
 carabina_laser:{shape:'carbine',metal:'#59727f',light:'#6deaff',upper:'beam'},
 rifle_blaster:{shape:'rifle',metal:'#805b54',light:'#ff9a65',upper:'vent'},
 rifle_gauss:{shape:'rifle',metal:'#526c68',light:'#caf487',upper:'coil'},
 rifle_laser:{shape:'rifle',metal:'#546d8f',light:'#67e9ff',upper:'beam'},
 rifle_precisao_laser:{shape:'precision',metal:'#4c6276',light:'#86f6ff',upper:'beam'},
 rifle_phaser:{shape:'rifle',metal:'#655987',light:'#c5a1ff',upper:'cell'},
 canhao_plasma_portatil:{shape:'cannon',metal:'#567774',light:'#8affe5',upper:'cell'},
 lancador_laser_pesado:{shape:'launcher',metal:'#675d62',light:'#ff8f77',upper:'beam'}
};

function productIconBrush(){
 const icon=document.createElement('canvas');
 icon.width=96;icon.height=72;
 icon.className='inventory-icon catalog-product-icon';
 icon.setAttribute('aria-hidden','true');
 const g=icon.getContext('2d');
 g.scale(2,2);
 const part=(fill,points)=>{
   g.lineJoin='round';
   g.strokeStyle='#142031';g.lineWidth=1.5;
   g.beginPath();points.forEach(([x,y],index)=>{if(index)g.lineTo(x,y);else g.moveTo(x,y);});
   g.closePath();g.fillStyle=fill;g.fill();g.stroke();
 };
 const panel=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
 return {icon,part,panel};
}
function firearmProductIcon(design){
 const {icon,part,panel}=productIconBrush();
 const {shape,metal,light,upper}=design;
 if(shape==='palm'){
   part(metal,[[12,15],[18,11],[31,11],[37,15],[37,22],[31,25],[17,25],[12,21]]);
   panel(light,20,14,12,3);panel('#bbc6da',17,21,14,2);
   return icon;
 }
 if(shape==='pistol'){
   part('#374559',[[15,17],[23,18],[21,30],[13,30],[12,27]]);
   part('#34435a',[[21,17],[30,17],[30,23],[21,23],[22,21],[27,21],[27,19],[21,19]]);
   part(metal,[[12,9],[32,9],[36,12],[36,17],[31,19],[12,19],[10,16],[10,11]]);
   panel('#b3c1d2',13,11,10,1);
   panel(light,33,12,2,4);
 }else if(shape==='cannon'||shape==='launcher'){
   part('#3c4758',[[8,21],[15,21],[13,31],[7,31]]);
   part('#3c4758',[[23,22],[29,22],[28,29],[22,29]]);
   part(metal,[[4,12],[12,8],[34,8],[44,12],[44,23],[35,25],[10,25],[4,21]]);
   panel('#aab8c8',12,10,22,2);
   if(shape==='cannon'){
    panel(light,18,13,11,8);panel('#354762',20,14,7,6);
    panel(light,36,13,6,2);panel(light,36,19,6,2);
   }else{
    panel(light,15,15,18,3);panel(light,40,13,3,9);
   }
   return icon;
 }else{
   const compact=shape==='carbine',precision=shape==='precision';
   const left=compact?7:4,right=compact?39:precision?46:44;
   part('#38465a',[[left,15],[14,15],[14,20],[left,24]]);
   part('#39465a',[[14,19],[20,19],[18,27],[13,27]]);
   part('#415068',[[22,20],[28,20],[26,27],[21,27]]);
   part('#9cacc2',[[29,13],[right,13],[right,17],[29,17]]);
   part(metal,[[13,12],[30,11],[34,14],[34,20],[29,22],[13,21]]);
   panel('#bac8d7',15,13,8,1);
   if(precision){
    part('#41536e',[[15,7],[27,7],[27,10],[15,10]]);
    panel(light,25,8,2,1);panel(light,43,14,2,2);
   }else panel(light,right-2,14,2,2);
 }
 switch(upper){
   case 'coil':
    for(const x of [22,26,30])panel(light,x,13,2,4);
    break;
   case 'cell':
    panel(light,22,13,9,3);panel('#293750',23,14,6,1);
    break;
   case 'vent':
    panel(light,23,13,3,4);panel(light,28,13,3,4);
    break;
   case 'beam':
    panel(light,22,14,10,2);
    break;
 }
 return icon;
}

const equipmentProductModels={
 chapeu:{kind:'hat',color:'#57718d',light:'#9eafbf'},
 saco_dormir:{kind:'bedroll',color:'#607a70',light:'#b8d4aa'},
 cadeira_portatil:{kind:'foldingChair',color:'#5e6b84',light:'#b9d7f0'},
 chapeu_cauboi:{kind:'cowboyHat',color:'#805d45',light:'#e3bc7d'},
 drone_reconhecimento:{kind:'reconDrone',color:'#527683',light:'#8ef4ff'},
 drone1:{kind:'utilityDrone',color:'#75667e',light:'#e8b3fc'},
 espada_forca:{kind:'energyBlade',color:'#41607a',light:'#affaff'},
 capa_viajante:{kind:'cloak',color:'#58715e',light:'#eac181'},
 casaco_termico:{kind:'thermalCoat',color:'#576e8d',light:'#d7e6f1'},
 capacete_blast:{kind:'blastHelmet',color:'#647991',light:'#8df0ff'},
 cartucho_blaster:{kind:'cartridge',color:'#705754',light:'#ffab72'},
 celula_energia:{kind:'energyCell',color:'#4f6c74',light:'#aaf9d7'}
};

const catalogItemTypes=[
 [/espada de forca/,'blade','#73edff'],[/espada/,'blade','#d2e2ef'],
 [/sabre/,'sabre','#e9c781'],[/lanca|cajado/,'spear','#91ecad'],
 [/adaga/,'dagger','#c0bedf'],[/faca/,'knife','#d4dfea'],
 [/machado|picareta/,'axe','#c4dae8'],[/cortador|soldador/,'cutter','#f0ad70'],
 [/drone/,'drone','#92ddff'],[/binoculo/,'optics','#a9e6bf'],
 [/scanner|analisador|datalink|terminal|navegador/,'scanner','#8eebd5'],
 [/comunicador|comlink|radio/,'radio','#a1e1fb'],[/relogio|despertador/,'clock','#cbbaff'],
 [/mochila|bolsa/,'pack','#e2b984'],[/capacete|respirador/,'helmet','#88dced'],
 [/armadura|biomesh|colete|escudo/,'armor','#9dc0e2'],[/capa|manto/,'cloak','#eac181'],[/casaco/,'thermalCoat','#d7e6f1'],[/roupa/,'clothes','#e2c390'],
 [/bota/,'boots','#d6ac7c'],[/chapeu|gorro/,'hat','#e3c88d'],[/cinto/,'belt','#ead08c'],
 [/kit medico|socorros/,'medical','#ffb3bc'],[/nanogel|antidoto|pocao/,'vial','#b1f2bc'],
 [/extintor|espuma|oxigenio/,'tank','#f1ac9a'],[/agua|cerveja|cafe/,'bottle','#a4dffc'],
 [/racao|refeicao|fruta|peixe|ovo|comida/,'ration','#dec791'],
 [/bateria|celula|municao|cartucho|gerador/,'battery','#c6ef98'],
 [/holofote|lanterna/,'lamp','#f9dea0'],[/saco de dormir/,'bedroll','#b8d4aa'],[/cadeira/,'foldingChair','#b9d7f0'],[/abrigo/,'camp','#a8d2a5'],
 [/chave/,'key','#f4d890'],[/reliquia|cristal/,'relic','#d7b6ff'],
 [/kit|ferramenta|cabo|algema|sonda/,'case','#abc8e2']
];

const equipmentProductShapes={
 bedroll:[[8,17],[14,11],[34,9],[40,11],[42,17],[41,22],[36,25],[15,28],[9,26],[6,22]],
 foldingChair:[[10,7],[14,6],[20,18],[34,18],[39,29],[36,31],[29,23],[22,23],[14,31],[10,30],[17,21],[12,12]],
 cowboyHat:[[5,22],[10,19],[15,20],[18,10],[22,8],[26,11],[31,9],[34,20],[40,19],[44,17],[43,24],[36,27],[14,27],[8,25]],
 reconDrone:[[6,10],[15,10],[19,15],[29,15],[34,10],[43,10],[43,15],[36,18],[32,24],[16,24],[12,18],[6,15]],
 utilityDrone:[[10,12],[15,12],[17,7],[22,6],[26,10],[31,6],[36,7],[38,12],[41,14],[38,23],[31,27],[17,27],[11,23],[7,15]],
 energyBlade:[[7,24],[16,18],[18,16],[38,6],[42,7],[42,11],[21,22],[17,22],[10,28]],
 blade:[[7,23],[19,18],[37,9],[44,8],[39,14],[20,24],[11,28]],
 sabre:[[7,24],[14,21],[34,11],[42,6],[39,14],[20,25],[11,28]],
 spear:[[5,26],[31,13],[32,8],[44,7],[40,17],[35,16],[7,29]],
 dagger:[[11,24],[20,18],[29,9],[38,7],[34,16],[24,22],[15,28]],
 knife:[[8,23],[20,17],[36,11],[41,12],[36,18],[23,23],[12,28]],
 axe:[[10,27],[25,12],[25,7],[38,9],[39,16],[31,20],[28,16],[14,30]],
 cutter:[[8,26],[10,13],[19,9],[33,10],[39,14],[37,21],[27,21],[23,28]],
 drone:[[5,13],[15,13],[19,9],[30,9],[34,13],[43,13],[43,21],[33,21],[29,26],[19,26],[15,21],[5,21]],
 optics:[[9,11],[19,11],[21,15],[28,15],[30,11],[39,11],[41,25],[29,25],[27,21],[22,21],[19,25],[7,25]],
 scanner:[[11,12],[32,7],[39,12],[37,22],[34,27],[12,28],[9,23]],
 radio:[[13,9],[16,9],[16,5],[19,5],[19,9],[34,9],[37,13],[37,26],[32,29],[13,29],[10,24],[10,13]],
 clock:[[19,5],[29,5],[30,11],[34,14],[34,22],[30,25],[29,31],[19,31],[18,25],[14,22],[14,14],[18,11]],
 pack:[[14,10],[19,8],[19,6],[29,6],[29,8],[35,10],[38,16],[37,27],[32,30],[13,30],[10,25],[11,15]],
 cloak:[[9,30],[14,21],[16,13],[18,7],[22,4],[27,4],[31,7],[33,13],[35,21],[40,30],[36,32],[29,31],[24,33],[18,31],[13,32]],
 thermalCoat:[[12,10],[19,7],[20,5],[28,5],[30,7],[36,10],[42,24],[36,27],[32,20],[32,31],[16,31],[16,20],[12,27],[6,24]],
 blastHelmet:[[10,22],[11,14],[15,8],[24,5],[33,8],[37,13],[39,20],[37,27],[31,30],[16,30],[10,27]],
 cartridge:[[17,8],[31,8],[34,13],[32,24],[26,30],[19,30],[15,26],[18,20],[15,14]],
 energyCell:[[8,13],[13,10],[34,10],[39,13],[43,13],[43,23],[39,23],[34,26],[13,26],[8,23]],
 helmet:[[9,18],[12,11],[20,7],[30,7],[37,12],[39,22],[35,28],[14,28],[9,24]],
 armor:[[10,9],[18,7],[23,11],[29,7],[38,10],[37,19],[33,20],[33,29],[14,29],[14,20],[10,18]],
 clothes:[[9,12],[19,7],[24,11],[29,7],[39,12],[42,21],[36,23],[33,19],[33,29],[15,29],[15,19],[12,23],[6,21]],
 boots:[[10,9],[19,9],[19,20],[23,24],[23,28],[8,28],[8,23],[10,20]],
 hat:[[9,20],[15,18],[18,10],[30,10],[33,18],[39,20],[36,25],[12,25]],
 belt:[[6,13],[42,13],[44,17],[42,22],[6,22],[4,18]],
 medical:[[8,13],[17,13],[17,8],[31,8],[31,13],[40,13],[41,27],[38,29],[10,29],[7,26]],
 vial:[[18,7],[29,7],[29,12],[33,17],[33,27],[29,30],[18,30],[14,27],[14,17],[18,12]],
 tank:[[17,11],[20,9],[20,6],[30,6],[30,9],[33,12],[34,26],[30,30],[16,30],[13,26],[14,15]],
 bottle:[[19,6],[28,6],[28,12],[33,17],[34,26],[30,30],[16,30],[13,25],[15,16],[19,12]],
 ration:[[9,12],[13,9],[34,10],[39,14],[37,26],[32,28],[12,27],[8,23]],
 battery:[[11,12],[32,12],[32,15],[38,15],[38,23],[32,23],[32,26],[11,26],[8,23],[8,15]],
 lamp:[[8,15],[28,15],[33,10],[42,10],[42,25],[33,25],[28,21],[8,21]],
 camp:[[6,27],[21,8],[27,8],[42,27],[34,29],[13,29]],
 key:[[8,15],[13,10],[20,10],[25,14],[40,14],[40,19],[36,19],[36,23],[32,23],[32,19],[25,19],[20,24],[13,24],[8,20]],
 relic:[[14,11],[26,6],[36,12],[37,22],[28,30],[17,27],[11,20]],
 case:[[8,12],[16,12],[18,8],[30,8],[32,12],[40,12],[41,26],[38,29],[10,29],[7,26]]
};

function equipmentProductIcon(name,id,customColor){
 const key=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const [,type,accent]=catalogItemTypes.find(([pattern])=>pattern.test(key))||[null,'case','#abc8e2'];
 const {kind=type,color:finish,light=accent}=equipmentProductModels[id]||{};
 const {icon,part,panel}=productIconBrush();
 const palette=['#536a83','#63587f','#4b756f','#78634e','#785964'];
 const color=customColor||finish||palette[Array.from(key).reduce((sum,char)=>sum+char.codePointAt(0),0)%palette.length];
 const shape=equipmentProductShapes[kind];
 part(color,shape);
 if(['blade','sabre','spear','dagger','knife','axe'].includes(kind)){
   part(light,shape.slice(1,-1));
   part('#5e4c42',[[8,23],[16,19],[19,22],[11,28]]);
 }else if(kind==='bedroll'){
   part(light,[[11,18],[16,14],[36,12],[38,15],[34,19],[15,22],[11,22]]);
   part('#354b49',[[10,18],[15,18],[18,21],[18,25],[13,28],[9,25],[7,22]]);
   panel(light,11,21,4,4);
 }else if(kind==='foldingChair'){
   part(light,[[12,7],[16,7],[23,17],[18,21],[15,17]]);
   part('#718aa2',[[18,18],[33,18],[36,23],[20,23]]);
 }else if(kind==='cowboyHat'){
   part(light,[[17,16],[32,16],[33,20],[16,20]]);
 }else if(kind==='reconDrone'){
   panel(light,7,11,8,2);panel(light,34,11,8,2);
   part('#26394e',[[19,17],[29,17],[28,23],[20,23]]);
   panel(light,22,18,4,3);
 }else if(kind==='utilityDrone'){
   panel(light,16,10,6,4);panel(light,27,10,6,4);
   part('#4c505a',[[16,19],[32,19],[32,28],[16,28]]);
   panel('#eab57c',20,22,8,2);
 }else if(kind==='energyBlade'){
   part('#4cdbec',[[16,17],[38,6],[42,7],[42,11],[20,23]]);
   part(light,[[18,18],[39,8],[40,9],[19,20]]);
 }else if(kind==='cloak'){
   part('#344e46',[[15,28],[19,13],[24,16],[22,29]]);
   part('#799078',[[25,16],[29,13],[34,28],[27,30]]);
   part('#2b403d',[[18,10],[22,6],[27,6],[31,10],[28,15],[24,17],[20,14]]);
   part(light,[[22,14],[26,14],[27,16],[24,18],[21,16]]);
 }else if(kind==='thermalCoat'){
   part(light,[[20,6],[28,6],[31,10],[25,13],[18,11]]);
   panel('#30455f',23,12,2,17);panel(light,23,13,1,15);
   panel('#30455f',17,20,5,3);panel('#30455f',26,20,5,3);
   panel(light,9,23,4,2);panel(light,35,23,4,2);
 }else if(kind==='blastHelmet'){
   part('#26384e',[[12,15],[35,14],[37,20],[33,25],[17,25],[12,22]]);
   part('#415970',[[15,25],[31,25],[35,29],[15,29]]);
   panel(light,16,16,16,3);panel('#b9c9dc',20,9,9,2);
 }else if(kind==='cartridge'){
   panel('#31394b',18,10,13,4);
   for(const y of [16,20,24])panel(light,20,y,7,2);
 }else if(kind==='energyCell'){
   panel('#304458',14,12,20,12);panel(light,17,15,14,6);
   panel('#283a49',20,16,2,4);panel('#283a49',25,16,2,4);
   panel(light,39,15,2,6);
 }else if(kind==='medical'){
   panel(light,21,16,6,10);panel(light,19,18,10,5);
 }else if(kind==='boots'){
   part(color,shape.map(([x,y])=>[x+15,y]));
   panel(light,11,12,7,2);panel(light,26,12,7,2);
 }else if(kind==='drone'||kind==='optics'){
   panel(light,12,16,7,4);panel(light,29,16,7,4);
 }else if(kind==='scanner'||kind==='radio'){
   panel('#23364c',16,13,16,9);panel(light,18,15,12,3);panel(light,18,19,7,1);
 }else if(kind==='helmet'){
   panel('#283a53',16,15,17,8);panel(light,18,16,12,2);
 }else if(kind==='camp'){
   part('#344955',[[18,27],[24,15],[30,27]]);panel(light,21,9,6,2);
 }else{
   panel(light,17,15,14,3);panel('#304359',17,22,14,2);
 }
 return icon;
}

function inventoryProductIcon(name,productId,customColor){
 if(name===sanctuaryKey||name===sanctuaryPulse||name===RIVER_CHART||name===RIVER_TREASURE){
  const {icon}=productIconBrush(),g=icon.getContext('2d');
  g.translate(24,18);g.scale(1.5,1.5);
  if(name===RIVER_CHART)drawRiverChartIcon(g);
  else if(name===RIVER_TREASURE)drawRiverTreasureIcon(g);
  else if(name===sanctuaryPulse)drawSanctuaryPulse(g);
  else drawSanctuaryCard(g);
  return icon;
 }
 const item=characterItems[name];
 const id=productId||item?.data?.id||name.normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'_');
 const model={saco_de_dormir:'saco_dormir',pistola:'pistola_blaster',rifle_laser_de_precisao:'rifle_precisao_laser',capa_de_viajante:'capa_viajante',celula_de_energia:'celula_energia'}[id]||id;
 return Object.hasOwn(firearmArtwork,model)?firearmProductIcon(firearmArtwork[model]):equipmentProductIcon(name,model,customColor);
}

function suitHelmetActions(ent){
 const attach=!armorCoversSlot(ent,'head');
 const actions=[[armorHelmetActionLabel(attach),()=>setArmorHelmet(ent,attach)]];
 if(!attach&&equipmentLightCapable(ent,'head'))actions.unshift(equipmentLightAction(ent,'head'));
 return actions;
}
let selectedInventoryItem=null;
function renderCharacterEquipment(ent){
 renderHenPouch(ent);
 document.getElementById('characterMarketAccess').classList.toggle('hidden',ent.type!=='pc'||state.mode==='architect');
 document.getElementById('characterCredits').textContent=creditLabel(ent.credits);
 drawCharacterPortrait('characterPortrait',ent);
 const slots=document.getElementById('equipmentSlots'),inventory=document.getElementById('inventoryList');
 const details=document.getElementById('inventoryDetails');
 const positions=backpackLayout(ent),equipped=equippedInventoryIndices(ent);
 const equippedIndices=new Set(equipped.values());
 let dragged=null;
 const setTarget=(button,accept,drop)=>{
   button.ondragover=event=>{
     if(!dragged||!accept(dragged))return;
     event.preventDefault();event.dataTransfer.dropEffect='move';button.classList.add('inventory-drop');
   };
   button.ondragleave=()=>button.classList.remove('inventory-drop');
   button.ondrop=event=>{
     event.preventDefault();button.classList.remove('inventory-drop');
     if(dragged&&accept(dragged)){
       selectedInventoryItem=null;
       drop(dragged);
     }
   };
 };
 const showSelection=()=>{
   details.replaceChildren();
   const selection=selectedInventoryItem;
   if(selection?.entity!==ent||ent.inventory[selection.index]!==selection.name)return;
   const {index,name}=selection;
   const slot=[...equipped].find(([,i])=>i===index)?.[0];
   const item=characterItems[name];
   const title=document.createElement('strong');title.textContent=characterItemName(name);
   const stats=document.createElement('small');stats.textContent=characterItemDetails(name);
   details.append(title,stats);
   if(name===RIVER_CHART)details.append(characterActionButton(
     sessionLabel('Examinar croqui','查看草图'),()=>openRiverRuinsChart(ent)));
   const action=(label,key,targetSlot=slot)=>characterActionButton(label,()=>{
     selectedInventoryItem=null;
     characterItemAction(ent,name,key,targetSlot,key==='equip'?slot:null);
     showSelection();
   });
   if(slot)details.append(action('Tirar','remove'));
   if(slot==='wrist'&&isCommunicator(name))details.append(characterActionButton(
     sessionLabel('Ações do comunicador','通讯器功能'),()=>openCommunicatorOptions(ent)));
   if(slot==='body'&&name===fullBodyArmorName(ent)){
     for(const [label,run] of suitHelmetActions(ent))details.append(characterActionButton(label,run));
   }
   else if(item?.slot){
     if(slot!==item.slot)details.append(action(item.slot==='hand'?sessionLabel('Equipar na mão direita','装备到右手'):'Equipar','equip',item.slot));
     if(slot!=='leftHand'&&canEquipInSlot(name,'leftHand'))details.append(action(siteLanguage==='zh-CN'?'装备到左手':'Equipar na mão esquerda','equip','leftHand'));
   }
   if(!slot){
     const store=kind=>{selectedInventoryItem=null;transferCharacterStorage(ent,kind,index,true);};
     details.append(characterActionButton('Guardar em casa',()=>store('casa')));
     if(hasVehicleStorage(ent))details.append(characterActionButton('Guardar no veículo / nave',()=>store('veiculo')));
   }
   if(item?.use&&(!item.slot||slot))details.append(action(
     item.use==='light'?(equipmentLightOn(ent,slot)?'Apagar':'Acender'):item.use==='food'?sessionLabel('Comer','吃掉'):'Usar','use'));
 };
 const cellButton=(index,label,slot,storedName)=>{
   const button=document.createElement('button');button.type='button';button.className='inventory-cell';
   const name=storedName||ent.inventory[index];
   if(slot)button.dataset.slot=slot;
   if(name)button.append(inventoryProductIcon(name,undefined,wearableItemColor(ent,name,null)));
   else if(slot)button.append(emptyEquipmentIcon(slot));
   const title=name?characterItemName(name):label;
   button.setAttribute('aria-label',[label,name&&title].filter(Boolean).join(' · '));
   if(name||slot)button.title=[label,name&&title].filter(Boolean).join(' · ');
   if(name&&!storedName){
     if(slot==='wrist'&&isCommunicator(name)){
       button.title+=' · '+sessionLabel('Botão direito: ações do comunicador','右键打开通讯器菜单');
       button.oncontextmenu=event=>{event.preventDefault();openCommunicatorOptions(ent);};
     }else if(slot&&equipmentLightCapable(ent,slot)){
       button.title+=' · '+sessionLabel('Botão direito: ligar ou desligar a luz','右键开关灯');
       button.oncontextmenu=event=>{event.preventDefault();toggleEquipmentLight(ent,slot);};
     }
     if(canColorWearable(name)&&!slot){
       button.title+=' · '+sessionLabel('Botão direito: escolher cor','右键选择颜色');
       button.oncontextmenu=event=>{event.preventDefault();openEquipmentOptions([wearableColorOption(ent,name)]);};
     }
     button.draggable=true;
     button.ondragstart=event=>{
       dragged={index,name,slot};
       event.dataTransfer.setData('text/plain',name);event.dataTransfer.effectAllowed='move';
     };
     button.ondragend=()=>{
       dragged=null;
       slots.parentElement.parentElement.querySelectorAll('.inventory-drop').forEach(cell=>cell.classList.remove('inventory-drop'));
     };
     button.onclick=()=>{
       selectedInventoryItem={entity:ent,index,name};
       if(['hand','leftHand'].includes(slot)&&equipmentLightCapable(ent,slot))toggleEquipmentLight(ent,slot);
       showSelection();
     };
   }
   return button;
 };
 slots.replaceChildren(...Object.entries(characterSlots).map(([slot,key])=>{
   const slotLabel=siteLanguage==='zh-CN'?({hand:'右手',leftHand:'左手',wrist:'手腕'}[slot]||translateSiteText(key)):translateSiteText(key);
   const suit=fullBodyArmorName(ent);
   if(armorCoversSlot(ent,slot)){
     const button=cellButton(equipped.get('body'),slotLabel,slot,suit);
     button.dataset.armorCoverage='true';
     button.replaceChildren(armorPieceIcon(suit,slot,wearableItemColor(ent,suit,null)));
     button.title+=' · '+(siteLanguage==='zh-CN'?'全身护甲的一部分':'Parte da armadura de corpo inteiro');
     button.onclick=()=>{
       const index=equipped.get('body');
       selectedInventoryItem={entity:ent,index,name:suit};showSelection();
     };
     if(slot==='head'){
       button.oncontextmenu=event=>{
         event.preventDefault();
         openEquipmentOptions([...suitHelmetActions(ent),wearableColorOption(ent,suit)]);
       };
       setTarget(button,source=>canEquipInSlot(source.name,'head'),
         source=>characterItemAction(ent,source.name,'equip','head',source.slot));
     }
     return button;
   }
   const button=cellButton(equipped.get(slot),slotLabel,slot);
   if(slot==='head'){
     const previousClick=button.onclick;
     const lightAction=button.oncontextmenu;
     const headItems=[...new Set(ent.inventory)].filter(name=>canEquipInSlot(name,'head')&&name!==ent.equipment?.head);
     const actions=headItems.map(name=>[
       sessionLabel('Equipar ','穿戴：')+characterItemName(name),
       ()=>characterItemAction(ent,name,'equip','head')
     ]);
     if(ent.equipment?.head)actions.unshift([sessionLabel('Tirar capacete ou chapéu','摘下头盔或帽子'),
       ()=>characterItemAction(ent,ent.equipment.head,'remove','head')]);
     if(suit&&ent.armorHelmetOff===suit)actions.unshift([armorHelmetActionLabel(true),()=>setArmorHelmet(ent,true)]);
     if(lightAction)actions.push(equipmentLightAction(ent,'head'));
     if(canColorWearable(ent.equipment?.head))actions.push(wearableColorOption(ent,ent.equipment.head));
     if(actions.length){
       button.onclick=previousClick||(()=>openEquipmentOptions(actions));
       button.oncontextmenu=event=>{event.preventDefault();openEquipmentOptions(actions);};
     }
   }

   if(slot==='body'&&suit){
     button.replaceChildren(armorPieceIcon(suit,slot,wearableItemColor(ent,suit,null)));
     button.oncontextmenu=event=>{
       event.preventDefault();
       openEquipmentOptions([...suitHelmetActions(ent),wearableColorOption(ent,suit)]);
     };
   }
   if((slot==='body'&&!suit||slot==='feet')&&canColorWearable(ent.equipment?.[slot])){
     button.oncontextmenu=event=>{event.preventDefault();openEquipmentOptions([wearableColorOption(ent,ent.equipment[slot])]);};
   }
   if(slot==='leftHand'&&twoHandedItem(ent.equipment?.hand)){
     button.textContent='🔒';button.title=siteLanguage==='zh-CN'?'双手武器占用':'Ocupada por arma de duas mãos';button.setAttribute('aria-label',button.title);
   }
   setTarget(button,source=>source.slot!==slot&&canEquipInSlot(source.name,slot),
     source=>characterItemAction(ent,source.name,'equip',slot,source.slot));
   return button;
 }));
 const byCell=new Map(positions.map((cell,index)=>[cell,index]).filter(([,index])=>!equippedIndices.has(index)));
 const size=POCKET_CELLS+backpackCapacity(ent);
 const makeCell=cell=>{
   const index=byCell.get(cell);
   const button=cellButton(index,index===undefined?translateSiteText('Espaço vazio'):'');
   setTarget(button,source=>!source.slot||index===undefined,
     source=>moveBackpackItem(ent,source.index,cell,source.slot));
   return button;
 };
 inventory.replaceChildren(...Array.from({length:POCKET_CELLS},(_,cell)=>makeCell(cell)));
 const pack=document.getElementById('packInventory');
 pack.hidden=size===POCKET_CELLS;
 pack.querySelector('summary').textContent=translateSiteText('Mochila')+' · '+backpackCapacity(ent);
 pack.querySelector('.storage-grid').replaceChildren(...Array.from({length:backpackCapacity(ent)},(_,i)=>makeCell(POCKET_CELLS+i)));
 const excess=document.getElementById('overflowInventory');
 const overflow=[...byCell.keys()].filter(cell=>cell>=size);
 excess.hidden=!overflow.length;
 excess.querySelector('.storage-grid').replaceChildren(...overflow.map(makeCell));
 for(const kind of ['casa','veiculo']){
   const storage=document.getElementById(kind+'Inventory');
   storage.hidden=kind==='veiculo'&&!hasVehicleStorage(ent);
   storage.querySelector('.storage-grid').replaceChildren(...characterStorage(ent,kind).map((name,index)=>{
     const button=cellButton(undefined,characterItemName(name),null,name);
     button.onclick=()=>{
       selectedInventoryItem=null;
       const label=document.createElement('strong');label.textContent=characterItemName(name);
       const stats=document.createElement('small');stats.textContent=characterItemDetails(name);
       details.replaceChildren(label,stats,characterActionButton('Levar consigo',()=>transferCharacterStorage(ent,kind,index,false)));
     };
     return button;
   }));
 }
 const vehicleToggle=document.getElementById('characterHasVehicle');
 vehicleToggle.parentElement.hidden=state.mode!=='gm';
 vehicleToggle.checked=hasVehicleStorage(ent);
 vehicleToggle.disabled=characterStorage(ent,'veiculo').length>0;
 vehicleToggle.onchange=()=>setVehicleStorage(ent,vehicleToggle.checked);
 showSelection();
 const picker=document.getElementById('characterItemPicker');
 picker.parentElement.classList.toggle('hidden',state.mode!=='gm');
 if(picker.dataset.language!==siteLanguage){
   const names=Object.keys(characterItems).sort((a,b)=>characterItemName(a).localeCompare(characterItemName(b),siteLanguage));
   picker.replaceChildren(...names.map(name=>new Option(characterItemName(name),name)));
   picker.dataset.language=siteLanguage;
 }
}

const marketItems=[{id:'mochila_viagem',nome:'Mochila de Viagem',categoria:'Exploração',preco:'45'},
 ...mesaItemCatalog.filter(item=>item.disponivelCampanha==='true'&&
 item.preco&&Number.isFinite(Number(item.preco))&&Number(item.preco)>=0)];
let marketActor=null;
let marketMode='buy';
function creditLabel(amount){
 return Number(amount||0).toLocaleString(siteLanguage)+' '+translateSiteText('créditos');
}
function canShop(actor){
 return actor?.type==='pc'&&getSelectedEntity()===actor&&
   (state.mode==='gm'||(state.mode==='player'&&actor===activeActor()));
}
function canManageMarket(){return !guestPage&&!personalWorkshop&&state.mode==='gm';}
function openCharacterMarket(){
 const actor=getSelectedEntity();
 const manage=canManageMarket();
 if(!manage&&!canShop(actor))return;
 marketActor=manage?null:actor;
 const dialog=document.getElementById('characterMarket');
 dialog.classList.toggle('market-dock',manage);
 const help=document.getElementById('marketDragHelp');
 help.hidden=!manage;
 help.textContent=sessionLabel('Arraste um item sobre um personagem no mapa.','把商品拖到地图上的角色身上。');
 document.getElementById('marketBalance').hidden=manage;
 document.querySelector('#characterMarket .market-mode').hidden=manage;
 const categories=[...new Set(marketItems.map(item=>item.categoria))].sort();
 document.getElementById('marketCategory').replaceChildren(
   new Option(sessionLabel('Todas','全部'),''),
   ...categories.map(category=>new Option(translateSiteText(category),category)));
 marketMode='buy';
 document.getElementById('marketSearch').value='';
 document.getElementById('marketStatus').textContent='';
 renderCharacterMarket();
 if(!dialog.open){if(manage)dialog.show();else dialog.showModal();}
}
function buyCharacterMarketItem(id,actor=marketActor){
 if(guestCommand('buy',{id}))return null;
 const item=marketItems.find(entry=>entry.id===id);
 if(!canShop(actor)||!item||actor.credits<marketItemPrice(item))return false;
 if(actor.inventory.length-equippedInventoryIndices(actor).size>=POCKET_CELLS+backpackCapacity(actor)&&characterItems[item.nome]?.slot!=='pack'){
   if(actor===marketActor)alert(translateSiteText('Sem espaço para carregar mais itens.'));
   return false;
 }
 beginEdit();
 const previousBalance=actor.credits,previousCells=actor.inventoryCells;
 actor.credits-=marketItemPrice(item);
 const stored=storeInBackpack(actor,item.nome);
 if(!stored&&characterItems[item.nome]?.slot==='pack')actor.inventory.push(item.nome);
 else if(!stored){
   actor.credits=previousBalance;finishEdit();return false;
 }
 if(!saveBank()){
   actor.inventory.pop();actor.inventoryCells=previousCells;
   actor.credits=previousBalance;
   finishEdit();
   return false;
 }
 finishEdit();
 updateUI();
 return true;
}
function setCharacterMarketMode(mode){
 marketMode=mode;
 document.getElementById('marketStatus').textContent='';
 renderCharacterMarket();
}
function marketItemPrice(item){return cloudMarketPrices[item.id]?.buy??Number(item.preco);}
function marketResalePrice(name){
 const item=marketItems.find(entry=>entry.nome===name);
 const price=item?marketItemPrice(item):0;
 return price>=2?Math.floor(price*.75):0;
}
function sellCharacterMarketItem(index,name,actor=marketActor){
 if(guestPage&&!mesaPreviewActor&&!cloudPractice||!canShop(actor)||actor.inventory[index]!==name||
    [...equippedInventoryIndices(actor).values()].includes(index))return false;
 const price=marketResalePrice(name);
 if(price<=0)return false;
 const cells=actor.inventoryCells?.slice(),previousBalance=actor.credits;
 beginEdit();
 actor.inventory.splice(index,1);actor.inventoryCells?.splice(index,1);
 actor.credits+=price;
 if(!saveBank()){
  actor.inventory.splice(index,0,name);actor.inventoryCells=cells;actor.credits=previousBalance;
  finishEdit();return false;
 }
 finishEdit();updateUI();return true;
}
let cloudMarketTradePending=false;
async function handleCloudMarketTrade(actor,item,direction){
 if(cloudMarketTradePending)return;
 cloudMarketTradePending=true;
 renderCharacterMarket();
 const status=document.getElementById('marketStatus');
 status.textContent=sessionLabel('Salvando transação…','正在保存交易…');
 try{
  await tradeCloudMarketItem(actor,item,direction);
  status.textContent=direction===1?sessionLabel('Adicionado à mochila.','已放入背包。'):
   sessionLabel('Item vendido.','物品已售出。');
 }catch{
  status.textContent=sessionLabel('Transação não concluída. Confira a conexão, o saldo e o espaço na mochila.','交易未完成，请检查网络、余额与背包空间。');
 }finally{
  cloudMarketTradePending=false;
  renderCharacterMarket();
 }
}
function renderCharacterMarket(){
 const manage=canManageMarket();
 if(!manage&&!canShop(marketActor))return;
 const actor=marketActor;
 const search=document.getElementById('marketSearch').value.trim().toLocaleLowerCase(siteLanguage);
 document.getElementById('marketBalance').textContent=translateSiteText('Saldo')+' · '+creditLabel(actor?.credits);
 const root=document.getElementById('marketItems');
 const category=document.getElementById('marketCategory').value;
 document.getElementById('marketBuyMode').setAttribute('aria-pressed',String(marketMode==='buy'));
 document.getElementById('marketSellMode').setAttribute('aria-pressed',String(marketMode==='sell'));
 const sharedWallet=!mesaPreviewActor&&!cloudPractice&&cloudMarketWallets.has(actor?.id);
 const sharedUnavailable=guestPage&&cloudCampaignEnabled&&!mesaPreviewActor&&!cloudPractice&&!sharedWallet;
 if(mesaPreviewActor||cloudPractice)document.getElementById('marketStatus').textContent=
   sessionLabel('Prévia · o saldo e as compras são apenas de teste.','预览 · 余额和交易仅用于测试。');
 if(sharedUnavailable)document.getElementById('marketStatus').textContent=
   sessionLabel('O Mestre precisa publicar o mercado da campanha.','主持人需要发布战役商城。');
 if(marketMode==='sell'&&!manage){
   const equipped=new Set(equippedInventoryIndices(actor).values());
   const rows=actor.inventory.map((name,index)=>({name,index,price:marketResalePrice(name)}))
    .filter(({name,index,price})=>price>0&&(!category||marketItems.some(item=>item.nome===name&&item.categoria===category))&&!equipped.has(index)&&characterItemName(name).toLocaleLowerCase(siteLanguage).includes(search))
    .map(({name,index,price})=>{
     const row=document.createElement('div');row.className='market-item row';
     const label=document.createElement('span');label.textContent=characterItemName(name)+' · '+creditLabel(price);
     const button=characterActionButton('Vender',()=>{
      if(sharedWallet)return handleCloudMarketTrade(actor,marketItems.find(item=>item.nome===name),-1);
      if(!sellCharacterMarketItem(index,name))return;
      renderCharacterMarket();
      document.getElementById('marketStatus').textContent=sessionLabel('Item vendido.','物品已售出。');
     });
     button.disabled=sharedUnavailable||cloudMarketTradePending;
     row.append(label,button);return row;
    });
   root.replaceChildren(...rows);
   if(!rows.length)root.textContent=sessionLabel('Nenhum item disponível para venda.','没有可出售的物品。');
   return;
 }

 const matching=marketItems.filter(item=>(!category||item.categoria===category)&&
   [item.nome,marketDisplayName(item),item.categoria,translateSiteText(item.categoria)]
     .some(value=>value.toLocaleLowerCase(siteLanguage).includes(search))
 ).sort((a,b)=>marketDisplayName(a).localeCompare(marketDisplayName(b),siteLanguage));
 root.replaceChildren(...matching.map(item=>{
   const row=document.createElement('details');row.className='market-item';
   const summary=document.createElement('summary'),name=marketDisplayName(item);
   const price=marketItemPrice(item);
   const art=marketItemArtwork(item);
   if(manage){
    summary.draggable=true;
    summary.addEventListener('dragstart',event=>{
     marketDraggedItem=item;
     event.dataTransfer.setData('text/plain',name);
     event.dataTransfer.effectAllowed='copy';
    });
    summary.addEventListener('dragend',()=>{marketDraggedItem=null;});
   }
   summary.append(art,document.createTextNode(name+' · '+creditLabel(price)));
   const description=document.createElement('p');
   description.textContent=characterItemDetails(item.nome);
   const buy=characterActionButton('Comprar',()=>{
     if(sharedWallet)return handleCloudMarketTrade(actor,item,1);
     const purchased=buyCharacterMarketItem(item.id);
     document.getElementById('marketStatus').textContent=purchased===null?sessionLabel('Aguardando confirmação do Mestre…','等待主持人确认…'):purchased?
       translateSiteText('Adicionado à mochila')+' · '+name:translateSiteText('Compra não concluída');
     if(purchased){
       document.getElementById('marketBalance').textContent=translateSiteText('Saldo')+' · '+creditLabel(actor.credits);
       for(const button of root.querySelectorAll('button[data-price]'))button.disabled=Number(button.dataset.price)>actor.credits;
     }
   });
   buy.dataset.price=price;
   buy.disabled=manage||sharedUnavailable||cloudMarketTradePending||price>actor.credits;
   row.append(summary,description);
   if(!canManageMarket())row.append(buy);
   if(manage)row.append(characterActionButton('Editar produto',()=>openMarketItemEditor(item)));
   return row;
 }));
 if(!matching.length)root.textContent=translateSiteText('Nenhum item encontrado.');
}

let marketDraggedItem=null;
let editingMarketItem=null;

function marketDisplayName(item){
 return cloudMarketPrices[item.id]?.label||characterItemName(item.nome);
}

function marketItemArtwork(item){
 const art=document.createElement('span');art.className='market-art';
 const custom=cloudMarketPrices[item.id]?.image;
 if(custom){
  const image=document.createElement('img');image.alt='';image.src=custom;
  image.addEventListener('error',()=>art.replaceChildren(inventoryProductIcon(item.nome,item.id)),{once:true});
  art.append(image);
 }else art.append(inventoryProductIcon(item.nome,item.id));
 return art;
}

function openMarketItemEditor(item){
 if(!canManageMarket())return;
 const dialog=document.getElementById('marketItemEditor');
 const form=dialog.querySelector('form');
 editingMarketItem=item;
 form.elements.label.value=marketDisplayName(item);
 form.elements.image.value=cloudMarketPrices[item.id]?.image||'';
 form.elements.price.value=marketItemPrice(item);
 form.querySelector('output').textContent='';
 dialog.showModal();
}

async function saveMarketItemEditor(event){
 event.preventDefault();
 const form=event.currentTarget;
 const submit=form.querySelector('[type="submit"]');
 const {label,image,price}=form.elements;
 const buy=price.valueAsNumber;
 const title=label.value.trim();
 const artwork=image.value.trim();
 const status=form.querySelector('output');
 if(!title||!Number.isSafeInteger(buy)||buy<0)return;
 if(artwork&&!artwork.startsWith('https://')){
  status.textContent=sessionLabel('Use um endereço HTTPS para a imagem.','图片地址必须使用 HTTPS。');
  return;
 }
 submit.disabled=true;
 try{
  await editCloudMarketItem(editingMarketItem,{buy,label:title,image:artwork});
  form.closest('dialog').close();
 }catch{
  status.textContent=sessionLabel('Não foi possível salvar. Confira a publicação do mercado.','无法保存，请确认商城已经发布。');
 }finally{submit.disabled=false;}
}

async function dropMarketItem(event){
 if(!marketDraggedItem||!canManageMarket())return;
 event.preventDefault();
 const item=marketDraggedItem;
 marketDraggedItem=null;
 const rect=canvas.getBoundingClientRect();
 const {wx,wy}=screenToWorld(event.clientX-rect.left,event.clientY-rect.top);
 const target=state.entities.filter(actor=>actor.sceneId===state.activeSceneId&&actor.floor===state.currentFloor)
  .map(actor=>({actor,distance:Math.hypot(actor.x-wx,actor.y-wy)}))
  .filter(({actor,distance})=>distance<(actor.creature?Math.max(24,creatureMapWidth(actor)/2):30))
  .sort((a,b)=>a.distance-b.distance)[0]?.actor;
 const status=document.getElementById('marketStatus');
 if(!target){status.textContent=sessionLabel('Solte o item sobre um personagem.','请把物品放到角色身上。');return;}
 try{
  if(cloudMarketWallets.has(target.id))await giftCloudMarketItem(target,item);
  else{
   if(target.type==='pc'&&cloudKnownPositions.has(target.id))throw Error('market-unpublished');
   target.inventory??=[];
   const inventory=target.inventory.slice(),cells=target.inventoryCells?.slice();
   if(!storeInBackpack(target,item.nome))throw Error('inventory-full');
   if(!saveBank(true)){
    Object.assign(target,{inventory,inventoryCells:cells});
    throw Error('save-failed');
   }
   updateUI();
  }
  status.textContent=sessionLabel('Presente entregue a ','礼物已送给 ')+target.name+'.';
 }catch{
  status.textContent=sessionLabel('Não foi possível entregar. Confira o espaço na mochila e a publicação do mercado.','无法送达，请检查背包空间和商城发布状态。');
 }
}

const localRolls=[];
const localRollBus=typeof BroadcastChannel==='function'?new BroadcastChannel('mesa-estelar-2d-rolls'):null;
let cloudRollStop=null;
let rollListenAccount=null;
let rollCloudGeneration=0;

function rollSessionCode(){
 return (localStorage.getItem('mesa2d-roll-session')||'').trim().toLowerCase();
}

function showRollResults(){
 const root=document.getElementById('rollResults');
 const selected=getSelectedEntity();
 root.replaceChildren(...localRolls.filter(roll=>roll.session===rollSessionCode()&&
   (state.mode==='gm'||roll.actor===selected?.id)).sort((a,b)=>(a.time||0)-(b.time||0)).slice(-8).reverse().map(roll=>{
   const row=document.createElement('div');row.className='list-item';
   row.textContent=roll.name+' · '+mesaSkillLabel(roll.skill)+' · '+roll.roll+'/'+roll.target+
     ' · '+translateSiteText(roll.success?'Sucesso':'Falha');return row;
 }));
}

function receiveSkillRoll(roll){
 if(!roll||typeof roll.id!=='string'||typeof roll.name!=='string'||typeof roll.skill!=='string'||
    !Number.isInteger(roll.roll)||!Number.isFinite(roll.target)||localRolls.some(item=>item.id===roll.id))return;
 localRolls.push(roll);if(localRolls.length>100)localRolls.shift();
 if(typeof state!=='undefined'&&state)showRollResults();
}

if(localRollBus)localRollBus.onmessage=event=>receiveSkillRoll(event.data);

function setRollSession(value){
 localStorage.setItem('mesa2d-roll-session',value.trim().toLowerCase().slice(0,40));
 refreshRollSharing();showRollResults();
}

function skillMapNotice(message){
 const text=translateSiteText(message);
 document.getElementById('skillMapStatus').textContent=text;
 logEvent(text);
}

function rollShareStatus(message){
 document.getElementById('rollShareStatus').textContent=translateSiteText(message);
}

async function refreshRollSharing(){
 const session=rollSessionCode(),mode=state?.mode,cloud=mesaCloud;
 const user=cloud?.auth.currentUser;
 document.getElementById('rollSessionCode').value=session;
 const key=[mode,user?.uid,session].join('|');
 if(key===rollListenAccount)return;
 rollListenAccount=key;const generation=++rollCloudGeneration;
 cloudRollStop?.();cloudRollStop=null;
 if(!session||!user||mode==='architect'){
   rollShareStatus('Testes locais. Informe o mesmo código da sessão e entre na nuvem para compartilhar.');
   return;
 }
 if(mode!=='gm'){rollShareStatus('O mestre conectado com o mesmo código recebe os testes.');return;}
 try{
   const store=cloud.storeSdk;
   if(generation!==rollCloudGeneration)return;
   const feed=store.query(store.collection(cloud.db,'usuarios'),store.where('mesa2dRollFeed.session','==',session));
   cloudRollStop=store.onSnapshot(feed,snapshot=>{
     if(generation!==rollCloudGeneration)return;
     for(const doc of snapshot.docs)for(const roll of doc.data().mesa2dRollFeed?.rolls||[])receiveSkillRoll(roll);
     if(generation===rollCloudGeneration)rollShareStatus('Sessão conectada.');
   },()=>{if(generation===rollCloudGeneration)rollShareStatus('Não foi possível receber os testes. Verifique se a conta tem acesso de mestre.');});
 }catch{
   if(generation===rollCloudGeneration)rollShareStatus('Não foi possível receber os testes da nuvem.');
 }
}

async function publishSkillRoll(ent,skill,roll,target){
 const record={id:crypto.randomUUID(),actor:ent.id,name:ent.name,skill:skill.name,roll,target,
   success:roll<=target,session:rollSessionCode(),time:Date.now()};
 if(cloudPractice){receiveSkillRoll({...record,practice:true});return;}
 receiveSkillRoll(record);localRollBus?.postMessage(record);
 const cloud=mesaCloud,user=cloud?.auth.currentUser;
 if(!record.session||!user)return;
 try{
   const store=cloud.storeSdk,ref=store.doc(cloud.db,'usuarios',user.uid);
   await store.runTransaction(cloud.db,async transaction=>{
     const snapshot=await transaction.get(ref),prior=snapshot.data()?.mesa2dRollFeed;
     if(!snapshot.exists())throw Error('Missing profile');
     const rolls=prior?.session===record.session&&Array.isArray(prior.rolls)?prior.rolls.slice(-19):[];
     transaction.update(ref,{mesa2dRollFeed:{session:record.session,rolls:[...rolls,record]}});
   });
 }catch{rollShareStatus('O teste ficou local. A nuvem não confirmou o envio.');}
}
