const mesaCreatureProfiles={
 macaco_de_calico:{
  species:['Primata de Calico','卡利科灵长类'],form:'humanoid',color:'#776858',attitude:'Neutro'
 },
 predador_de_nevoa:{
  species:['Fera da névoa','雾生兽'],attitude:'Hostil',form:'mist',color:'#526a7b',
  description:['Quadrúpede de dorso arqueado, olhos turquesa e cauda longa. Rasteja rente ao solo e espreita na neblina antes da emboscada.',
   '弓背、长尾的四足生物，眼睛泛着青光。它贴地潜行，在雾里等待伏击时机。']
 },
 cao_de_sucata:{
  species:['Autômato quadrúpede','四足机械兽'],attitude:'Neutro',organic:false,
  description:['Carcaça remendada com placas de sucata e um visor de luz fria. Vigia o entorno e reage quando provocado.',
   '废金属拼成的四足机械兽，装有冷光面罩。它会巡视周围，受到挑衅时才会回击。']
 },
 predador_couracado:{
  species:['Réptil couraçado','甲背爬兽'],attitude:'Neutro',
  description:['Réptil robusto com placas sobre o dorso. Faminto, prefere presas pequenas ou um alvo isolado.',
   '背部长着厚甲的健壮爬兽。饥饿时偏好小型猎物或落单目标。']
 },
 vigia_das_ruinas:{
  species:['Réptil das ruínas','遗迹爬兽'],form:'reptile',attitude:'Neutro',
  description:['Réptil de cauda achatada, com uma crista de bronze oxidado e fendas luminosas junto ao pescoço.',
   '尾巴扁平的爬兽，颈部裂隙发光，背上竖着氧化青铜色的脊冠。']
 },
 rato_gigante_de_esgoto:{
  species:['Roedor gigante','巨型啮齿兽'],attitude:'Neutro',
  description:['Roedor de cauda comprida e olhos atentos. Procura comida fácil e evita grupos.',
   '长尾、警觉的大型啮齿兽，喜欢容易取得的食物，会避开人群。']
 },
 cila:{
  species:['Criatura tentacular','多触须生物'],attitude:'Hostil',
  description:['Um corpo central cercado de seis tentáculos extensíveis, cada um terminado numa boca capaz de morder.',
   '中央躯体伸出六条可以拉长的触手，每条末端都有一张能咬住猎物的嘴。']
 }
};
const creatureFormSpecies={
 mist:['Fera da névoa','雾生兽'],beast:['Fera','野兽'],insect:['Artrópode','节肢生物'],
 slime:['Organismo amorfo','无定形生物'],swarm:['Enxame','群生生物'],serpent:['Serpentiforme','蛇形生物'],
 reptile:['Réptil','爬行生物'],winged:['Criatura alada','有翼生物'],rock:['Criatura mineral','矿质生物'],
 humanoid:['Criatura humanoide','类人生物']
};

function trumpetDragonVariant(key){
 const match=/^dragao_trombeta_(alado|corredor)(?:_(domesticado|selvagem))?(?:_\d+)?$/.exec(key);
 return match?{winged:match[1]==='alado',tame:match[2]==='domesticado'}:null;
}

function mesaCreatureSpecies(ent){
 const variant=trumpetDragonVariant(creatureArtKey(ent));
 if(variant)return variant.winged?sessionLabel('Dragão-trombeta alado','有翼号角龙'):sessionLabel('Dragão-trombeta corredor','无翼号角龙');
 const names=mesaCreatureProfiles[creatureArtKey(ent)]?.species;
 if(names)return sessionLabel(...names);
 const saved=ent.species;
 if(saved&&!/^human[oa]?$/i.test(saved.trim()))return saved;
 return sessionLabel(...(creatureFormSpecies[ent.creature?.form]||creatureFormSpecies.beast));
}

function mesaCreatureDescription(ent){
 const profile=mesaCreatureProfiles[creatureArtKey(ent)];
 const source=ent.mesaSourceSheet;
 const trumpet=trumpetDragonVariant(creatureArtKey(ent));
 const description=trumpet?sessionLabel(
  'Dragão quadrúpede de cauda longa. Sob os chifres, seis lóbulos flexíveis se fecham num focinho estreito e se abrem como uma trombeta.',
  '长尾四足龙。龙角下方的六片柔软触瓣收拢时形成窄吻，张开时像一只号角。'):profile?.description?sessionLabel(...profile.description):
  (typeof source?.descricao==='string'&&source.descricao.trim())||
  (typeof source?.descricaoTexto==='string'&&source.descricaoTexto.trim())||'';
 const behavior=ent.attitude==='Hostil'?sessionLabel('Ataca jogadores próximos quando está solta.','未被接管时会主动攻击附近的玩家。'):
  ent.attitude==='Neutro'&&creatureIsOrganic(ent)?sessionLabel('Quando faminta, busca frutos, animais ou alvos isolados.','饥饿时会寻找水果、动物或落单的目标。'):
  sessionLabel('Não caça jogadores. Pode reagir se for provocada.','不会主动猎杀玩家，受到挑衅时可能反击。');
 return [description,behavior].filter(Boolean).join(' ');
}

// Silhuetas originais, compartilhadas pelo mapa e pelo retrato do Mestre.
function mesaCreatureDesign(sheet,seed){
 const name=String(sheet.nome).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const species=String(sheet.especie||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const text=name+' '+species;
 const profile=mesaCreatureProfiles[name.replace(/[^a-z0-9]+/g,'_')];
 const form=profile?.form||(/enxame/.test(text)?'swarm':/limo|amorfo/.test(text)?'slime':
   /serpente|serpentiforme/.test(text)?'serpent':/macaco|carnical|parasitado|sentinela|pustulento/.test(text)?'humanoid':
   /mariposa|vespa|alado|pterodatil|galinha/.test(text)?'winged':
   /inset|artr|carrapato|hexapode|carapaca/.test(text)?'insect':
   /cila|litofilo/.test(text)?'rock':/dragao|trombet|lagarto|reptil/.test(text)?'reptile':'beast');
 const scale={'Minúsculo':.65,Pequeno:.82,Grande:1.16,Enorme:1.28,'Titânico':1.4}[sheet.tamanho]||1;
 const palette=['#6c825e','#587b87','#896b5b','#82748d','#a18452','#587268'];
 return {form,scale,seed,color:profile?.color||palette[seed%palette.length]};
}
function drawGroundCreatureProfile(g,{form,color,key,seed},trumpet,stride,time,west,attacking){
 const insect=form==='insect'||form==='winged'&&!trumpet;
 const winged=trumpet?trumpet.winged:form==='winged';
 const armored=!trumpet&&/lagarto_de_galeria|predador_couracado/.test(key);
 const howler=key==='besta_ululante';
 const skin=howler?'#6d657c':trumpet?(trumpet.tame?'#6d936d':'#826b56'):color;
 const shadow=shadeAvatarColor(skin,0,.34),light=shadeAvatarColor(skin,255,.38);
 const sway=time===null?0:Math.sin(time/340+seed%13);
 const line=(ink,width,points)=>{
   g.beginPath();g.moveTo(...points[0]);
   for(const point of points.slice(1))g.lineTo(...point);
   g.strokeStyle=ink;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.stroke();
 };
 g.save();
 if(west)g.scale(-1,1);
 if(form==='mist'){
   const haze=g.createRadialGradient(-5,9,2,-5,9,24);
   haze.addColorStop(0,'#83b8c650');haze.addColorStop(1,'#83b8c600');
   g.fillStyle=haze;g.fillRect(-29,-15,48,48);
 }
 const finishShape=(tint,outline,width=1)=>{
   g.closePath();
   avatarShading(g,tint,-40,-25,75,48);
   g.strokeStyle=outline;g.lineWidth=width;g.stroke();
 };
 const hips=insect?[-10,-3,5]:[-10,7];
 const legs=far=>{
   hips.forEach((x,index)=>{
     const walk=stride*(index%2?1:-1)*(far?-1:1);
     const foot=x+walk+(far?2:0);
     const sole=far?9:13;
     const joint=x+(index===0?-4:index===1&&insect?0:4);
     g.beginPath();g.moveTo(x-3,-2);
     g.quadraticCurveTo(joint-3,sole-8,foot-3,sole-2);
     g.quadraticCurveTo(foot-4,sole+1,foot+3,sole);
     g.quadraticCurveTo(foot+5,sole-1,joint+2,sole-7);
     g.quadraticCurveTo(x+5,0,x+3,-2);
     finishShape(far?shadow:skin,shadow,.8);
     if(!far)line(light,.65,[[foot,sole-.8],[foot+3,sole-.8]]);
   });
 };
 const wing=far=>{
   const folded=trumpet&&!trumpet.flying;
   const tip=folded?-12:-20+sway*(far?2:3);
   const membrane=trumpet?(trumpet.tame?'#94a77e':'#aa7868'):'#83a6a6';
   if(folded){
     avatarShape(g,far?shadeAvatarColor(membrane,0,.28):membrane,[[3,-5],[-5,-10],[-19,tip],[-15,-6],[-19,-3],[-9,-3],[-8,0]]);
     return;
   }
   avatarShape(g,far?shadeAvatarColor(membrane,0,.28):membrane,
    [[1,-3],[-8,-11],[-24,tip],[-20,-9],[-15,-12],[-11,0],[-6,-5],[0,1]]);
   if(!far)line(shadow,1,[[1,-3],[-8,-10],[-24,tip]]);
 };
 legs(true);
 if(winged)wing(true);
 legs(false);
 // A própria silhueta une o pescoço, o tronco e a cauda. Os detalhes ficam dentro dela.
 g.beginPath();g.moveTo(-12,1);
 if(insect){
   g.bezierCurveTo(-24,0,-21,-10,-11,-10);
   g.bezierCurveTo(-5,-11,0,-10,5,-7);
 }else{
   const tipX=howler?-36:-30,tipY=3+sway*2;
   g.bezierCurveTo(-20,5,tipX+4,tipY+4,tipX,tipY);
   g.bezierCurveTo(tipX+8,tipY+1,-19,0,-13,-4);
   g.bezierCurveTo(-9,form==='mist'?-13:-10,-2,armored?-13:-10,5,-6);
 }
 if(trumpet){
   g.bezierCurveTo(9,-8,8,-17,15,-16);
   g.quadraticCurveTo(21,-16,21,-9);
   g.quadraticCurveTo(20,-5,15,-4);
 }else{
   g.bezierCurveTo(9,-9,14,-12,17,-8);
   g.quadraticCurveTo(21,-6,22,-3);
   g.quadraticCurveTo(22,2,15,2);
 }
 g.bezierCurveTo(10,3,11,8,1,7);
 g.quadraticCurveTo(-7,8,-13,5);
 g.quadraticCurveTo(-17,4,-12,1);
 finishShape(skin,shadeAvatarColor(skin,0,.58),1.05);
 line(light,.75,[[-13,-3],[-8,-6],[-2,-7],[4,-5]]);
 if(armored||insect){
   const plates=insect?[-15,-11,-7,-3,1]:[-10,-6,-2,2];
   for(const x of plates){
     g.beginPath();g.moveTo(x,-7);
     g.quadraticCurveTo(x+5,-5,x+2,2);
     g.strokeStyle=shadow;g.lineWidth=.85;g.stroke();
     line(light,.65,[[x+1,-6],[x+2,-4]]);
   }
 }else if(trumpet){
   for(const [x,y] of [[-9,-3],[-5,-4],[-1,-3],[-7,0],[-3,0],[2,-1]])line(shadow,1,[[x,y],[x+.8,y+.4]]);
 }else if(form==='mist'){
   line(light,.7,[[7,-5],[10,-9],[12,-7]]);
   line('#9affed85',.8,[[-10,-2],[-6,-4],[-2,-4]]);
 }
 if(winged)wing(false);
 if(trumpet){
   if(howler){
     for(const x of [-9,-5,-1,3])avatarShape(g,shadow,[[x-2,-6],[x,-13],[x+2,-6]]);
     line(light,1,[[7,-7],[11,-12],[14,-13]]);
   }else avatarShape(g,light,[[12,-12],[12,-20],[15,-16],[16,-13]]);
   if(trumpet.tame){
     line('#604933',2.3,[[8,-7],[14,-4]]);
     line('#efce8a',1,[[10,-6],[11.5,-5]]);
   }
   line('#ffcc87',1.5,[[16,-12],[17.5,-12]]);
   const opening=attacking?1:time===null?.14:.12+.88*Math.pow((1+Math.sin(time/660+seed%13))/2,4);
   const radius=1.6+opening*2.4,length=3+opening*4;
   g.save();g.translate(20,-9);g.scale(.72,1);
   g.beginPath();g.arc(0,0,radius,0,Math.PI*2);g.fillStyle='#30232e';g.fill();
   for(let i=0;i<6;i++){
     g.save();g.rotate(i*Math.PI/3);
     avatarShape(g,trumpet.tame?'#946975':'#a45e64',
      [[-1.15,radius-.4],[-1.55,radius+length*.48],[opening*.9,radius+length],[1.6,radius+length*.56],[1.15,radius-.4]]);
     g.restore();
   }
   g.restore();
 }else{
   line(form==='mist'?'#9affed':'#ffcc87',1.6,[[15,-5],[17,-5]]);
   if(insect){
     line(shadow,1.1,[[14,-8],[17,-12],[21,-13]]);
     line(light,.8,[[18,-6],[21,-9],[24,-9]]);
   }else line(shadow,.85,[[15,-1],[19,-1],[21,-2]]);
 }
 g.restore();
}

function creatureIndividualSeed(id){
 return Array.from(id).reduce((seed,char)=>(Math.imul(seed,31)+char.codePointAt(0))>>>0,0);
}

function drawCalicoPrimate(g,color,seed,stride,rear,sex){
 const shadow=shadeAvatarColor(color,0,.34);
 const fur=shadeAvatarColor(color,255,.23);
 const elder=(seed>>>8)%5===0;
 const muzzle=shadeAvatarColor(color,255,elder?.68:.44);
 const width=(sex==='Feminino'?.97:1)+((seed>>>16)%5-2)*.035;
 g.scale(width,1);
 const limb=(points,thickness)=>{
   g.beginPath();g.moveTo(...points[0]);
   g.quadraticCurveTo(...points[1],...points[2]);
   g.lineCap='round';g.lineWidth=thickness+1;g.strokeStyle=shadow;g.stroke();
   g.lineWidth=thickness;g.strokeStyle=color;g.stroke();
 };
 const oval=(x,y,rx,ry,tint)=>{
   g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);
   avatarShading(g,tint,x-rx,y-ry,rx*2,ry*2);
   g.strokeStyle=shadow;g.lineWidth=.75;g.stroke();
 };
 for(const side of [-1,1]){
   const swing=side*stride;
   limb([[side*5,4],[side*6,10],[side*8,16+swing]],5);
   limb([[side*6,0],[side*10,3],[side*11,11+swing*.55]],4);
   limb([[side*7,-6],[side*16,-3],[side*17,7-swing*.55]],5);
 }
 oval(0,0,8.8,10,color);
 oval(0,rear?-2:0,rear?5.4:4.8,6.2,fur);
 for(const side of [-1,1])oval(side*5.7,-11,2,2.6,color);
 oval(0,-11,6.7,6.1,elder?shadeAvatarColor(color,255,.24):color);
 if(!rear){
   oval(0,-9.2,4.8,3.3,muzzle);
   for(const side of [-1,1]){
     oval(side*2.45,-11.4,1,.85,'#d8b978');
     g.fillStyle='#272724';g.fillRect(side*2.45-.28,-11.9,.56,.95);
   }
   g.fillStyle=shadow;g.fillRect(-1,-8.9,2,.8);
 }
}

function drawMesaHorror(g,key,stride,rear,attacking){
 const swollen=key==='inchado_pustulento';
 const dominant=key==='carnical_dominante';
 const skin=swollen?'#77754d':dominant?'#805a55':'#76645e';
 const dark=shadeAvatarColor(skin,0,.43);
 const bright=shadeAvatarColor(skin,255,.32);
 const contour=(color,path)=>{
   g.beginPath();path();g.closePath();
   avatarShading(g,color,-28,-27,56,54);
   g.strokeStyle=dark;g.lineWidth=.85;g.stroke();
 };
 const mark=(x,y,rx,ry,color)=>{
   g.beginPath();g.ellipse(x,y,rx,ry,-.16,0,Math.PI*2);g.fillStyle=color;g.fill();
 };
 const vein=(points,color,width)=>{
   g.beginPath();g.moveTo(...points[0]);
   if(points.length===3)g.quadraticCurveTo(...points[1],...points[2]);
   else g.lineTo(...points[1]);
   g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.stroke();
 };
 const reach=attacking?4:0;
 const leftFoot=17+stride,rightFoot=17-stride;
 const crown=dominant?-23:swollen?-11:-17;
 if(dominant){
   contour(skin,()=>{
     g.moveTo(-4,-17);g.quadraticCurveTo(-4,-24,2,-24);
     g.quadraticCurveTo(7,-24,7,-17);
     g.bezierCurveTo(13,-18,18,-12,18,-7);
     g.lineTo(22,7+reach);g.quadraticCurveTo(22,11+reach,17,11+reach);
     g.lineTo(12,1);g.lineTo(8,6);
     g.lineTo(11,rightFoot);g.lineTo(4,rightFoot+1);
     g.lineTo(0,9);g.lineTo(-7,leftFoot);g.lineTo(-14,leftFoot);
     g.quadraticCurveTo(-11,9,-8,4);
     g.lineTo(-13,0);g.lineTo(-17,10+reach);
     g.quadraticCurveTo(-21,12+reach,-22,8+reach);
     g.lineTo(-18,-8);g.quadraticCurveTo(-14,-18,-4,-17);
   });
 }else if(swollen){
   contour(skin,()=>{
     g.moveTo(-6,-10);g.quadraticCurveTo(-3,-16,4,-12);
     g.quadraticCurveTo(9,-15,14,-8);
     g.quadraticCurveTo(20,-1,16,8+reach);
     g.quadraticCurveTo(14,12+reach,10,10);
     g.lineTo(10,rightFoot-1);g.quadraticCurveTo(6,rightFoot+1,2,rightFoot-1);
     g.lineTo(1,12);g.lineTo(-4,12);g.lineTo(-6,leftFoot);g.lineTo(-13,leftFoot);
     g.quadraticCurveTo(-12,11,-11,8);
     g.quadraticCurveTo(-18,8+reach,-17,0);
     g.quadraticCurveTo(-17,-8,-6,-10);
   });
 }else{
   contour(skin,()=>{
     g.moveTo(-9,-15);g.quadraticCurveTo(-9,-22,-3,-21);
     g.quadraticCurveTo(2,-20,2,-14);
     g.quadraticCurveTo(11,-15,12,-8);
     g.lineTo(17,5+reach);g.quadraticCurveTo(16,10+reach,12,8+reach);
     g.lineTo(7,-1);g.lineTo(4,5);g.lineTo(8,rightFoot+1);g.lineTo(2,rightFoot+1);
     g.lineTo(-2,7);g.lineTo(-5,leftFoot);g.lineTo(-11,leftFoot);
     g.lineTo(-6,4);g.lineTo(-8,-3);g.lineTo(-14,9);
     g.quadraticCurveTo(-18,10,-17,6);g.lineTo(-13,-8);
     g.quadraticCurveTo(-12,-12,-9,-15);
   });
 }
 if(swollen){
   for(const [x,y,r] of [[-8,-7,4.5],[8,-5,4],[-6,3,3.5],[4,2,5],[1,7,2.1],[-1,-6,2.6]]){
     mark(rear?-x:x,y,r,r*.77,'#57432e');
     mark((rear?-x:x)-.5,y-.7,r*.72,r*.55,'#a29959');
     mark((rear?-x:x)-1,y-1.2,r*.29,r*.24,'#c8b97c');
   }
 }else if(dominant){
   for(const side of [-1,1]){
     vein([[side*4,-12],[side*11,-17],[side*13,-15]],bright,1.5);
     for(let i=0;i<3;i++)vein([[side*(17+i),8+reach],[side*(19+i),13+reach]],'#d0b89b',.9);
   }
   vein([[-6,-5],[0,-1],[6,-6]],dark,1.1);
 }else{
   const side=rear?-1:1;
   for(const offset of [-2,0,2]){
     const points=[[side*2,-9],[side*(11+offset),-20],[side*(12+offset),-14+offset]];
     vein(points,dark,2.6);
     vein(points,'#986654',1.4);
   }
   vein([[-7,-5],[-2,4],[3,4]],'#a39672',1.25);
 }
 if(rear){
   vein([[0,crown+5],[-3,-2],[0,6]],dark,1.0);
 }else{
   const eyeY=crown+1, faceX=dominant?2:swollen?-.5:-5;
   mark(faceX-2.1,eyeY,1.35,.7,dominant?'#eebd65':'#d1c8ac');
   if(dominant||swollen)mark(faceX+2.1,eyeY+.2,1.3,.65,dominant?'#eebd65':'#d1c8ac');
   mark(faceX,eyeY+3.7,dominant?3.5:2.6,attacking?2.3:1.25,'#372c2a');
   if(dominant)for(const x of [-1.2,.5,2.1])mark(faceX+x,eyeY+3.4,.43,.7,'#dbc0a5');
 }
}

function drawImperialSentinel(stride,rear,plate,limb,detail){
 const armor='#c3cdce',steel='#657b88',frame='#34434c';
 for(const side of [-1,1]){
   const foot=17+stride*side;
   const mirror=points=>points.map(([x,y])=>[x*side,y]);
   limb(mirror([[5,3],[10,9],[10,foot]]),5);
   plate(mirror([[4,4],[11,4],[13,9],[9,13],[6,10]]),armor);
   plate(mirror([[8,10],[12,9],[12,foot],[15,foot+2],[7,foot+2]]),steel);
   limb(mirror([[10,-8],[17,-4],[20,8]]),5);
   plate(mirror([[5,-15],[12,-16],[17,-12],[18,-7],[11,-5],[6,-8]]),armor);
   plate(mirror([[15,-4],[20,-5],[23,4],[19,7],[17,4]]),steel);
   detail(frame,1.25,mirror([[17,7],[18,11],[20,10]]));
   detail(frame,1.25,mirror([[21,6],[23,9],[22,11]]));
 }
 plate([[-9,-12],[9,-12],[12,-6],[8,3],[4,7],[-4,7],[-8,3],[-12,-6]],frame);
 plate([[-8,-11],[8,-11],[9,-6],[6,1],[0,3],[-6,1],[-9,-6]],armor);
 if(rear){
   plate([[-4,-10],[4,-10],[5,-3],[2,1],[-2,1],[-5,-3]],steel);
   detail('#a35e50',1.1,[[0,-9],[0,-3]]);
 }else{
   detail(steel,1.2,[[-7,-5],[-3,-2],[3,-2],[7,-5]]);
 }
 plate([[-5,-16],[-3,-21],[3,-21],[5,-16],[4,-12],[0,-9],[-4,-12]],armor);
 if(!rear){
   plate([[-3.8,-16],[3.8,-16],[2.5,-12],[0,-11],[-2.5,-12]],frame);
   detail('#91dce8',1,[[-2.6,-15],[0,-14],[2.6,-15]]);
 }
}

const mesaFieldSpecies={
 insetoide_predador:'mantis',escavador_de_carapaca:'digger',predador_de_vespera:'wasp',
 mariposa_cinza_de_calico:'moth',montariapterodatil:'pterosaur',montaria_pterodatil:'pterosaur'
};

function drawGalleryLizard(g,stride,time,west,attacking){
 const sway=time===null?0:Math.sin(time/330);
 const stretch=attacking?3:0;
 const belly=g.createLinearGradient(0,-10,0,10);
 belly.addColorStop(0,'#a1a27b');belly.addColorStop(.58,'#687b67');belly.addColorStop(1,'#495b51');
 const shape=(color,path)=>{
   g.beginPath();path();g.closePath();g.fillStyle=color;g.fill();
   g.strokeStyle='#303932';g.lineJoin='round';g.lineWidth=1;g.stroke();
 };
 g.save();
 if(west)g.scale(-1,1);
 for(const far of [true,false]){
   for(const front of [true,false]){
     const root=front?10:-13;
     const x=root+(front?4:-5)+stride*(front===far?1:-1);
     const y=far?-8:10;
     shape(far?'#485d50':'#718368',()=>{
       g.moveTo(root,-1);g.quadraticCurveTo(x-4,y*.2,x-2,y*.76);
       g.lineTo(x-4,y);g.lineTo(x+3,y);g.quadraticCurveTo(x+4,y*.7,x+2,y*.48);
       g.quadraticCurveTo(root+4,1,root+3,-2);
     });
     if(!far){
       g.fillStyle='#c9bd8e';
       for(let i=-2;i<=2;i+=2)g.fillRect(x+i,y-.1,1,1.4);
     }
   }
   if(!far)break;
   shape(belly,()=>{
     g.moveTo(-38,3+sway);
     g.bezierCurveTo(-28,10,-23,-3,-15,-6);
     g.quadraticCurveTo(-4,-10,9,-5);
     g.lineTo(13,-7);g.quadraticCurveTo(20,-10,25+stretch,-6);
     g.lineTo(29+stretch,-4);g.quadraticCurveTo(30+stretch,1,24+stretch,2);
     g.quadraticCurveTo(18+stretch,4,12,2);
     g.quadraticCurveTo(5,7,-9,5);
     g.quadraticCurveTo(-16,3,-21,5);g.quadraticCurveTo(-32,12,-38,3+sway);
   });
   for(const [x,y] of [[-27,4],[-22,1],[-16,-3],[-10,-5],[-4,-6],[3,-5]]){
     g.strokeStyle='#405d52';g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+2,y+2,x+1,y+5);g.stroke();
   }
   for(const [x,y] of [[-14,-2],[-9,1],[-5,-2],[-2,2],[4,-1],[8,0],[17,-5]]){
     g.fillStyle='#c4b887';g.fillRect(x,y,1.6,1.15);
   }
   g.beginPath();g.fillStyle='#dfb968';g.ellipse(21+stretch,-5.1,2,1.45,0,0,Math.PI*2);g.fill();
   g.fillStyle='#2d3331';g.fillRect(20.7+stretch,-6,.65,1.8);
   g.strokeStyle='#3f4538';g.lineWidth=.85;g.beginPath();g.moveTo(21+stretch,.2);g.lineTo(28+stretch,-.65);g.stroke();
 }
 g.restore();
}

function drawMesaFieldSpecies(g,kind,stride,time,west,attacking,flying){
 const flap=time===null?0:Math.sin(time/115)*3;
 const jaw=attacking?3:0;
 const outline='#28343a';
 const line=(color,width,points)=>{
   g.beginPath();g.moveTo(...points[0]);
   for(const point of points.slice(1))g.lineTo(...point);
   g.lineJoin='round';g.lineCap='round';g.strokeStyle=color;g.lineWidth=width;g.stroke();
 };
 const body=(ink,path)=>{
   g.beginPath();path();g.closePath();
   avatarShading(g,ink,-37,-32,74,65);
   g.lineWidth=1;g.strokeStyle=outline;g.stroke();
 };
 const spot=(ink,x,y,rx,ry,angle=0)=>{
   g.beginPath();g.ellipse(x,y,rx,ry,angle,0,2*Math.PI);g.fillStyle=ink;g.fill();
 };
 g.save();
 if(west)g.scale(-1,1);
 if(kind==='moth'){
   for(const side of [-1,1]){
     g.save();g.scale(side,1);
     body('#666b7b',()=>{
       g.moveTo(1,0);
       g.bezierCurveTo(10,-5,21,-4-flap,23,2-flap);
       g.quadraticCurveTo(27,8,21,12);g.quadraticCurveTo(19,16,15,13);
       g.quadraticCurveTo(9,16,6,10);g.quadraticCurveTo(3,6,1,0);
     });
     const dust=g.createLinearGradient(4,0,29,-16-flap);
     dust.addColorStop(0,'#565e70');dust.addColorStop(.55,'#a3adba');dust.addColorStop(1,'#c9c8cb');
     body(dust,()=>{
       g.moveTo(2,2);g.bezierCurveTo(7,-8,14,-14-flap,27,-17-flap);
       g.quadraticCurveTo(33,-18-flap,32,-13-flap);
       g.quadraticCurveTo(28,-9-flap,27,-5-flap*.5);
       g.quadraticCurveTo(24,0,21,1);g.quadraticCurveTo(20,4,16,3);
       g.quadraticCurveTo(11,7,2,2);
     });
     line('#525669',1.1,[[5,0],[11,-4],[15,-4],[20,-9-flap*.6],[26,-9-flap],[30,-14-flap]]);
     line('#d9d3c9',.8,[[9,2],[15,-1],[19,-1],[24,-5-flap*.5]]);
     spot('#444658',21,-7-flap*.55,4.7,3.2,-.57);
     spot('#afb8bd',21,-7-flap*.55,2.9,1.9,-.57);
     spot('#38364b',21,-7-flap*.55,1.35,1.25);
     spot('#d2b79c',17,7,2.7,1.8,-.5);
     line('#a6a8ab',.8,[[1,-6],[4,-11],[8,-15],[11,-15]]);
     line('#a6a8ab',.7,[[6,-12],[9,-12]]);
     g.restore();
   }
   body('#565768',()=>{g.moveTo(-3,-5);g.quadraticCurveTo(0,-10,3,-5);g.quadraticCurveTo(5,4,0,12);g.quadraticCurveTo(-5,4,-3,-5);});
   spot('#bdb8bc',0,-4,2.7,3);
   for(const y of [1,4,7])line('#9a9ba9',.7,[[-1.5,y],[0,y+.6],[1.5,y]]);
 }else if(kind==='pterosaur'){
   for(const side of [-1,1]){
     g.save();g.scale(side,1);
     const tipX=flying?35:16,tipY=flying?4+flap:13;
     const wing=g.createLinearGradient(3,4,tipX,tipY);
     wing.addColorStop(0,'#526a69');wing.addColorStop(1,side===1?'#b4ad87':'#87917b');
     body(wing,()=>{
       g.moveTo(2,0);g.quadraticCurveTo(10,-7,16,flying?-11+flap:-5);
       g.quadraticCurveTo(tipX-5,flying?-8+flap:1,tipX,tipY);
       g.quadraticCurveTo(tipX-9,tipY-3,Math.max(9,tipX-15),13);
       g.quadraticCurveTo(8,9,3,8);
     });
     line('#486764',1,[[3,3],[16,flying?-11+flap:-5],[tipX,tipY]]);
     line('#d4c5a0',.65,[[7,4],[14,flying?-5+flap:-1],[tipX-4,tipY-1]]);
     g.restore();
   }
   body('#58817b',()=>{
     g.moveTo(1,15);g.quadraticCurveTo(-6,9,-5,3);
     g.quadraticCurveTo(-6,-5,-1,-8);
     g.lineTo(-12,-18);g.lineTo(-1,-15);g.quadraticCurveTo(4,-16,7,-14);
     g.lineTo(17+jaw,-9);g.lineTo(7,-9);
     g.quadraticCurveTo(4,-5,5,4);g.quadraticCurveTo(5,10,1,15);
   });
   avatarShape(g,'#cf8e64',[[-11,-18],[-2,-16],[2,-13],[-3,-14]]);
   line('#36544d',.8,[[6,-11],[12+jaw,-9.8]]);
   spot('#f7ca81',4,-12.8,1.1,.85);
   avatarShape(g,'#65483a',[[-5,1],[-2,-2],[4,-1],[6,4],[3,7],[-4,6]]);
   line('#c49b62',1.1,[[-4,2],[0,1],[4,2]]);
   line('#ac885b',.85,[[-2,7],[0,8],[2,7]]);
 }else if(kind==='wasp'){
   const amber=g.createLinearGradient(-16,-10,-10,10);
   amber.addColorStop(0,'#edbd69');amber.addColorStop(.58,'#bc8438');amber.addColorStop(1,'#735238');
   const wing=(far)=>{
     const offset=flying?flap*(far?.55:1):3;
     const tipX=flying?(far?-20:-28):-23;
     const tipY=flying?(far?-17:-20)+offset:-6;
     body(far?'#698f8e':'#afc7bc',()=>{
       g.moveTo(2,-3);g.quadraticCurveTo(-7,tipY-2,tipX,tipY);
       g.quadraticCurveTo(tipX-5,tipY+5,-14,tipY+8);
       g.quadraticCurveTo(-7,tipY+8,2,-3);
     });
     line('#708e85',.75,[[0,-3],[-9,tipY+5],[tipX,tipY+1]]);
   };
   wing(true);
   for(const [i,x] of [-2,3,7].entries()){
     const foot=x-5+i*4+(flying?0:stride*(i%2?1:-1));
     line('#423c34',1.45,[[x,2],[x-1,flying?6:8],[foot,flying?7:11]]);
   }
   avatarShape(g,'#493b36',[[-20,1],[-29,3],[-34,7+jaw],[-26,5],[-20,6]]);
   body(amber,()=>{
     g.moveTo(-6,-.5);g.quadraticCurveTo(-13,-11,-23,-5);
     g.quadraticCurveTo(-29,-1,-28,4);
     g.quadraticCurveTo(-22,9,-15,6);
     g.quadraticCurveTo(-11,4,-6,-.5);
   });
   for(const [x,y] of [[-24,-4],[-19,-6],[-14,-5]])line('#644639',2.1,[[x,y],[x-2,y+4],[x-1,y+8]]);
   line('#5d4938',2.1,[[-8,1],[-2,.5],[1,0]]);
   body('#886c48',()=>g.ellipse(4,-1,6,4.8,-.28,0,Math.PI*2));
   wing(false);
   body('#6e523e',()=>{
     g.moveTo(8,-5);g.quadraticCurveTo(14,-7,17,-3);g.lineTo(17,0);
     g.quadraticCurveTo(12,5,8,1);
   });
   spot('#f6ce7a',13,-2.8,2.3,1.7,-.4);
   spot('#55392f',13.8,-3,.8,1.25,-.4);
   line('#534037',.95,[[14,-5],[18,-11],[23,-11]]);
   line('#b38d62',.85,[[15,1],[19,1.5],[21,.3]]);
 }else if(kind==='digger'){
   const shell=g.createLinearGradient(0,-19,0,9);
   shell.addColorStop(0,'#c8ad79');shell.addColorStop(.55,'#8a7557');shell.addColorStop(1,'#564940');
   for(const [i,x] of [-17,-10,-2].entries()){
     const foot=x+stride*(i%2?1:-1);
     line('#443d38',3.4,[[x,-1],[x-4,5],[foot,10],[foot+3,10]]);
   }
   body(shell,()=>{
     g.moveTo(-24,3);g.bezierCurveTo(-27,-6,-18,-17,-11,-17);
     g.quadraticCurveTo(2,-20,8,-11);g.quadraticCurveTo(12,-3,5,4);
     g.quadraticCurveTo(-9,10,-24,3);
   });
   for(const [x,y] of [[-18,-10],[-13,-13],[-7,-14],[-1,-13],[5,-10]]){
     line('#65513d',1,[[x,y],[x-2,y+5],[x-2,y+12]]);
     line('#d0af78',.72,[[x+.65,y+1],[x-1.1,y+5]]);
   }
   body('#76624d',()=>{
     g.moveTo(5,-6);g.quadraticCurveTo(12,-10,16,-5);
     g.lineTo(20+jaw,-2);g.quadraticCurveTo(16+jaw,3,9,1);
   });
   for(const y of [0,6]){
     body('#a48459',()=>{
       g.moveTo(5,y);g.quadraticCurveTo(9,y-4,14,y-3);
       g.lineTo(22+jaw,y-2);g.lineTo(19+jaw,y);g.lineTo(22+jaw,y+1);
       g.lineTo(17,y+3);g.quadraticCurveTo(11,y+4,5,y);
     });
     line('#e1c28e',.82,[[14,y-2],[18+jaw,y-1]]);
   }
   spot('#e6b26b',13,-5,1.1,.8);
 }else if(kind==='mantis'){
   const carapace=g.createLinearGradient(0,-15,0,10);
   carapace.addColorStop(0,'#a7b47d');carapace.addColorStop(.52,'#668662');carapace.addColorStop(1,'#425c52');
   for(const [i,x] of [-18,-11,-4].entries()){
     const step=stride*(i%2?1:-1),foot=x-5+step;
     line('#31453c',1.8,[[x,-2],[x-3,-6],[foot-2,-4]]);
     line('#2c423a',2.35,[[x,1],[x-4,5],[foot,11],[foot+3,11]]);
     line('#8e9f73',.8,[[x-2,4],[foot,9]]);
   }
   body(carapace,()=>{
     g.moveTo(-27,4);g.bezierCurveTo(-24,-3,-19,-9,-12,-9);
     g.quadraticCurveTo(-4,-11,2,-7);
     g.quadraticCurveTo(1,-13,8,-17);g.lineTo(12,-17);
     g.quadraticCurveTo(11,-11,9,-7);g.quadraticCurveTo(4,0,-3,3);
     g.quadraticCurveTo(-14,7,-27,4);
   });
   for(const [x,y] of [[-20,-4],[-15,-6],[-10,-7],[-5,-7]])line('#a1ad79',.95,[[x,y],[x+2,y+3],[x+1,y+6]]);
   for(const far of [true,false]){
     const y=far?-9:-3, reach=far?jaw*.7:jaw*1.7;
     body(far?'#4c6957':'#76926b',()=>{
       g.moveTo(4,y+1);g.quadraticCurveTo(9,y-6,16+reach,y-5);
       g.lineTo(21+reach,y-1);g.quadraticCurveTo(24+reach,y+3,21+reach,y+7);
       g.lineTo(16+reach,y+9);g.lineTo(18+reach,y+4);
       g.lineTo(19+reach,y);g.quadraticCurveTo(13+reach,y-3,8,y+2);
     });
     if(!far)for(let i=0;i<3;i++)line('#d9c693',.7,[[19+reach-i*.75,y+2+i*1.5],[16+reach-i*.75,y+1+i*1.45]]);
   }
   body('#8da779',()=>{
     g.moveTo(8,-18);g.lineTo(16,-20);g.quadraticCurveTo(20,-18,19,-15);
     g.lineTo(15,-11);g.lineTo(10,-13);
   });
   spot('#edc977',16.5,-16.7,2.2,1.4,-.28);
   spot('#3d4638',17.1,-16.7,.65,.9);
   line('#4a5b47',.9,[[13,-19],[16,-25],[21,-26]]);
   line('#718163',.7,[[11,-18],[11,-23],[14,-25]]);
 }
 g.restore();
}

function drawHunterAndArmoredPredator(g,armored,stride,time,west,attacking){
 const reach=attacking?4:0;
 const sway=time===null?0:Math.sin(time/430);
 const edge=armored?'#37342e':'#27313d';
 const coat=g.createLinearGradient(0,-17,0,15);
 coat.addColorStop(0,armored?'#b29b70':'#8998a7');
 coat.addColorStop(.5,armored?'#837255':'#5e7083');
 coat.addColorStop(1,armored?'#4f493e':'#3d485b');
 const shape=(color,path)=>{
   g.beginPath();path();g.closePath();g.fillStyle=color;g.fill();
   g.lineWidth=1.05;g.lineJoin='round';g.strokeStyle=edge;g.stroke();
 };
 const line=(color,width,path)=>{
   g.beginPath();path();g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.stroke();
 };
 g.save();
 if(west)g.scale(-1,1);
 if(!armored){
   const fog=g.createRadialGradient(-4,6,4,-4,6,31);
   fog.addColorStop(0,'#abbbd943');fog.addColorStop(1,'#abbbd900');
   g.fillStyle=fog;g.fillRect(-36,-25,65,63);
 }
 function legs(far){
   for(const front of [false,true]){
     const x=front?10:-13,y=(far?9:13)+(armored?0:5);
     const foot=x+stride*(front===far?1:-1)+(front?reach:-4);
     const knee=x+(front?3:-7);
     shape(far?(armored?'#605747':'#465363'):coat,()=>{
       g.moveTo(x-4,-3);
       g.quadraticCurveTo(x+2,-5,x+4,1);
       g.quadraticCurveTo(knee+2,y-6,foot+3,y-2);
       g.quadraticCurveTo(foot+7,y,foot+1,y+1);
       g.quadraticCurveTo(foot-4,y+1,knee-3,y-5);
       g.quadraticCurveTo(x-5,3,x-4,-3);
     });
     if(!far)line(armored?'#d7bf8b':'#acbbc5',.7,()=>{
       g.moveTo(foot+.5,y-.3);g.lineTo(foot+3.5,y-.4);
     });
   }
 }
 legs(true);
 if(armored){
   shape(coat,()=>{
     g.moveTo(-36,3+sway);
     g.quadraticCurveTo(-26,3,-20,-5);g.bezierCurveTo(-14,-17,-2,-19,9,-10);
     g.quadraticCurveTo(15,-10,18,-6);g.lineTo(27+reach,-4);
     g.quadraticCurveTo(30+reach,-1,25+reach,2+reach*.35);
     g.quadraticCurveTo(18,5,13,2);g.bezierCurveTo(4,9,-6,7,-16,5);
     g.quadraticCurveTo(-25,10,-36,3+sway);
   });
   for(const [x,y] of [[-23,-1],[-18,-7],[-12,-12],[-5,-14],[2,-14],[9,-10]]){
     shape('#a18d64',()=>{
       g.moveTo(x-3,y+2);g.lineTo(x-2,y-1);g.lineTo(x+2,y-2);
       g.lineTo(x+5,y+1);g.quadraticCurveTo(x+4,y+4,x+1,y+5);
     });
     line('#ccba89',.78,()=>{g.moveTo(x-1,y);g.lineTo(x+2,y-.8);});
   }
   legs(false);
   line('#4b3d30',1,()=>{g.moveTo(22+reach,-.4);g.lineTo(28+reach,-1);});
   line('#eab967',1.4,()=>{g.moveTo(19,-4.8);g.lineTo(21,-4.6);});
 }else{
   shape(coat,()=>{
     g.moveTo(-36,5+sway);g.bezierCurveTo(-26,9,-24,-1,-18,-6);
     g.bezierCurveTo(-12,-12,-1,-9,5,-11);
     g.quadraticCurveTo(10,-16,14,-15);
     g.lineTo(14,-23);g.lineTo(19,-17);
     g.quadraticCurveTo(22,-15,22,-12);g.lineTo(29+reach,-9);
     g.quadraticCurveTo(30+reach,-6,24+reach,-6);
     g.quadraticCurveTo(20+reach,-2+reach,16,-5);
     g.bezierCurveTo(10,4,3,6,-4,2);
     g.quadraticCurveTo(-13,1,-20,5);
     g.quadraticCurveTo(-28,11,-36,5+sway);
   });
   shape('#8193a6',()=>{
     g.moveTo(-15,-5);g.quadraticCurveTo(-7,-10,2,-7);
     g.lineTo(8,-10);g.quadraticCurveTo(5,-4,0,-2);
     g.quadraticCurveTo(-7,-5,-15,-5);
   });
   legs(false);
   line('#35404c',1,()=>{g.moveTo(20,-7);g.quadraticCurveTo(25+reach,-5,28+reach,-7);});
   line('#d2f5da',1.3,()=>{g.moveTo(19,-12);g.lineTo(21,-11.7);});
   if(attacking)line('#e7d8c1',1.1,()=>{g.moveTo(25+reach,-6);g.lineTo(25+reach,-3.8);});
 }
 g.restore();
}

function drawMistPredator(g,stride,time,west,attacking){
 const breath=time===null?0:Math.sin(time/480);
 const reach=attacking?4:0;
 const edge='#202b39';
 function shape(fill,path,stroke=edge,width=1){
   g.beginPath();path();g.closePath();g.fillStyle=fill;g.fill();
   if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.lineJoin='round';g.stroke();}
 }
 function line(color,width,path){
   g.beginPath();path();g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.stroke();
 }
 g.save();
 if(west)g.scale(-1,1);
 const haze=g.createRadialGradient(-3,7,3,-3,7,33);
 haze.addColorStop(0,'#8dbce344');haze.addColorStop(1,'#8dbce300');
 g.fillStyle=haze;g.fillRect(-38,-23,71,63);
 const coat=g.createLinearGradient(0,-17,0,14);
 coat.addColorStop(0,'#8999ae');coat.addColorStop(.39,'#536783');coat.addColorStop(1,'#29374e');
 const leg=(front,near)=>{
   const x=front?9:-13;
   const step=stride*(front===near?1:-1);
   const paw=x+(front?8+reach:-5)+step;
   const y=near?14:9;
   shape(near?'#465874':'#303e52',()=>{
     g.moveTo(x-4,-5);
     g.bezierCurveTo(x+4,-8,x+6,-2,x+2,3);
     g.quadraticCurveTo(x+(front?6:-7),y-3,paw,y-2);
     g.quadraticCurveTo(paw+4,y-2,paw+4,y);
     g.lineTo(paw-3,y+1);
     g.quadraticCurveTo(x-4,y-3,x-5,4);
   });
   if(near)line('#9fb7be',.75,()=>{g.moveTo(paw+1,y-.5);g.lineTo(paw+3,y-.35);});
 };
 leg(false,false);leg(true,false);
 shape(coat,()=>{
   g.moveTo(-13,1);
   g.bezierCurveTo(-21,7,-29,9,-36,3+breath);
   g.bezierCurveTo(-29,4+breath,-24,0,-20,-5);
   g.bezierCurveTo(-15,-13,-9,-17,-1,-14);
   g.quadraticCurveTo(4,-14,9,-9);
   g.lineTo(14,-10);
   g.lineTo(12,-16);
   g.quadraticCurveTo(17,-14,19,-10);
   g.quadraticCurveTo(22,-9,25+reach,-5);
   g.lineTo(28+reach,-4);
   g.quadraticCurveTo(29+reach,-1,25+reach,0);
   g.lineTo(21+reach,0);
   g.quadraticCurveTo(25+reach,2+reach,23+reach,3+reach);
   g.quadraticCurveTo(18+reach,4+reach,14,1);
   g.quadraticCurveTo(6,6,0,4);
   g.quadraticCurveTo(-7,1,-13,1);
 });
 leg(false,true);leg(true,true);
 shape('#728ba1',()=>{
   g.moveTo(-19,-5);g.quadraticCurveTo(-11,-15,-2,-13);
   g.quadraticCurveTo(4,-13,8,-9);
   g.quadraticCurveTo(-2,-12,-7,-7);
   g.lineTo(-10,-4);g.lineTo(-10,-7);g.lineTo(-15,-3);
 },null);
 shape('#3c4f69',()=>{
   g.moveTo(9,-9);g.quadraticCurveTo(12,-12,15,-10);
   g.quadraticCurveTo(11,-5,14,-2);g.lineTo(8,2);g.quadraticCurveTo(4,-3,9,-9);
 },null);
 line('#a0bdc6',.9,()=>{g.moveTo(-11,-9);g.quadraticCurveTo(-4,-13,3,-11);});
 line('#89a8b9',.8,()=>{g.moveTo(-33,4+breath);g.quadraticCurveTo(-26,6,-20,0);});
 shape('#192631',()=>{
   g.moveTo(18,-7);g.lineTo(23+reach,-6);g.lineTo(21+reach,-4);g.lineTo(18,-4.5);
 },null);
 line('#a6ffe7',1.1,()=>{g.moveTo(19,-5.9);g.lineTo(21.5+reach,-5.6);});
 line('#172431',1.1,()=>{g.moveTo(18,-.4);g.quadraticCurveTo(22+reach,1+reach,26+reach,-.3);});
 shape('#d2e5dd',()=>{
   g.moveTo(23+reach,.1);g.lineTo(24.6+reach,0);g.lineTo(23.7+reach,2.1);
 },null);
 g.restore();
}

function drawRatAndScrapHound(g,mechanical,stride,time,west,attacking){
 const outline=mechanical?'#232f3d':'#3c3038';
 const step=attacking?3:0;
 const twitch=time===null?0:Math.sin(time/310);
 const coat=g.createLinearGradient(0,-16,0,13);
 coat.addColorStop(0,mechanical?'#819ca6':'#a48977');
 coat.addColorStop(.48,mechanical?'#4e6678':'#806657');
 coat.addColorStop(1,mechanical?'#324451':'#493946');
 const shape=(fill,path)=>{
   g.beginPath();path();g.closePath();g.fillStyle=fill;g.fill();
   g.strokeStyle=outline;g.lineJoin='round';g.lineWidth=1;g.stroke();
 };
 const line=(ink,width,path)=>{
   g.beginPath();path();g.strokeStyle=ink;g.lineWidth=width;
   g.lineCap='round';g.lineJoin='round';g.stroke();
 };
 g.save();
 if(west)g.scale(-1,1);
 if(!mechanical){
   const tail=()=>{g.moveTo(-14,3);g.bezierCurveTo(-27,13,-38,12,-35,4+twitch);};
   line(outline,3,tail);line('#967071',1.6,tail);
 }
 for(const far of [true,false]){
   const y=far?8:13;
   for(const front of [true,false]){
     const x=front?8:-12, foot=x+stride*(front===far?1:-1)+(front?step:-1);
     if(mechanical){
       shape(far?'#374954':'#637c88',()=>{
         g.moveTo(x-3,-3);g.lineTo(x+3,-4);g.lineTo(x+(front?5:-5),y-6);
         g.lineTo(foot+4,y);g.lineTo(foot-3,y+1);g.lineTo(x-4,y-5);
       });
       if(!far)line('#c38a62',1,()=>{g.moveTo(x,y-7);g.lineTo(foot+1,y-2);});
     }else{
       shape(far?'#634e4b':'#8b7164',()=>{
         g.moveTo(x-4,0);g.quadraticCurveTo(x+4,-2,x+3,4);
         g.quadraticCurveTo(x,y-1,foot+3,y-1);g.quadraticCurveTo(foot+5,y,foot+2,y+1);
         g.quadraticCurveTo(x-5,y+2,x-4,0);
       });
     }
   }
   if(far){
     if(mechanical){
       shape(coat,()=>{
         g.moveTo(-23,-6);g.lineTo(-16,-13);g.lineTo(5,-12);
         g.lineTo(12,-9);g.lineTo(16,-14);g.lineTo(23,-11);
         g.lineTo(27+step,-5);g.lineTo(24+step,-1);g.lineTo(16,1);
         g.lineTo(10,-3);g.lineTo(3,5);g.lineTo(-16,5);g.lineTo(-22,1);
       });
       shape('#8da2a5',()=>{g.moveTo(-17,-10);g.lineTo(-7,-13);g.lineTo(-2,-7);g.lineTo(-7,-2);g.lineTo(-16,-3);});
       shape('#a78970',()=>{g.moveTo(0,-9);g.lineTo(8,-8);g.lineTo(7,-3);g.lineTo(1,0);g.lineTo(-1,-4);});
       line('#293746',3.1,()=>{g.moveTo(17,-8);g.lineTo(24+step,-6);});
       line('#a0fff1',1.35,()=>{g.moveTo(17,-8);g.lineTo(23+step,-6.3);});
       line('#a4b6bc',.8,()=>{g.moveTo(-22,-5);g.lineTo(-17,-7);});
     }else{
       shape(coat,()=>{
         g.moveTo(-21,1);g.bezierCurveTo(-25,-7,-18,-16,-8,-15);
         g.bezierCurveTo(0,-16,5,-11,10,-8);
         g.quadraticCurveTo(15,-9,19,-6);g.lineTo(27+step,-2);
         g.quadraticCurveTo(28+step,1,23+step,3);
         g.quadraticCurveTo(14,6,8,5);
         g.bezierCurveTo(0,8,-15,9,-21,1);
       });
       shape('#bea18d',()=>{g.moveTo(7,-8);g.bezierCurveTo(2,-16,12,-19,14,-13);g.quadraticCurveTo(15,-9,12,-7);});
       shape('#9a6a70',()=>{g.moveTo(8,-10);g.quadraticCurveTo(6,-15,11,-14);g.quadraticCurveTo(13,-13,11,-10);});
       line('#dec3a5',.85,()=>{g.moveTo(-19,-6);g.quadraticCurveTo(-14,-12,-8,-12);});
       line('#efc485',1.35,()=>{g.moveTo(15,-5);g.lineTo(17,-5.2);});
       line('#332731',2,()=>{g.moveTo(25+step,-1.8);g.lineTo(27+step,-1.5);});
       line('#cdb49f',.6,()=>{g.moveTo(22+step,.5);g.lineTo(31+step,1.2);g.moveTo(22+step,1.6);g.lineTo(29+step,4);});
       if(attacking)line('#eed9b2',1.5,()=>{g.moveTo(24+step,2);g.lineTo(24+step,4.5);});
     }
   }
 }
 g.restore();
}

function drawTrumpetFace(g,x,y,opening){
 g.save();g.translate(x,y);
 const eyeRing=()=>{
   for(let i=0;i<8;i++){
     const angle=i*Math.PI/4+.19;
     const ex=-2.6+Math.cos(angle)*3.15,ey=Math.sin(angle)*5.1;
     g.beginPath();g.ellipse(ex,ey,1.15,.8,angle,0,Math.PI*2);
     g.fillStyle='#322932';g.fill();
     g.beginPath();g.ellipse(ex,ey,.72,.51,angle,0,Math.PI*2);
     g.fillStyle='#ffd084';g.fill();
   }
 };
 eyeRing();
 g.translate(2.8,0);g.scale(.52+opening*.24,1);
 const radius=2+opening*5.8;
 const ends=Array.from({length:6},(_,i)=>{
   const a=i*Math.PI/3-.26;
   return [Math.cos(a)*radius,Math.sin(a)*radius,Math.cos(a),Math.sin(a)];
 });
 // The scalloped web is one membrane. Each darker rib ends in a flexible tentacle.
 const web=g.createRadialGradient(-.6,-.5,.4,0,0,radius);
 web.addColorStop(0,'#35242d');web.addColorStop(.57,'#874e5a');web.addColorStop(1,'#cd8b79');
 g.beginPath();g.moveTo(...ends[0].slice(0,2));
 for(const [i,[px,py,dx,dy]] of ends.entries()){
   const next=ends[(i+1)%6];
   g.quadraticCurveTo((px+next[0])*.35,(py+next[1])*.35,next[0],next[1]);
 }
 g.closePath();g.fillStyle=web;g.fill();g.strokeStyle='#4a303c';g.lineWidth=.75;g.stroke();
 for(const [px,py,dx,dy] of ends){
   g.beginPath();g.moveTo(px*.2,py*.2);
   g.quadraticCurveTo(px*.76-dy,py*.76+dx,px,py);
   g.quadraticCurveTo(px+dx*1.6-dy*.7,py+dy*1.6+dx*.7,px+dx*.45-dy*.9,py+dy*.45+dx*.9);
   g.strokeStyle='#d89885';g.lineWidth=opening>.5?1.05:.74;g.lineCap='round';g.stroke();
 }
 g.restore();
}

function drawReptileScales(g,rows,tint){
 g.strokeStyle=tint;g.lineWidth=.63;g.lineJoin='round';
 for(const [x,y,count,lean,spacing=3.1] of rows){
   for(let i=0;i<count;i++){
     const top=y+i*lean,left=x+i*spacing;
     const length=spacing*(.8+((i*3+count)%4)*.06);
     const depth=length*.56;
     g.beginPath();g.moveTo(left,top);
     g.quadraticCurveTo(left+length*.4,top+depth,left+length,top+lean*.7);g.stroke();
   }
 }
}

function drawDistantReptileLeg(g,root,foot,sole,color,edge){
 g.beginPath();
 g.moveTo(root-3,-2);g.quadraticCurveTo(root+3,-5,root+4,0);
 g.quadraticCurveTo(root+3,sole-4,foot+2,sole-1.6);
 g.quadraticCurveTo(foot+4,sole-.2,foot+2,sole+.75);
 g.quadraticCurveTo(foot-1,sole+1.6,foot-3,sole+.15);
 g.quadraticCurveTo(root-5,sole-6,root-3,-2);
 g.closePath();g.fillStyle=color;g.fill();g.strokeStyle=edge;g.lineWidth=.9;g.stroke();
 g.beginPath();g.moveTo(foot,sole-.15);g.lineTo(foot+2.25,sole-.28);
 g.strokeStyle='#b9ac8b';g.lineWidth=.66;g.lineCap='round';g.stroke();
}

function drawTrumpetDragon(g,variant,stride,time,west,attacking){
 const {winged,tame,flying}=variant;
 const ink='#2d3432';
 const ridge=tame?'#b89959':'#be8a64';
 const skin=g.createLinearGradient(0,-23,0,15);
 skin.addColorStop(0,tame?'#789272':'#766d69');
 skin.addColorStop(.62,tame?'#4e705c':'#565751');
 skin.addColorStop(1,tame?'#354f47':'#383d3b');
 const membrane=g.createLinearGradient(0,-28,0,6);
 membrane.addColorStop(0,'#d49782');
 membrane.addColorStop(1,tame?'#8d5652':'#76494f');
 const breath=time===null?0:Math.sin(time/340);
 const flap=flying&&time!==null?Math.sin(time/125)*5:0;
 const reach=attacking?3:0;
 const shape=(fill,path,stroke=ink)=>{
   g.beginPath();path();g.closePath();g.fillStyle=fill;g.fill();
   if(stroke){g.strokeStyle=stroke;g.lineWidth=1.05;g.lineJoin='round';g.stroke();}
 };
 const line=(color,width,path)=>{
   g.beginPath();path();g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.stroke();
 };
 const wing=far=>{
   const tipX=flying?(far?-25:-32):-22;
   const tipY=flying?(far?-26:-30)+flap*(far?.7:1):-10;
   const wristX=flying?-9:-2,wristY=flying?-19+flap*.5:-8;
   shape(far?'#785251':membrane,()=>{
     g.moveTo(9,-5);g.quadraticCurveTo(wristX+5,wristY+2,wristX,wristY);
     g.quadraticCurveTo(tipX+5,tipY-2,tipX,tipY);
     if(flying){
       g.quadraticCurveTo(tipX+8,tipY+9,tipX+4,tipY+17);
       g.quadraticCurveTo(-18,tipY+9,-13,tipY+20);
       g.quadraticCurveTo(-5,tipY+14,6,-3);
     }else{
       g.quadraticCurveTo(-18,-5,-23,0);
       g.quadraticCurveTo(-14,-2,-12,3);
       g.quadraticCurveTo(-4,1,6,0);
     }
   });
   line(far?'#614345':'#684649',.95,()=>{
     g.moveTo(8,-5);g.quadraticCurveTo(wristX+2,wristY+1,wristX,wristY);
     g.lineTo(tipX,tipY);
     g.moveTo(wristX,wristY);g.quadraticCurveTo(-13,-7,flying?-13:-12,flying?tipY+20:2);
   });
 };
 g.save();
 if(west)g.scale(-1,1);
 const sole=flying?13:14;
 const fore=13-stride+reach,hind=-17+stride;
 const distant=tame?'#3e5b4b':'#464d43';
 drawDistantReptileLeg(g,-10,hind+10.5,sole-2.2,distant,ink);
 drawDistantReptileLeg(g,15,fore+9.5,sole-2.7,distant,ink);
 if(winged&&flying)wing(true);
 shape(skin,()=>{
   g.moveTo(-34,9+breath);
   g.bezierCurveTo(-26,9,-24,0,-16,-5);
   g.bezierCurveTo(-8,-11,2,-7,8,-9);
   g.quadraticCurveTo(11,-12,12,-17);
   g.quadraticCurveTo(17,-23,23+reach,-19);
   g.quadraticCurveTo(26+reach,-17,26+reach,-14);
   g.quadraticCurveTo(22+reach,-10,18,-11);
   g.quadraticCurveTo(17,-4,15,0);
   g.quadraticCurveTo(13,sole-3,fore+4,sole-2);
   g.quadraticCurveTo(fore+6,sole+.5,fore+1,sole+1);
   g.quadraticCurveTo(fore-4,sole+1,8,4);
   g.quadraticCurveTo(-1,9,-9,5);
   g.quadraticCurveTo(-12,sole-3,hind+3,sole-1);
   g.quadraticCurveTo(hind+4,sole+1,hind-1,sole+1);
   g.quadraticCurveTo(hind-5,sole,-19,6);
   g.quadraticCurveTo(-28,13,-34,9+breath);
 });
 shape(tame?'#84916b':'#8c7d68',()=>{
   g.moveTo(19,-12);g.quadraticCurveTo(17,-3,12,1);
   g.quadraticCurveTo(6,6,-4,5);g.quadraticCurveTo(6,3,9,-3);
   g.quadraticCurveTo(13,-8,14,-13);
 },null);
 for(const [x,y,w] of [[-19,-4,3],[-15,-7,4],[-10,-8,4],[-5,-9,4],[1,-8,4],[8,-10,3],[11,-15,3]]){
   shape(ridge,()=>{g.moveTo(x-2,y+1);g.lineTo(x-1,y-3);g.lineTo(x+w,y+.5);g.lineTo(x,y+2);});
 }
 const marks=tame?'#b4bd9b85':'#c3b4a07d';
 drawReptileScales(g,[[-25,3,3,-.88,2.4],[-15,-4,7,-.05],[-18,-.8,8,.03],[-14,2.2,6,-.1],
   [9,-7,4,-1.65,2.2],[11,-4.2,3,-1.45,2.05],[11,1,2,1.25,2.3],
   [fore-2,7.6,2,.75,2.05],[hind-1,8.2,2,-.55,2.1]],marks);
 drawReptileScales(g,[[6,0,3,-1.1,2.7],[8,2.4,2,-1.35,2.8]],'#d9c9a678');
 line('#c7b591',.8,()=>{g.moveTo(fore+1,sole);g.lineTo(fore+4,sole);g.moveTo(hind,sole);g.lineTo(hind+2,sole);});
 if(winged)wing(false);
 shape(ridge,()=>{g.moveTo(12,-17);g.lineTo(10,-22);g.lineTo(17,-20);g.lineTo(21,-19);g.lineTo(16,-16);});
 if(tame)line('#cdad79',1.35,()=>{g.moveTo(12,-12);g.lineTo(17,-10);});
 const opening=attacking?1:.14+Math.max(0,breath)*.18;
 drawTrumpetFace(g,23+reach,-15,opening);
 g.restore();
}

function drawHowlerOrLeech(g,leech,stride,time,west,attacking){
 const motion=time===null?0:Math.sin(time/310);
 const reach=attacking?4:0;
 const tone=g.createLinearGradient(0,-18,0,14);
 tone.addColorStop(0,leech?'#b78077':'#948797');
 tone.addColorStop(.55,leech?'#845761':'#655a76');
 tone.addColorStop(1,leech?'#513e53':'#473d58');
 const edge='#352c40';
 const shape=(fill,path)=>{
   g.beginPath();path();g.closePath();g.fillStyle=fill;g.fill();
   g.strokeStyle=edge;g.lineJoin='round';g.lineWidth=1;g.stroke();
 };
 const stroke=(color,width,path)=>{
   g.beginPath();path();g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.stroke();
 };
 g.save();if(west)g.scale(-1,1);
 if(leech){
   shape(tone,()=>{
     g.moveTo(-33,6+motion);g.bezierCurveTo(-30,14,-15,15,-7,10);
     g.bezierCurveTo(1,6,3,0,-4,-4);g.bezierCurveTo(-10,-8,-5,-14,5,-15);
     g.bezierCurveTo(15,-17,20,-13,23+reach,-10);g.quadraticCurveTo(26+reach,-6,22+reach,-3);
     g.bezierCurveTo(16,-3,14,-11,8,-10);g.quadraticCurveTo(3,-10,5,-6);
     g.bezierCurveTo(16,1,10,12,0,15);g.bezierCurveTo(-12,20,-32,16,-33,6+motion);
   });
   for(const [x,y,dx,dy] of [[-24,12,-1,3],[-19,12,.2,3],[-13,11,2,4],[-7,9,3,4],[-3,5,4,3],[-2,0,3,-1],[1,-12,2,3],[8,-14,0,3],[14,-13,-1,3]]){
     stroke('#c48b82',.8,()=>{g.moveTo(x,y);g.quadraticCurveTo(x+dx*.5+1,y+dy*.4,x+dx,y+dy);});
   }
 }else{
   const fore=18+reach-stride,hind=-18+stride;
   drawDistantReptileLeg(g,-10,hind+11,11,'#51495f',edge);
   drawDistantReptileLeg(g,13,fore+8.5,10.5,'#51495f',edge);
   shape(tone,()=>{
     g.moveTo(-36,8+motion);g.bezierCurveTo(-26,7,-22,-3,-15,-7);
     g.quadraticCurveTo(-6,-14,5,-8);g.quadraticCurveTo(10,-9,12,-14);
     g.quadraticCurveTo(17,-21,23,-17);g.lineTo(26+reach,-13);
     g.quadraticCurveTo(27+reach,-10,24+reach,-9);
     g.quadraticCurveTo(19,-8,16,-3);g.quadraticCurveTo(15,5,fore+3,11);
     g.quadraticCurveTo(fore+6,14,fore,14);g.quadraticCurveTo(12,14,8,6);
     g.quadraticCurveTo(0,10,-10,6);
     g.quadraticCurveTo(-12,11,hind+3,13);g.quadraticCurveTo(hind+4,15,hind-1,14);
     g.quadraticCurveTo(hind-6,13,-20,7);g.quadraticCurveTo(-31,12,-36,8+motion);
   });
   for(const [x,y] of [[-17,-6],[-12,-9],[-7,-11],[-2,-11],[3,-9]]){
     shape('#a77b87',()=>{g.moveTo(x-2,y+1);g.lineTo(x-1,y-4);g.lineTo(x+3,y+1);});
   }
   drawReptileScales(g,[[-27,4,4,-1.2,2.5],[-16,-4,7,-.03],[-19,-1,8,.05],[-14,2.4,7,-.1],
     [9,-7,4,-1.65,2.25],[11,-4,3,-1.65,2.05],[hind-2,8.7,2,-.8,2.15],[fore-2,8,2,.45,2.1]],'#c8a9b583');
   drawTrumpetFace(g,23+reach,-13,attacking?1:.13+Math.max(0,motion)*.18);
   g.restore();
   return;
 }
 g.save();g.translate((leech?23:26)+reach,leech?-7:-12);g.scale(.75,1);
 const opening=attacking?5.5:leech?3.1:1.5;
 shape('#482b38',()=>g.arc(0,0,opening,0,Math.PI*2));
 for(let i=0;i<6;i++){
   g.save();g.rotate(i*Math.PI/3);
   shape(i%2?'#a66570':'#bd7c79',()=>{
     g.moveTo(opening*.5,-1);g.quadraticCurveTo(opening+1.7,-2.7,opening+(attacking?3:1),-.3);
     g.quadraticCurveTo(opening+1.3,1.6,opening*.5,1);
   });
   if(leech&&attacking)stroke('#e1cbb2',.75,()=>{g.moveTo(3,-.6);g.lineTo(1.6,-.25);});
   g.restore();
 }
 g.restore();g.restore();
}

const riverGuardianBody=new Path2D(
 'M -28 9 Q -21 3 -14 -2 Q -10 -10 1 -10 Q 9 -9 14 -5 L 17 1 '+
 'Q 12 8 3 10 Q -6 11 -14 5 Q -23 10 -28 9 Z');
const riverGuardianCrest=new Path2D(
 'M -17 0 L -13 -9 L -9 -6 L -7 -12 L -1 -9 L 3 -14 L 9 -9 L 14 -9 L 11 -2 '+
 'Q -3 -5 -17 0 Z');
const riverGuardianHead=new Path2D(
 'M 7 -3 Q 11 -13 18 -12 L 21 -10 L 25 -9 L 28 -4 Q 29 -1 25 1 L 20 1 L 15 6 L 10 5 Z');
const riverGuardianFlank=new Path2D('M -12 2 Q -4 -2 6 2 M -8 5 Q -2 3 4 5 M -24 7 L -17 4');

function drawRiverGuardian(g,stride,mirrored,attacking){
 g.save();
 g.scale(mirrored?-.78:.78,1);
 g.lineJoin='round';g.lineCap='round';
 const paw=(x,y,swing,color)=>{
   g.strokeStyle='#1b2b30';g.lineWidth=5.1;
   g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-3,y+4,x+swing,y+7);g.stroke();
   g.strokeStyle=color;g.lineWidth=3.1;g.stroke();
   g.strokeStyle='#d2bc88';g.lineWidth=.85;
   g.beginPath();g.moveTo(x+swing,y+7);g.lineTo(x+swing+2.6,y+8);g.stroke();
 };
 const shape=(path,fill,width)=>{
   g.fillStyle=fill;g.strokeStyle='#1b2b30';g.lineWidth=width;g.fill(path);g.stroke(path);
 };
 paw(-12,1,stride,'#355351');
 paw(11,1,-stride,'#355351');
 shape(riverGuardianBody,'#4e7470',1.45);
 shape(riverGuardianCrest,'#bc9060',1.15);
 g.strokeStyle='#87b2a1';g.lineWidth=1.2;g.stroke(riverGuardianFlank);
 paw(-7,6,-stride,'#597b74');
 paw(8,5,stride,'#597b74');
 g.save();g.translate(attacking?2.5:0,attacking?1:0);
 shape(riverGuardianHead,'#667d74',1.35);
 g.strokeStyle='#d7b17a';g.lineWidth=1.05;
 g.beginPath();g.moveTo(12,-7);g.lineTo(15,-9);g.lineTo(19,-8);g.stroke();
 g.strokeStyle='#9af1cf';g.lineWidth=1.05;
 g.beginPath();g.moveTo(11,-2);g.lineTo(13,1);g.moveTo(14,-3);g.lineTo(16,0);g.stroke();
 g.strokeStyle='#1b2b30';g.lineWidth=1.15;
 g.beginPath();g.moveTo(25,-3);g.lineTo(20,-2);
 if(attacking)g.lineTo(24,1);
 g.stroke();
 g.fillStyle='#ffe2a0';g.beginPath();g.ellipse(20,-6.8,1.9,1.15,-.15,0,Math.PI*2);g.fill();
 g.strokeStyle='#263338';g.lineWidth=.75;
 g.beginPath();g.moveTo(20.3,-7.65);g.lineTo(20.3,-6);g.stroke();
 g.restore();g.restore();
}

function drawMesaCreature(g,design,stride,key,time=null,rear=false,attacking=false,facingX=0){
 const profile=mesaCreatureProfiles[key];
 const {scale,seed}=design;
 const form=profile?.form||design.form,baseColor=profile?.color||design.color;
 const tint=design.individualSeed;
 const color=tint===undefined?baseColor:shadeAvatarColor(baseColor,tint%2?255:0,((tint>>>4)%6)*.023);
 const ellipse=(x,y,rx,ry,fill,angle=0)=>{
   g.strokeStyle='#212b32';g.lineWidth=.9;
   g.beginPath();g.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
   avatarShading(g,fill,x-rx-ry,y-rx-ry,2*(rx+ry),2*(rx+ry));
   g.stroke();
 };
 const limb=(points,width=3)=>{
   g.strokeStyle='#27353c';g.lineWidth=width+1;g.lineCap='round';g.lineJoin='round';
   g.beginPath();g.moveTo(...points[0]);for(const point of points.slice(1))g.lineTo(...point);g.stroke();
   g.strokeStyle=color;g.lineWidth=width;g.stroke();
 };
 const detail=(color,width,points)=>{
   g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';
   g.beginPath();g.moveTo(...points[0]);for(const point of points.slice(1))g.lineTo(...point);g.stroke();
 };
 const sway=(phase,amount)=>time===null?0:Math.sin(time/880+seed%19+phase)*amount;
 const eye=(x,y)=>{
   if(rear&&form==='humanoid')return;
   ellipse(x,y,1.6,1.5,'#ffd27f');
   g.fillStyle='#272626';g.fillRect(x-.32,y-.8,.64,1.65);
 };
 const plate=(points,tint)=>{
   const shade=g.createLinearGradient(-9,-11,8,15);
   shade.addColorStop(0,shadeAvatarColor(tint,255,.34));
   shade.addColorStop(.42,tint);
   shade.addColorStop(1,shadeAvatarColor(tint,0,.37));
   avatarShape(g,shade,points);
 };
 const shell=shadeAvatarColor(color,0,.2),edge=shadeAvatarColor(color,255,.37);
 g.save();
 g.scale(scale,scale);
 if(key==='vigia_das_ruinas'){
   drawRiverGuardian(g,stride,facingX<0||!facingX&&rear,attacking);
   g.restore();
   return;
 }
 if(key==='macaco_de_calico'){
   drawCalicoPrimate(g,color,tint??seed,stride,rear,design.sex);
   g.restore();
   return;
 }
 if(/^sentinela_imperial(?:_|$)/.test(key)){
   drawImperialSentinel(stride,rear,plate,limb,detail);
   g.restore();
   return;
 }
 if(['errante_parasitado','inchado_pustulento','carnical_dominante'].includes(key)){
   drawMesaHorror(g,key,stride,rear,attacking);
   g.restore();
   return;
 }
 if(key==='predador_de_nevoa'){
   drawMistPredator(g,stride,time,facingX<0||!facingX&&rear,attacking);
   g.restore();
   return;
 }
 if(key==='rato_gigante_de_esgoto'||key==='cao_de_sucata'){
   drawRatAndScrapHound(g,key==='cao_de_sucata',stride,time,facingX<0||!facingX&&rear,attacking);
   g.restore();
   return;
 }
 if(key==='lagarto_de_galeria'){
   drawGalleryLizard(g,stride,time,facingX<0||!facingX&&rear,attacking);
   g.restore();
   return;
 }
 if(['predador_couracado','cacador_de_nevoa','cacador_da_nevoa'].includes(key)){
   drawHunterAndArmoredPredator(g,key==='predador_couracado',stride,time,facingX<0||!facingX&&rear,attacking);
   g.restore();
   return;
 }
 const fieldSpecies=mesaFieldSpecies[key];
 if(fieldSpecies){
   drawMesaFieldSpecies(g,fieldSpecies,stride,time,facingX<0||!facingX&&rear,attacking,design.flying);
   g.restore();
   return;
 }
 if(key==='besta_ululante'||key==='serpente_sanguessuga'){
   drawHowlerOrLeech(g,key==='serpente_sanguessuga',stride,time,facingX<0||!facingX&&rear,attacking);
   g.restore();
   return;
 }
 const variant=trumpetDragonVariant(key);
 if(variant){
   drawTrumpetDragon(g,{...variant,flying:variant.winged&&design.flying},stride,time,
     facingX<0||!facingX&&rear,attacking);
   g.restore();
   return;
 }
 if(['beast','reptile','insect','winged','mist'].includes(form)&&key!=='cila'){
   drawGroundCreatureProfile(g,{form,color,key,seed},null,stride,time,facingX<0||!facingX&&rear,attacking);
   g.restore();
   return;
 }
 if(rear&&form!=='humanoid')g.rotate(Math.PI);
 if(key==='cila'){
   const mantle=g.createLinearGradient(-7,-12,9,10);
   mantle.addColorStop(0,'#aa7565');
   mantle.addColorStop(.46,'#79535b');
   mantle.addColorStop(1,'#483b48');
   const ink='#352936';
   const shape=(fill,path)=>{
     g.beginPath();path();g.closePath();g.fillStyle=fill;g.fill();
     g.strokeStyle=ink;g.lineJoin='round';g.lineWidth=.9;g.stroke();
   };
   for(const [x,y,tipX,tipY] of [[-9,1,-19,7],[-8,5,-15,13],[-3,7,-9,17],[4,7,12,14],[8,3,18,9]]){
     shape('#4d4146',()=>{
       g.moveTo(x,y-2);g.quadraticCurveTo(tipX*.8,tipY*.85,tipX,tipY);
       g.quadraticCurveTo(x,tipY-1,x+3,y+2);
     });
   }
   const drawArm=i=>{
     const angle=i*Math.PI/3+[-.25,-.05,.09,.16,-.21,.19][i];
     const biting=attacking?.tentacle===i+1||attacking===true&&i===0;
     const length=[25,25,23,28,22,25][i]+(biting?13*(attacking.extension??1):0);
     const bend=[-5,4,-5,3,6,-4][i]+sway(i*1.65,1.4);
     g.save();g.rotate(angle);g.scale(1,.86);
     shape(mantle,()=>{
       g.moveTo(3,-3);
       g.bezierCurveTo(11,-7,15,bend-6,length-4,bend-2.1);
       g.quadraticCurveTo(length-.6,bend-3,length+1,bend-1.3);
       g.quadraticCurveTo(length+.6,bend-.35,length-1,bend);
       g.quadraticCurveTo(length+.4,bend+.7,length+.5,bend+2.1);
       g.quadraticCurveTo(length-2,bend+3.4,length-4,bend+2.1);
       g.bezierCurveTo(14,bend+1,12,3,4,4);
     });
     g.beginPath();g.moveTo(8,-2);
     g.bezierCurveTo(13,-4,17,bend-3,length-5,bend-.9);
     g.strokeStyle='#c18b78';g.lineWidth=.75;g.lineCap='round';g.stroke();
     const gape=biting?2.5:1.1;
     shape('#382431',()=>{
       g.moveTo(length-5,bend);
       g.quadraticCurveTo(length-1,bend-gape,length+1,bend-.25);
       g.quadraticCurveTo(length-1,bend+gape,length-5,bend);
     });
     detail('#b48173',.7,[[length-4,bend-.1],[length-1,bend-gape*.56],[length+.4,bend-.28]]);
     if(biting)avatarShape(g,'#e9c6a7',[[length-1.3,bend-1.2],[length+.15,bend-1],[length-.65,bend+.45]]);
     g.restore();
   };
   for(const i of [3,4,5])drawArm(i);
   shape(mantle,()=>{
     g.moveTo(-13,1);g.bezierCurveTo(-12,-6,-8,-9,0,-9);
     g.bezierCurveTo(7,-10,12,-5,13,0);g.bezierCurveTo(12,6,7,9,-2,9);
     g.bezierCurveTo(-8,8,-14,6,-13,1);
   });
   for(const i of [1,2,0])drawArm(i);
   g.beginPath();g.moveTo(-10,0);g.quadraticCurveTo(-6,-8,1,-7);
   g.quadraticCurveTo(7,-7,9,-2);g.quadraticCurveTo(5,1,8,4);
   g.quadraticCurveTo(2,3,-1,7);g.quadraticCurveTo(-4,4,-9,4);
   g.closePath();g.fillStyle=mantle;g.fill();
   detail('#b88373',.9,[[-7,-1],[-5,-4],[-1,-5],[3,-4]]);
   detail('#4f3a48',.75,[[-7,2],[-5,4],[-2,5]]);
   detail('#a37770',.7,[[0,-2],[2,-1],[4,-2]]);
 }else if(form==='slime'){
   ellipse(-10,9,8,4,color);ellipse(11,10,7,3.5,color);
   ellipse(0,5,16,9,color);
   ellipse(-5,0,7,5,color);ellipse(6,2,7,6,color);
   ellipse(-5,0,2,1,'#b6dcc599');ellipse(5,5,3,2,'#b6dcc599');
   detail('#d8eed2a0',.7,[[-13,4],[-10,1],[-8,1]]);
   detail('#273f386d',.8,[[-10,10],[-4,12],[3,13],[9,11]]);
   for(let i=0;i<3;i++)ellipse(-7+i*6,5+sway(i,2),.8,.8,'#ddf7ac9c');
 }else if(form==='swarm'){
   for(let i=0;i<9;i++){
     const angle=i*2.4+seed%5;
     const x=Math.cos(angle)*(5+i),y=Math.sin(angle)*(3+i*.65)+4;
     ellipse(x,y,2.6,1.8,color,angle);
   }
 }else if(form==='serpent'){
   const tail=sway(1,1.7);
   g.lineCap='round';g.beginPath();
   g.moveTo(-14,8+tail);g.bezierCurveTo(-4,21,18,9,8,1);
   g.bezierCurveTo(3,-4,-8,7,-8,0);g.quadraticCurveTo(-9,-6,-3,-10);
   g.strokeStyle='#27353c';g.lineWidth=6.7;g.stroke();
   g.strokeStyle=color;g.lineWidth=5.1;g.stroke();
   for(const [x,y] of [[-9,11],[-5,13],[0,13],[5,11],[9,7],[9,3],[-6,-2]])
     ellipse(x,y,1.1,.67,'#ffffff56',-.35);
   avatarShape(g,color,[[-7,-10],[-6,-14],[-1,-16],[3,-13],[2,-9],[-3,-7]]);
   detail('#c1b5d179',.65,[[-5,-14],[-2,-15],[.5,-14]]);
   eye(-4.5,-12);eye(.5,-12);
 }else if(form==='humanoid'){
   for(const side of [-1,1]){
     const step=side*stride;
     limb([[side*4,4],[side*6,10],[side*8,15+step]],4.3);
     limb([[side*6,-6],[side*11,0],[side*13,7-step*.45]],3.8);
     plate([[side*5,7],[side*8,8],[side*10,15+step],[side*7,17+step]],color);
     ellipse(side*11,0,1.9,1.65,shell);
     plate([[side*10,0],[side*12,-.5],[side*15,5-step*.45],[side*13,8-step*.45],[side*11,6-step*.45]],color);
     plate([[side*5,-8],[side*9,-9],[side*11,-6],[side*9,-3],[side*5,-4]],color);
   }
   plate([[-8,-8],[-3,-10],[4,-10],[8,-8],[7,-1],[3,6],[0,8],[-5,5],[-7,0]],color);
   if(rear){
     detail(edge,.95,[[-5,-5],[-2,-2],[0,-2],[2,-2],[5,-5]]);
     detail('#28363b',1,[[0,-7],[0,0],[0,5]]);
   }else{
     plate([[-5,-6],[0,-4],[5,-6],[5,-1],[0,4],[-4,0]],color);
     detail(edge,.75,[[-4,-5],[-1,-3],[1,-3],[4,-5]]);
     detail('#273a418a',.8,[[-3,2],[0,3],[3,2]]);
   }
   plate([[-5,-11],[-6,-15],[-3,-18],[2,-18],[5,-16],[6,-12],[3,-8],[-3,-8]],color);
   if(!rear){
     detail(shell,1.2,[[-4,-14],[-2,-15],[2,-15],[4,-14]]);
     eye(-2.5,-13);eye(2.5,-13);
     detail('#303338',.8,[[-2,-10],[0,-9.7],[2,-10]]);
   }else detail(edge,.7,[[-3,-16],[0,-17],[3,-16]]);
 }else if(form==='rock'){
   for(let i=-2;i<=2;i++)avatarShape(g,color,[[i*5-5,10],[i*6-1,-3-Math.abs(i-1)*3],[i*6+4,-6],[i*6+6,8],[i*5+3,14]]);
   for(const side of [-1,1]){
     avatarShape(g,shadeAvatarColor(color,255,.17),[[side*3,-8],[side*9,-13],[side*14,-5],[side*9,0]]);
   }
   detail('#cad3c176',.75,[[-9,4],[-6,0],[-6,-3]]);
   detail('#293f457b',.8,[[7,5],[10,8],[10,10]]);
   eye(0,3);eye(5,3);
 }
 g.restore();
}


function creatureArtKey(ent){
 if(ent.id==='river_ruins_guardian'||ent.spawnedFrom==='river_ruins_guardian')return 'vigia_das_ruinas';
 return (ent.mesaSourceSheet?.nome||ent.name).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
   .toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
}

function creatureRenderScale(ent){
 const key=creatureArtKey(ent);
 if(key==='macaco_de_calico'){
   const seed=ent.creature?.individualSeed??ent.creature?.seed??0;
   return 1.32+((seed>>>12)%5)*.015;
 }
 if(Number.isFinite(ent.publishedCreatureScale))return ent.publishedCreatureScale;
 const sheet=ent.mesaSourceSheet;
 const size=String(sheet?.tamanho||'').toLowerCase();
 const height=String(sheet?.altura||'');
 const span=height.match(/(\d+(?:[.,]\d+)?)\s*m\s+(?:de comprimento|de envergadura|com a cauda)/i);
 const dimension=(span||height.match(/^\s*(\d+(?:[.,]\d+)?)/))?.[1];
 if(dimension){
   const meters=Number(dimension.replace(',','.'));
   const nominal=ent.creature?.form==='humanoid'?32:span?48:35;
   return Math.max(.23,Math.min(4,meters*MAP_UNITS_PER_METER/nominal));
 }
 if(/titânico/.test(size))return 3.2;
 if(/enorme|muito grande/.test(size))return 2.2;
 if(/grande/.test(size))return 1.55;
 if(/minúsculo/.test(size))return .34;
 if(/pequeno/.test(size))return .65;
 return ent.creature?.scale||1;
}

function creatureMapWidth(ent){
 return (creatureArtKey(ent)==='cila'?55:42)*creatureRenderScale(ent);
}

function creatureIsRooted(ent){
 return Boolean(ent.creature&&creatureArtKey(ent)==='cila');
}

function creatureCanFly(ent){
 if(!ent?.creature)return false;
 const key=creatureArtKey(ent);
 const variant=trumpetDragonVariant(key);
 if(variant)return variant.winged;
 return !/galinha|hen/.test(key)&&
   (ent.creature.form==='winged'||['moth','pterosaur','wasp'].includes(mesaFieldSpecies[key]));
}

function creatureIsFlying(ent){
 if(!creatureCanFly(ent)||ent.hp<=0||actorIncapacitated(ent)||ent.sleepPose||ent.seatPose)return false;
 return ent.creature.flying??!trumpetDragonVariant(creatureArtKey(ent));
}

function creatureHoverHeight(ent,now){
 if(!creatureIsFlying(ent))return 0;
 const flutter=terrainMotionPreference.matches?0:Math.sin(now/185)*2.6;
 return 22+flutter;
}

function drawCreatureGroundShadow(g,ent,x,y,lift){
 const width=creatureMapWidth(ent);
 const radial=creatureArtKey(ent)==='cila';
 const yOffset=radial?2:6;
 const alpha=Math.max(.13,.46-Math.max(0,lift)*.015);
 g.save();
 g.translate(x+width*.035,y+yOffset);
 g.scale(width*(radial?.36:.39),width*(radial?.33:.22));
 const gradient=g.createRadialGradient(0,0,.15,0,0,1);
 gradient.addColorStop(0,'rgba(19,24,14,'+alpha+')');
 gradient.addColorStop(.54,'rgba(19,24,14,'+alpha*.54+')');
 gradient.addColorStop(1,'rgba(19,24,14,0)');
 g.fillStyle=gradient;
 g.beginPath();g.arc(0,0,1,0,Math.PI*2);g.fill();
 g.restore();
}
