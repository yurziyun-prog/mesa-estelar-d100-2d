import {chromium} from 'playwright';

// Runs the same rules as the existing Mestre browser behind the HTTP API.
export async function startBrowserEngine(url) {
 const browser = await chromium.launch({headless:true});
 try {
  const context = await browser.newContext({viewport:{width:640,height:480}});
  await context.route('**/*',route=>{
   if (new URL(route.request().url()).origin === new URL(url).origin) return route.continue();
   return route.abort();
  });
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForFunction(()=>typeof state!=='undefined' && state?.scenes);
  // Server actions use the existing player command gateway. Rendering and
  // local input loops would otherwise mutate the campaign between commits.
  await page.evaluate(()=>{
   window.requestAnimationFrame=()=>0;
   playerBus.postMessage=()=>{};
   // The HTTP service commits the resulting snapshot before replying.
   saveBank=()=>true;
  });
  return {
   close:()=>browser.close(),
   load:snapshot=>page.evaluate(value=>restoreState(value),snapshot),
   snapshot:()=>page.evaluate(()=>snapshotState()),
   view:(id, includeScene=true)=>page.evaluate(({id,includeScene})=>{
    const actor=state.entities.find(ent=>ent.id===id&&ent.type==='pc'&&state.scenes[ent.sceneId]?.floors[ent.floor]);
    if (!actor) return null;
    const snapshot=playerSnapshot(actor);
    if(!includeScene)delete snapshot.scene;
    return snapshot;
   },{id,includeScene}),
   command:(id,action,data,inputAt)=>page.evaluate(({id,action,data,elapsed})=>{
    if(action==='input'&&!Object.values(data.keys||{}).some(value=>value===true))return;
    performPlayerCommand({actorId:id,keys:{},inputAt:performance.now()-elapsed},action,data);
   },{id,action,data,elapsed:inputAt?Math.max(0,Math.min(120,Date.now()-inputAt)):50})
  };
 } catch(error) {
  await browser.close();
  throw error;
 }
}
