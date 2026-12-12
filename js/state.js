function createEmptyFloor(baseTerrain = null) {
  return {
    baseTerrain,
    terrainBounds: { x: 80, y: 60, w: 680, h: 480 },
    bounds: { x: 80, y: 60, w: 680, h: 480 }, // Mapa inicial compacto e expansível
    areas: [],
    walls: [],
    buildings: [],
    caves: [],
    doors: [],
    windows: [],
    stairs: [],
    props: [],
    chests: [],
    openings: []
  };
}

// CASA 100% RETANGULAR E ALINHADA (SEM INCLINAÇÃO)
function buildHouseScene(name = 'Casa de 2 Andares') {
  const f0 = createEmptyFloor('grass');
  f0.bounds = { x: 70, y: 50, w: 860, h: 640 };
  f0.terrainBounds = {...f0.bounds};

  const f1 = createEmptyFloor(null);
  f1.bounds = { x: 140, y: 150, w: 510, h: 410 };
  f1.terrainBounds = {...f1.bounds};

  // Trilha de terra e rio vertical com ponte alinhada
  f0.areas.push(
    { x: 356, y: 556, w: 68, h: 125, mat: 'dirt' },
    { x: 644, y: 422, w: 120, h: 48, mat: 'dirt' },
    { x: 760, y: 50, w: 112, h: 640, mat: 'water' },
    { x: 754, y: 406, w: 124, h: 80, mat: 'bridge' }
  );

  // Sala de madeira em tábuas + sala lateral quadriculada + tapete
  f0.areas.push(
    { x: 140, y: 160, w: 364, h: 400, mat: 'wood' },
    { x: 504, y: 160, w: 144, h: 400, mat: 'checker' },
    { x: 244, y: 312, w: 176, h: 144, mat: 'carpet' }
  );

  // Paredes ortogonais exatas (90 graus)
  f0.walls.push(
    { x1: 140, y1: 160, x2: 648, y2: 160 },
    { x1: 140, y1: 160, x2: 140, y2: 560 },
    { x1: 648, y1: 160, x2: 648, y2: 560 },
    { x1: 504, y1: 160, x2: 504, y2: 362 },
    { x1: 504, y1: 430, x2: 504, y2: 560 },
    { x1: 140, y1: 560, x2: 356, y2: 560 },
    { x1: 424, y1: 560, x2: 648, y2: 560 }
  );

  f0.doors.push(
    { x: 390, y: 560, open: false, keyId: '', orient: 'h' },
    { x: 504, y: 396, open: false, keyId: 'chave_dourada', orient: 'v' }
  );

  // 2º Andar alinhado sobre a casa
  f1.areas.push({ x: 140, y: 160, w: 508, h: 400, mat: 'wood' });
  f1.walls.push(
    { x1: 140, y1: 160, x2: 648, y2: 160 },
    { x1: 140, y1: 160, x2: 140, y2: 560 },
    { x1: 648, y1: 160, x2: 648, y2: 560 },
    { x1: 140, y1: 560, x2: 648, y2: 560 }
  );
  f1.windows.push({ x: 310, y: 560, orient: 'h' }, { x: 470, y: 560, orient: 'h' }, { x: 648, y: 340, orient: 'v' });

  // Escada bidirecional
  f0.stairs.push({ x: 204, y: 236, dir: 'up', label: '→ 2º' });
  f1.stairs.push({ x: 204, y: 236, dir: 'down', label: '→ 1º' });
  f1.openings.push({ x: 168, y: 184, w: 72, h: 104 });

  // Móveis, árvores variadas e pedras
  f0.props.push(
    { x: 372, y: 202, type: 'hearth', rot: 0 },
    { x: 336, y: 382, type: 'table', rot: 0 },
    { x: 274, y: 384, type: 'chair', rot: 0 },
    { x: 206, y: 508, type: 'barrel', rot: 0 },
    { x: 448, y: 586, type: 'bush', rot: 0 },
    { x: 692, y: 256, type: 'rock', rot: 0 },
    { x: 896, y: 544, type: 'rock', rot: 0 },
    { x: 96, y: 136, type: 'tree', rot: 0 },
    { x: 96, y: 620, type: 'pine', rot: 0 },
    { x: 896, y: 210, type: 'fruitTree', rot: 0 }
  );

  f1.props.push(
    { x: 580, y: 230, type: 'bed', rot: 0 },
    { x: 580, y: 470, type: 'bookshelf', rot: 0 },
    { x: 178, y: 408, type: 'sofa', rot: 1 }
  );

  f0.chests.push({ x: 598, y: 396, opened: false, keyId: '', loot: ['Elixir Estelar', '120 Moedas'] });
  f1.chests.push({ x: 585, y: 310, opened: false, keyId: '', loot: ['chave_dourada', 'Diário Antigo'] });

  return { name, style: 'normal', floors: [f0, f1] };
}

function buildDesertRuinsScene(name = 'Ruínas do Deserto') {
  const f0 = createEmptyFloor('sand');
  f0.bounds = { x: 120, y: 120, w: 680, h: 460 };
  f0.terrainBounds = {...f0.bounds};
  const f1 = createEmptyFloor(null);

  f0.areas.push({ x: 260, y: 180, w: 420, h: 320, mat: 'checker' });
  f0.walls.push(
    { x1: 260, y1: 180, x2: 680, y2: 180 },
    { x1: 260, y1: 180, x2: 260, y2: 500 },
    { x1: 680, y1: 180, x2: 680, y2: 500 },
    { x1: 260, y1: 500, x2: 435, y2: 500 },
    { x1: 505, y1: 500, x2: 680, y2: 500 }
  );
  f0.doors.push({ x: 470, y: 500, open: false, keyId: '', orient: 'h' });
  f0.props.push(
    { x: 165, y: 210, type: 'rock', rot: 0 },
    { x: 185, y: 510, type: 'rock', rot: 0 },
    { x: 745, y: 310, type: 'bush', rot: 0 },
    { x: 430, y: 340, type: 'table', rot: 0 }
  );
  f0.chests.push({ x: 590, y: 280, opened: false, keyId: '', loot: ['Relíquia Solar', '80 Moedas'] });

  return { name, style: 'normal', floors: [f0, f1] };
}

function createInitialState() {
  return {
    mode: 'architect',
    currentFloor: 0,
    timeOfDay: 'day',
    windStrength: .35,
    tool: 'floor',
    material: 'grass',
    propType: 'tree',
    buildStyle: 'normal',
    propColor:'#a35d64',
    wallWidth:16,
    tileConfig:{material:'ceramic',pattern:'checker',size:32,color1:'#667388',color2:'#a9b7bf'},
    stairShape:'straight',
    stairMaterial:'wood',
    wallCustomColor:false,
    brush: {shape:'redondo',size:32,texture:'solida',mat:'grass'},
    rotation: 0,
    selectedEntityId: 'pc_1',
    selectedWallIdx: null,
    camera: { x: 24, y: 12, zoom: 1 },
    activeSceneId: 'scene_1',
    modeScenes: {architect:'scene_1',gm:'scene_1'},
    gmTransferIds: ['pc_1','pc_2'],
    scenes: {
      scene_1: buildHouseScene('Casa de 2 Andares'),
      scene_2: buildDesertRuinsScene('Ruínas do Deserto')
    },
    entities: [
      {
        id: 'pc_1', type: 'pc', name: 'Sir Aldric', role: 'Explorador', icon: '🛡️', color: '#4f8cff',
        sceneId: 'scene_1', floor: 0, x: 372, y: 635, hp: 24, maxHp: 24, hunger: 85, attitude: 'Aliado',
        speech: '', speechTimer: 0,
        attrs: { FOR: 14, DES: 16, CON: 13, INT: 12, SAB: 14, CAR: 11 },
        skills: ['Furtividade +5', 'Percepção +4', 'Arrombamento +4'],
        powers: ['Passo Sombrio', 'Olhar Aguçado'],
        inventory: ['Espada Curta', 'Lanterna de Óleo', 'Ração']
      },
      {
        id: 'pc_2', type: 'pc', name: 'Lyra', role: 'Arcanista', icon: '✨', color: '#3ec483',
        sceneId: 'scene_1', floor: 0, x: 422, y: 635, hp: 18, maxHp: 18, hunger: 90, attitude: 'Aliado',
        speech: '', speechTimer: 0,
        attrs: { FOR: 8, DES: 14, CON: 12, INT: 17, SAB: 15, CAR: 13 },
        skills: ['Arcanismo +6', 'História +5', 'Investigação +5'],
        powers: ['Raio Arcano', 'Detectar Magia'],
        inventory: ['Cajado Arcano', 'Grimório', 'Poção']
      },
      {
        id: 'npc_1', type: 'npc', name: 'Mestre Tobias', role: 'Conselheiro', icon: '🎭', color: '#17a2b8',
        sceneId: 'scene_1', floor: 0, x: 244, y: 376, hp: 22, maxHp: 22, hunger: 75, attitude: 'Aliado',
        speech: 'A chave dourada abre a porta da sala ao lado.', speechTimer: 360,
        attrs: { FOR: 9, DES: 12, CON: 11, INT: 16, SAB: 15, CAR: 14 },
        skills: ['Conhecimento +6', 'Persuasão +5'],
        powers: ['Conselho Sábio'],
        inventory: ['Cachimbo', 'Pergaminho']
      }
    ]
  };
}

let state = null;

function getScene() {
  return state.scenes[state.activeSceneId];
}

function init() {
  const saved = guestPage||workshopPreview?null:startupMesaBank||localStorage.getItem(mesaLocalBankKey);
  state = parseMesaBank(saved) || createInitialState();
  if(personalWorkshop&&!saved){
    const name=sessionLabel('Casa e jardim','房屋与花园');
    state.scenes={scene_1:{name,style:'normal',floors:[createEmptyFloor('grass')]}};
    state.entities=[];
    state.selectedEntityId=null;
  }
  if(!personalWorkshop)installVaelkorFacility();
  migrateFixedTerrain();
  repairHouseChest();
  if(!personalWorkshop){installCalicoSanctuary();installRiverRuins();}
  migrateBuildStyles();
  for(const scene of Object.values(state.scenes||{})){refreshStairDestinationLinks(scene);repairExistingStairLandings(scene);}
  migrateModeScenes();
  migrateD100Characters();
  clearTransientStairClimbs(state.entities);
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  setupInputs();
  setMode(!guestPage&&!personalWorkshop&&mesaPageParams.has('mestre')?'gm':state.mode||'architect');
  logEvent(`Cenário ativo: ${getScene().name}.`);
  if(mesaBankRecoveryStatus){logEvent(mesaBankRecoveryStatus);setMesaCloudStatus(mesaBankRecoveryStatus);}
  initPlayerSession();
  requestAnimationFrame(gameLoop);
}

function refreshSceneSelect() {
  syncWeatherControl();
  const sel = document.getElementById('sceneSelect');
  document.getElementById('deleteMapButton').disabled=Object.keys(state.scenes).length<=1;
  sel.replaceChildren(...Object.entries(state.scenes).map(([id, sc]) =>
    new Option(sc.name, id, false, id === state.activeSceneId)
  ));
  document.getElementById('activeSceneTag').textContent = getScene().name;
  const styleSelect = document.getElementById('sceneStyleSelect');
  if(styleSelect) styleSelect.value = state.buildStyle || 'normal';
  renderGmPullList();
}

function onSceneSelectChange(id) {
  if (state.mode === 'architect') {
    state.activeSceneId = id;
    state.modeScenes.architect = id;
    selectedMapObject=null;architectSelections=[];architectSelectionGesture=null;
    state.currentFloor = 0;
    state.selectedWallIdx = null;
    updateFloorLabel();
    refreshSceneSelect();
  } else if(state.mode==='gm'){
    gmSwitchScene(id);
  }
}

function createNewSceneAsArchitect(terrain='grass', width=540, length=400, water=null, requestedName=null) {
  if(personalWorkshop){
    worldNotice(sessionLabel('A oficina tem um mapa próprio. Edite o terreno desse mapa.','个人建造区只有一张地图，你可以编辑这张地图的地形。'));
    return;
  }
  const input = document.getElementById('newSceneName');
  const name = (requestedName ?? input.value.trim()) || `Cenário ${Object.keys(state.scenes).length + 1}`;
  beginEdit();
  const id = 'scene_' + Date.now();
  const f0 = createEmptyFloor(terrain);
  f0.water=water;
  f0.bounds = { x: 120, y: 100, w: width, h: length };
  f0.terrainBounds = {...f0.bounds};
  state.scenes[id] = { name, style: getScene()?.style || 'normal', floors: [f0, createEmptyFloor(null)] };
  state.activeSceneId = id;
  state.modeScenes.architect = id;
  state.currentFloor = 0;
  state.selectedWallIdx = null;
  input.value = '';
  updateFloorLabel();
  refreshSceneSelect();
  finishEdit();
  saveBank();
  logEvent(`🏛️ Novo cenário criado: "${name}".`);
}

async function saveCurrentSceneToBank() {
  if(!saveBank()||personalWorkshop)return;
  if(!mesaCloud?.auth.currentUser){
    openMesaCloud();
    setMesaCloudStatus('Cópia local salva. Entre para salvar no site.');
    return;
  }
  if(!await runMesaCloudBank('save')){
    openMesaCloud();
    return;
  }
  const button=document.getElementById('saveMapButton');
  button.textContent='✓ Salvo no site';
  setTimeout(()=>{button.textContent='💾 Salvar mapa';},2500);
}
function playMapSavedSound(){
  // Só toca após um salvamento manual concluído, dentro do gesto do usuário.
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    const volume=.075*audioLevels.master*audioLevels.effects;
    if(!Audio||soundMuted||volume<=.0001)return;
    const audio=new Audio(),now=audio.currentTime;
    for(const [index,note] of [523.25,659.25,783.99].entries()){
      const osc=audio.createOscillator(),gain=audio.createGain();
      const start=now+index*.075;
      osc.type='sine';osc.frequency.value=note;
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(volume,start+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.18);
      osc.connect(gain);gain.connect(audio.destination);
      osc.start(start);osc.stop(start+.19);
    }
    // Evita acumular contextos após muitos salvamentos.
    setTimeout(()=>audio.close().catch(()=>{}),800);
  }catch(error){console.warn('Som de salvamento indisponível:',error);}
}

function duplicateCurrentScene() {
  beginEdit();
  const cur = getScene();
  const id = 'scene_' + Date.now();
  const copy = JSON.parse(JSON.stringify(cur));
  copy.name = `${cur.name} (Cópia)`;
  state.scenes[id] = copy;
  state.activeSceneId = id;
  state.modeScenes.architect = id;
  refreshSceneSelect();
  finishEdit();
  saveBank();
}

function deleteCurrentScene(){
  if(state.mode!=='architect')return;
  const id=state.activeSceneId;
  const remaining=Object.keys(state.scenes).filter(key=>key!==id);
  if(!remaining.length)return;
  const message=translateSiteText('Excluir este mapa? Seus personagens irão para a reserva.');
  if(!confirm(getScene().name+'\n\n'+message))return;
  beginEdit();
  delete state.scenes[id];
  state.activeSceneId=remaining[0];
  state.modeScenes.architect=state.activeSceneId;
  migrateModeScenes();
  for(const entity of state.entities){
    if(entity.sceneId!==id)continue;
    entity.sceneId=null;entity.floor=0;
    entity.sleepBed=null;entity.sleepPose=null;entity.sleepRest=null;
    delete entity.seatPose;
    delete entity.stairClimb;
  }
  state.currentFloor=0;state.selectedWallIdx=null;selectedMapObject=null;
  architectSelections=[];architectPropertyTarget=null;
  updateFloorLabel();refreshSceneSelect();updateSelectedWallBar();updateUI();centerMap();
  finishEdit();saveBank();
}

function renderGmPullList(){
 const select=document.getElementById('gmRosterSelect');
 if(!select)return;
 const previous=select.value;
 const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const query=normalize(document.getElementById('gmRosterSearch').value.trim());
 const groups=[['Jogadores','玩家角色'],['NPCs','非玩家角色'],['Criaturas','生物']].map(([pt,zh])=>{
   const group=document.createElement('optgroup');group.label=sessionLabel(pt,zh);return group;
 });
 const calico=state.entities.filter(ent=>!ent.spawnedFrom&&ent.creature&&creatureArtKey(ent)==='macaco_de_calico');
 const calicoTemplate=calico.find(ent=>!ent.sceneId)||calico[0];
 for(const ent of state.entities){
   if(ent.creature?.nesRow!=null||ent.spawnedFrom||
      calico.includes(ent)&&ent!==calicoTemplate||!normalize(ent.name).includes(query))continue;
   const group=ent.type==='pc'?0:combatCreature(ent)?2:1;
   groups[group].append(new Option(ent.name,ent.id));
 }
 select.replaceChildren(...groups.filter(group=>group.children.length));
 if([...select.options].some(option=>option.value===previous))select.value=previous;
 refreshGmRosterPreview();
}
function refreshGmRosterPreview(){
 const id=document.getElementById('gmRosterSelect').value;
 const ent=state.entities.find(actor=>actor.id===id);
 if(gmRosterPlacementId&&gmRosterPlacementId!==ent?.id)setGmRosterPlacement();
 const portrait=document.getElementById('gmRosterPortrait');
 portrait.hidden=!ent;
 document.getElementById('gmRosterPlace').disabled=!ent;
 if(ent)drawCharacterPortrait(portrait.id,ent);
}
function setGmRosterPlacement(actor=null){
 gmRosterPlacementId=actor?.id??null;
 if(state.mode==='gm')document.getElementById('hudStatus').textContent=actor?
  'Clique ou toque no mapa para colocar: '+actor.name:
  'Modo Mestre · Arraste a prévia ou use Colocar.';
}
function armGmRosterPlacement(id=document.getElementById('gmRosterSelect').value){
 const actor=state.entities.find(ent=>ent.id===id&&ent.creature?.nesRow==null);
 if(state.mode!=='gm'||!actor)return false;
 gmCreatureAttack=null;gmCreatureOrder=null;refreshCreatureCombatControls();
 if(gmRestoreArmed)toggleGmRestore();
 setGmRosterPlacement(actor);
 return true;
}
function gmSwitchScene(targetId){
  if(state.mode!=='gm'||!state.scenes[targetId]||targetId===state.activeSceneId)return;
  beginEdit();
  migrateModeScenes();
  state.modeScenes.gm=targetId;
  state.activeSceneId=targetId;
  state.currentFloor=0;
  gmControlledId=null;gmPreviewId=null;setGmRosterPlacement();
  updateFloorLabel();refreshSceneSelect();updateUI();refreshGmFocus();centerMap();
  finishEdit();
}
function saveBank(quiet=false) {
  if(workshopPreview||mesaPreviewActor||cloudPractice)return true;
  if(guestPage)return false;
  try{
    localStorage.setItem(mesaLocalBankKey,snapshotState());
    if(!quiet)logEvent('💾 Cenários salvos neste navegador.');
    return true;
  }catch(error){
    alert('Não foi possível salvar: '+error.message);
    return false;
  }
}

function exportJSON() {
  const data=personalWorkshop?{formato:'mesa-estelar-oficina',versao:1,cena:getScene()}:state;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = personalWorkshop?'oficina-mesa-estelar.json':'banco_cenarios_rpg.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function importWorkshop(data){
  const scene=data?.cena;
  if(data?.formato!=='mesa-estelar-oficina'||data.versao!==1||
     typeof scene?.name!=='string'||!Array.isArray(scene.floors)||!scene.floors.length||
     !scene.floors.every(floor=>floor&&['areas','walls','doors','stairs','props','chests','windows'].every(key=>Array.isArray(floor[key])))){
    throw new Error('Oficina inválida.');
  }
  const workspace={...createInitialState(),scenes:{scene_1:scene},entities:[],selectedEntityId:null};
  if(!workshopPreview&&!confirm(sessionLabel('Substituir a oficina atual pelo arquivo?','用该文件替换当前的个人建造区吗？')))return;
  beginEdit();
  restoreState(JSON.stringify(workspace));
  finishEdit();
  if(!workshopPreview)saveBank();
}

function importJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if(personalWorkshop){importWorkshop(data);return;}
      if(data?.formato==='mesa-estelar-fichas'){importMesaSheets(data);return;}
      if(!data?.scenes||!Array.isArray(data.entities))throw new Error('Banco inválido.');
      beginEdit();
      state = data;
      if(!personalWorkshop)installVaelkorFacility();
      migrateFixedTerrain();
      repairHouseChest();
      if(!personalWorkshop&&state.scenes[RIVER_RUINS])stockRiverRuinsChart();
      migrateBuildStyles();
  for(const scene of Object.values(state.scenes||{})){refreshStairDestinationLinks(scene);repairExistingStairLandings(scene);}
      migrateModeScenes();
      migrateD100Characters();
      clearTransientStairClimbs(state.entities);
      finishEdit();
      state.currentFloor = 0;
      state.selectedWallIdx = null;
      updateFloorLabel();
      refreshSceneSelect();
      updateUI();
      mesaBankWriteBlocked=Boolean(state.recoveredPublishedOnly);
      if(!mesaBankWriteBlocked)resumeCloudCampaignHost().catch(()=>{});
      logEvent('⬆️ Banco de cenários importado.');
    } catch {
      alert('Arquivo JSON inválido.');
    }
  };
  reader.readAsText(file);
}


const undoHistory = [], redoHistory = [];
let editSnapshot = null;
function snapshotState(){ return JSON.stringify(playerHostView?{...state,...playerHostView}:state); }
function beginEdit(){ if(editSnapshot === null) editSnapshot = snapshotState(); }
function finishEdit(){
  if(editSnapshot === null) return;
  if(editSnapshot !== snapshotState()){
    if(state.mode==='architect')invalidateSettledSnow();
    undoHistory.push(editSnapshot);
    if(undoHistory.length > 60) undoHistory.shift();
    redoHistory.length = 0;
  }
  editSnapshot = null;
}
function restoreState(serialized){
  state = JSON.parse(serialized);
  if(!personalWorkshop)installVaelkorFacility();
  migrateFixedTerrain();
  repairHouseChest();
  if(!personalWorkshop){installCalicoSanctuary();installRiverRuins();}
  migrateBuildStyles();
  for(const scene of Object.values(state.scenes||{})){refreshStairDestinationLinks(scene);repairExistingStairLandings(scene);}
  migrateModeScenes();
  migrateD100Characters();
  clearTransientStairClimbs(state.entities);
  dragStart = null; previewRect = null; draggedObj = null;
  selectedMapObject = null; draggingEntity = null; isDragging = false;
  if(typeof architectSelections!=='undefined')architectSelections=[];
  if(typeof architectSelectionGesture!=='undefined')architectSelectionGesture=null;
  if(typeof architectPropertyTarget!=='undefined')architectPropertyTarget=null;
  updateFloorLabel(); setMode(state.mode); refreshSceneSelect(); updateSelectedWallBar(); updateUI();
}
function undoEdit(){
  finishEdit();
  if(!undoHistory.length) return;
  redoHistory.push(snapshotState());
  restoreState(undoHistory.pop());
  logEvent('↶ Última alteração desfeita.');
}
function redoEdit(){
  if(!redoHistory.length) return;
  undoHistory.push(snapshotState());
  restoreState(redoHistory.pop());
  logEvent('↷ Alteração refeita.');
}

function repairHouseChest(){
 const key='chave_dourada';
 for(const scene of Object.values(state.scenes||{})){
  if(scene.houseChestRepaired||!scene.floors?.[0]?.doors.some(d=>d.keyId===key))continue;
  const upstairs=scene.floors[1];
  if(upstairs&&!upstairs.props.some(p=>/sofa/i.test(p.type))&&
     upstairs.areas.some(a=>a.mat==='wood'&&a.x<=154&&a.x+a.w>=202&&a.y<=359&&a.y+a.h>=457)&&
     !upstairs.props.some(p=>Math.abs(p.x-178)<40&&Math.abs(p.y-408)<56)){
   upstairs.props.push({x:178,y:408,type:'sofa',rot:1});
  }
  const chest=upstairs?.chests.find(c=>Math.hypot(c.x-585,c.y-310)<65)||upstairs?.chests.find(c=>!c.keyId&&!c.lockCode);
  if(!chest||chest.keyId||chest.lockCode)continue;
  const keyExists=state.entities.some(ent=>ent.inventory?.includes(key))||
   scene.floors.some(floor=>floor.props.some(p=>p.type==='key'&&p.keyId===key)||
    floor.chests.some(c=>!c.opened&&c.loot?.includes(key)));
  if(!keyExists){
   if(chest.opened)chest.loot=[];
   (chest.loot??=[]).push(key);
   chest.opened=false;
  }
  scene.houseChestRepaired=true;
 }
}

// O tamanho do terreno pintado não depende dos limites de edição.
function migrateFixedTerrain() {
  for (const [sceneId, scene] of Object.entries(state.scenes || {})) {
    for (let i = 0; i < (scene.floors || []).length; i++) {
      const floor = scene.floors[i];
      if (!floor || floor.terrainBounds) continue;
      if (sceneId === 'scene_1' && i === 0) {
        floor.terrainBounds = {x:70,y:50,w:860,h:640};
      } else if (sceneId === 'scene_2' && i === 0) {
        floor.terrainBounds = {x:120,y:120,w:680,h:460};
      } else {
        floor.terrainBounds = floor.bounds ? {...floor.bounds} : {x:80,y:60,w:680,h:480};
      }
    }
  }
}

function setBuildStyle(style) {
  if(state.mode!=='architect' || !['normal','medieval','modern','futurist','arabia'].includes(style))return;
  state.buildStyle=style;
  document.getElementById('sceneStyleSelect').value=style;
  if(typeof renderArchitectLibrary==='function'){
    renderArchitectLibrary();
  }
  logEvent('🧱 '+document.getElementById('sceneStyleSelect').selectedOptions[0].textContent);
}
function migrateBuildStyles(){
  if(!state.buildStyle || state.buildStyle==='downloads')state.buildStyle='normal';
  if(!state.propColor)state.propColor='#a35d64';
  if(!state.wallWidth)state.wallWidth=16;
  if(!state.tileConfig)state.tileConfig={material:'ceramic',pattern:'checker',size:32,color1:'#667388',color2:'#a9b7bf'};
  if(!state.stairShape)state.stairShape='straight';
  if(!state.stairMaterial)state.stairMaterial='wood';
  if(!state.brush)state.brush={shape:'redondo',size:32,texture:'solida',mat:'grass'};
  for(const scene of Object.values(state.scenes||{})){
    const oldStyle=scene.style==='futurist'?'futurist':'normal';
    for(const floor of scene.floors||[]){
      for(const kind of ['walls','doors','windows','stairs','props','chests']){
        for(const item of floor[kind]||[]) if(!item.style)item.style=oldStyle;
      }
    }
    // O estilo do cenário antigo serve apenas para migrar os objetos.
    delete scene.style;
  }
}

function migrateModeScenes(){
  if(!state.modeScenes)state.modeScenes={architect:state.activeSceneId,gm:state.activeSceneId};
  for(const mode of ['architect','gm']){
    if(!state.scenes[state.modeScenes[mode]])state.modeScenes[mode]=state.activeSceneId;
  }
  if(!Array.isArray(state.gmTransferIds))state.gmTransferIds=state.entities.filter(e=>e.type==='pc').map(e=>e.id);
}
