const mesaCreatureProfiles={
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
 rato_gigante_de_esgoto:{
  species:['Roedor gigante','巨型啮齿兽'],attitude:'Neutro',
  description:['Roedor de cauda comprida e olhos atentos. Procura comida fácil e evita grupos.',
   '长尾、警觉的大型啮齿兽，喜欢容易取得的食物，会避开人群。']
 },
 cila:{
  species:['Criatura tentacular','多触须生物'],attitude:'Hostil',
  description:['Um corpo central cercado de membros móveis, com olhos nas extremidades. Pode acompanhar presas em várias direções.',
   '中央躯体周围伸出多条活动触肢，末端长着眼睛。它能同时观察多个方向的猎物。']
 }
};
const creatureFormSpecies={
 mist:['Fera da névoa','雾生兽'],beast:['Fera','野兽'],insect:['Artrópode','节肢生物'],
 slime:['Organismo amorfo','无定形生物'],swarm:['Enxame','群生生物'],serpent:['Serpentiforme','蛇形生物'],
 reptile:['Réptil','爬行生物'],winged:['Criatura alada','有翼生物'],rock:['Criatura mineral','矿质生物'],
 humanoid:['Criatura humanoide','类人生物']
};

function trumpetDragonVariant(key){
 const match=/^dragao_trombeta_(alado|corredor)_(domesticado|selvagem)$/.exec(key);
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
  '长尾四足龙。龙角下方的六片柔软触瓣收拢时形成窄吻，张开时像一只号角。'):profile?sessionLabel(...profile.description):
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
function drawTrumpetDragon(g,{winged,tame},seed,stride,time,rear,attacking){
 const skin=tame?'#6d936d':'#826b56';
 const shadow=tame?'#354f43':'#493b39';
 const light=tame?'#a9c18c':'#c8a280';
 const membrane=tame?'#94a77e':'#aa7868';
 const mouth=tame?'#946975':'#a45e64';
 const sway=time===null?0:Math.sin(time/340+seed%13);
 const opening=attacking?1:time===null?.14:.12+.88*Math.pow((1+Math.sin(time/660+seed%13))/2,4);
 const line=(color,width,points)=>{
   g.beginPath();g.moveTo(...points[0]);
   for(const point of points.slice(1))g.lineTo(...point);
   g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.stroke();
 };
 const tail=()=>avatarShape(g,skin,[[-4,9],[4,9],[6,17],[12,21],[19,18+sway*2],[17,23+sway*2],[10,25],[2,22],[-3,17]]);
 const wings=()=>{
   for(const side of [-1,1]){
     g.save();g.scale(side,1);
     const tip=-14+sway*1.5;
     avatarShape(g,membrane,[[4,-5],[12,-12],[27,tip],[21,-6],[23,4],[17,1],[14,11],[10,6],[6,10]]);
     line(shadow,1.25,[[5,-4],[12,-9],[27,tip]]);
     line(skin,.85,[[5,-3],[12,-6],[23,4]]);
     line(skin,.85,[[5,-2],[10,1],[14,11]]);
     g.restore();
   }
 };
 if(!rear){tail();if(winged)wings();}
 for(const side of [-1,1])for(const hip of [-3,7]){
   const foot=hip+5+stride*side*(hip<0?1:-1);
   avatarShape(g,shadow,[[side*4,hip-3],[side*8,hip-2],[side*12,foot-3],[side*11,foot],[side*7,foot],[side*6,hip+2]]);
   for(const toe of [8,10,12])line(light,.8,[[side*toe,foot-1],[side*(toe+.5),foot+1]]);
 }
 avatarShape(g,skin,[[-4,-16],[4,-16],[6,-7],[9,1],[7,10],[4,15],[-4,15],[-8,9],[-9,0],[-6,-8]]);
 for(const y of [-5,0,5,10]){
   avatarShape(g,light,[[-2,y],[0,y-2],[2.4,y],[0,y+2]]);
 }
 if(rear){tail();if(winged)wings();}
 if(tame){
   line('#604933',2.3,[[-6,-8],[-2,-6],[2,-6],[6,-8]]);
   line('#efce8a',1,[[-1,-6],[1,-6]]);
 }
 for(const side of [-1,1]){
   avatarShape(g,light,[[side*4,-15],[side*7,-12],[side*9,-15],[side*8,-21],[side*6,-17]]);
 }
 avatarShape(g,skin,[[-6,-14],[-6,-19],[-3,-22],[3,-22],[6,-19],[6,-14],[3,-11],[-3,-11]]);
 for(const side of [-1,1])line(tame?'#f7dc99':'#ffb076',1.5,[[side*3,-16],[side*4,-17]]);
 g.save();g.translate(0,-22);g.scale(1,.72);
 const base=2.1+opening*2.6;
 g.beginPath();g.arc(0,0,base,0,Math.PI*2);g.fillStyle='#30232e';g.fill();
 for(let index=0;index<6;index++){
   g.save();g.rotate(index*Math.PI/3);
   const length=4+opening*7,twist=opening*(1.8+sway*.65);
   avatarShape(g,mouth,[[-1.6,base-.6],[-1.9,base+length*.37],[twist-.7,base+length],[twist+.8,base+length*.74],[1.8,base+length*.26],[1.5,base-.6]]);
   line(light,.53,[[0,base+.6],[twist*.6,base+length*.59]]);
   g.restore();
 }
 g.restore();
}

function drawMesaCreature(g,design,stride,key,time=null,rear=false,attacking=false){
 const profile=mesaCreatureProfiles[key];
 const {scale,seed}=design;
 const form=profile?.form||design.form,color=profile?.color||design.color;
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
 const trumpet=trumpetDragonVariant(key);
 if(rear&&(trumpet||form!=='humanoid'))g.rotate(Math.PI);
 if(trumpet){
   drawTrumpetDragon(g,trumpet,design.seed,stride,time,rear,attacking);
   g.restore();
   return;
 }
 if(form==='mist'){
   g.save();
   for(let i=0;i<3;i++){
     const x=-9+i*9+sway(i,3),y=10+i*2;
     const haze=g.createRadialGradient(x,y,1,x,y,14);
     haze.addColorStop(0,'#83b8c650');haze.addColorStop(1,'#83b8c600');
     g.fillStyle=haze;g.fillRect(x-14,y-14,28,28);
   }
   g.restore();
   if(!rear)limb([[1,9],[7,13],[14,14+sway(1,2)],[20,10+sway(2,2)]],3.4);
   for(const side of [-1,1]){
     const step=side*stride;
     limb([[side*5,4],[side*10,7],[side*14,13-step]],3.3);
     limb([[side*5,-3],[side*10,-1],[side*15,4+step]],3.8);
     ellipse(side*15,4+step,2.8,1.3,'#789aa5',side*.42);
     detail('#b8cdd4',.65,[[side*15,4+step],[side*16.5,5.6+step]]);
   }
   ellipse(0,2,7.8,12,color);
   if(rear)limb([[1,9],[7,13],[14,14+sway(1,2)],[20,10+sway(2,2)]],3.4);
   avatarShape(g,'#87a7b5',[[-7,-3],[-2,-9],[4,-8],[7,-3],[4,3],[0,7],[-3,3]]);
   avatarShape(g,'#344b5d',[[-7,-9],[-9,-17],[-3,-14],[3,-14],[9,-17],[7,-9],[4,-4],[-4,-4]]);
   avatarShape(g,'#9ab2bb',[[-4,-7],[4,-7],[2,-3],[-2,-3]]);
   g.save();g.shadowBlur=4;g.shadowColor='#5ffff5';
   ellipse(-3,-10,1.5,.85,'#9affed',.22);
   ellipse(3,-10,1.5,.85,'#9affed',-.22);
   g.restore();
 }else if(key==='cila'){
   for(let i=0;i<6;i++){
     g.save();g.rotate(i*Math.PI/3-.14);
     const tip=sway(i*1.65,1.6);
     limb([[4,0],[10,-2],[17,tip*.5],[24,1+tip]],3.5);
     detail('#463946',.8,[[8,.4],[13,.6],[18,1+tip*.55],[22,2+tip*.8]]);
     g.strokeStyle='#dbc09a70';g.lineWidth=.65;g.beginPath();
     g.moveTo(8,-1);g.quadraticCurveTo(15,-1,22,tip);g.stroke();
     ellipse(24,1+tip,3.3,2.2,'#866a4c');
     eye(25,tip);
     g.restore();
   }
   ellipse(0,0,9,7.4,'#906a62');
   ellipse(-2,-2,5.6,4,'#b48a74');
   detail('#e3b89a91',.65,[[-6,-2],[-4,-4],[-.5,-4.5]]);
   detail('#604752',.8,[[-6,3],[-2,5],[2,5],[5,3]]);
   for(const [x,y] of [[-4,-2],[0,-4],[3,0],[-1,3]])ellipse(x,y,1.05,.75,'#77554e');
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
 }else if(key==='lagarto_de_galeria'||key==='predador_couracado'){
   if(!rear)limb([[1,9],[5,15],[13,19],[21,16]],4.2);
   for(const side of [-1,1])for(const y of [-3,6]){
     limb([[side*5,y],[side*10,y+2],[side*13,y+6+side*stride*.4]],3.2);
     ellipse(side*13,y+6+side*stride*.4,2.5,1.5,'#647459');
   }
   ellipse(0,3,8,11,color);
   if(rear)limb([[1,9],[5,15],[13,19],[21,16]],4.2);
   for(const y of [-4,0,4,8]){
     avatarShape(g,'#7f8860',[[-5,y],[-3,y-2],[3,y-2],[5,y],[0,y+2]]);
     detail('#c4c79d92',.65,[[-3,y-1],[0,y-1],[2.5,y-.7]]);
   }
   avatarShape(g,'#8d936d',[[-6,-4],[-6,-10],[-3,-15],[4,-15],[7,-10],[5,-5]]);
   eye(-3.5,-10);eye(3.5,-10);
 }else if(form==='insect'){
   // Three visibly jointed pairs of legs, anchored under the segmented shell.
   for(const side of [-1,1])for(let pair=0;pair<3;pair++){
     const root=-3+pair*5,step=stride*side*(pair%2?1:-1)*.55;
     const knee=[side*(10+pair*.7),root-3+step],foot=[side*(15-pair*.4),root+2+step];
     limb([[side*5,root],knee,foot],2.5);
     ellipse(...knee,1.75,1.35,shell);
     detail(edge,.65,[[side*6,root-1],[knee[0]-.7*side,knee[1]-.6]]);
     detail('#293638',1,[foot,[foot[0]+side*1.6,foot[1]+1]]);
   }
   plate([[-8,0],[-10,5],[-8,12],[-4,16],[3,17],[8,13],[10,6],[7,0]],color);
   for(const side of [-1,1]){
     plate([[0,1],[side*6,0],[side*9,5],[side*7,12],[side*3,16],[0,16]],color);
     detail(edge,.7,[[side*3,3],[side*5,5],[side*5,10]]);
     for(const y of [6,10,13])detail('#253037a0',.65,[[side*.9,y+1],[side*4,y],[side*6,y-.5]]);
   }
   plate([[-6,-8],[5,-8],[8,-4],[6,2],[0,4],[-6,2],[-8,-4]],shell);
   detail(edge,.8,[[-5,-5],[0,-6],[4,-5]]);
   for(const side of [-1,1]){
     const twitch=sway(side,1.3);
     detail('#28363b',1.45,[[side*3,-12],[side*6,-16],[side*9,-18+twitch]]);
     detail(edge,.65,[[side*6,-16],[side*9,-18+twitch]]);
   }
   plate([[-5,-8],[-6,-12],[-3,-15],[3,-15],[6,-12],[5,-8],[0,-6]],color);
   if(!rear){
     for(const side of [-1,1]){
       plate([[side*2,-13],[side*4,-14],[side*5,-11],[side*2,-11]],shell);
       eye(side*3.4,-12);
       detail('#d6c5a2',.85,[[side*3,-14],[side*2,-16],[side,-16]]);
     }
   }else detail(edge,.7,[[-3,-11],[0,-12],[3,-11]]);
 }else if(form==='humanoid'){
   const infected=/errante_parasitado|carnical_dominante|inchado_pustulento/.test(key);
   const torso=infected?'#665349':color;
   if(infected){
     limb([[4,-6],[11,-12],[15,-8]],2.2);
     ellipse(10,-9,3.2,2.2,'#98685a',.5);
   }
   for(const side of [-1,1]){
     const step=side*stride;
     limb([[side*4,4],[side*6,10],[side*8,15+step]],4.3);
     limb([[side*6,-6],[side*11,0],[side*13,7-step*.45]],3.8);
     plate([[side*5,7],[side*8,8],[side*10,15+step],[side*7,17+step]],torso);
     ellipse(side*11,0,1.9,1.65,shell);
     plate([[side*10,0],[side*12,-.5],[side*15,5-step*.45],[side*13,8-step*.45],[side*11,6-step*.45]],color);
     plate([[side*5,-8],[side*9,-9],[side*11,-6],[side*9,-3],[side*5,-4]],color);
   }
   plate([[-8,-8],[-3,-10],[4,-10],[8,-8],[7,-1],[3,6],[0,8],[-5,5],[-7,0]],torso);
   if(rear){
     detail(edge,.95,[[-5,-5],[-2,-2],[0,-2],[2,-2],[5,-5]]);
     detail('#28363b',1,[[0,-7],[0,0],[0,5]]);
   }else{
     plate([[-5,-6],[0,-4],[5,-6],[5,-1],[0,4],[-4,0]],infected?'#a37460':color);
     detail(edge,.75,[[-4,-5],[-1,-3],[1,-3],[4,-5]]);
     detail('#273a418a',.8,[[-3,2],[0,3],[3,2]]);
   }
   plate([[-5,-11],[-6,-15],[-3,-18],[2,-18],[5,-16],[6,-12],[3,-8],[-3,-8]],infected?'#aa9772':color);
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
 }else{
   const wings=()=>{for(const side of [-1,1]){
     const tip=-13+sway(side*.65,2.4)+(time===null?0:Math.sin(time/115+seed)*2.6);
     avatarShape(g,'#83a6a6b8',[[side*3,1],[side*10,-10],[side*20,tip],[side*16,-3],[side*20,5],[side*7,6]]);
     g.strokeStyle='#314a51';g.lineWidth=.75;g.beginPath();
     g.moveTo(side*5,1);g.quadraticCurveTo(side*12,-2,side*19,tip+1);
     g.moveTo(side*7,2);g.lineTo(side*18,4);g.stroke();
     detail('#c6e3dd9c',.65,[[side*8,-6],[side*12,-8],[side*17,tip+2]]);
   }};
   const tailLayer=()=>{
     const tail=sway(1.2,2.7);
     limb([[7,7],[14,11+tail*.5],[20,9+tail]],3);
   };
   const appendages=()=>{
     if(form==='winged')wings();
     if(form==='reptile'||form==='beast')tailLayer();
   };
   if(!rear)appendages();
   const mechanical=key==='cao_de_sucata';
   const legCount=form==='winged'?1:2;
   for(const side of [-1,1])for(let i=0;i<legCount;i++){
     const y=i*5;
     const foot=[side*(13+i),y+4+side*stride];
     limb([[side*5,y],[side*(11+i),y-2],foot],3);
     ellipse(side*(11+i),y-2,1.65,1.5,shell);
     for(const toe of [-.9,.9])detail(edge,.6,[[foot[0]+toe,foot[1]],[foot[0]+toe+side,foot[1]+1.8]]);
   }
   ellipse(0,5,9,10,color);
   if(rear)appendages();
   if(mechanical){
     avatarShape(g,'#7f9398',[[-6,1],[6,1],[7,8],[3,13],[-5,12]]);
     ellipse(0,6,2.4,1.5,'#7ed0c3');
     ellipse(-3,-10,1.1,.6,'#a2fff1');ellipse(3,-10,1.1,.6,'#a2fff1');
   }else{
     ellipse(-2,3,4,6,'#ffffff24',-.29);
     if(form==='beast'||form==='reptile'){
       detail('#dae0ba81',.75,[[-6,1],[-4,-2],[-1,-2],[1,-1]]);
       detail('#2235378c',.7,[[5,5],[4,10],[2,12]]);
     }
   }
   if(form==='reptile')for(const y of [0,4,8]){
     plate([[-6,y],[-2,y-1.7],[3,y-1.7],[6,y],[3,y+2.2],[-3,y+2.2]],color);
     detail(edge,.55,[[-3,y-.4],[0,y-.9],[2,y-.5]]);
   }
   if(mechanical){
     avatarShape(g,'#819093',[[-7,-6],[-5,-13],[4,-13],[7,-8],[4,-4],[-4,-4]]);
     avatarShape(g,'#465b61',[[-4,-9],[4,-9],[5,-13],[-4,-13]]);
   }else if(form==='reptile'){
     plate([[-6,-5],[-5,-10],[-3,-15],[3,-15],[5,-10],[6,-5],[3,-2],[-3,-2]],color);
     detail(edge,.7,[[-2,-12],[0,-13],[2,-12]]);
   }else if(form==='beast'){
     plate([[-6,-6],[-6,-11],[-3,-14],[3,-14],[6,-11],[6,-6],[3,-3],[-3,-3]],color);
     if(!rear)ellipse(0,-11,2.45,1.25,shell);
   }else ellipse(0,-6+sway(.8,.38),5.7,5.2,color);
   if(form==='beast')for(const side of [-1,1])limb([[side*3,-8],[side*6,-14],[side*8,-13]],1.6);
   if(time===null||(time+seed*19)%3900>145){
     eye(-2.6,-8);eye(2.6,-8);
   }else{
     g.strokeStyle='#523f38';g.lineWidth=1;g.beginPath();
     g.moveTo(-4,-8);g.lineTo(-1.2,-8);g.moveTo(1.2,-8);g.lineTo(4,-8);g.stroke();
   }
 }
 g.restore();
}


function creatureArtKey(ent){
 return (ent.mesaSourceSheet?.nome||ent.name).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
   .toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
}

function creatureRenderScale(ent){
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
