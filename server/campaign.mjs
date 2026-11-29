import {createHash, randomBytes, timingSafeEqual} from 'node:crypto';
import {readFile, rename, writeFile} from 'node:fs/promises';

const digest = value => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(24).toString('base64url');
const actions = new Set(['input','buy','interact','equip','shoot','push','inspect','trim','dig','jump','hen','message','message-read','light','armor-helmet','reminder']);
const problem = (status, code) => Object.assign(new Error(code), {status, code});

export async function openCampaign({file, engine, adminKey}) {
 if (typeof adminKey !== 'string' || adminKey.length < 32) throw Error('MESA_ADMIN_KEY must contain at least 32 characters.');
 let data = {revision:0, snapshot:null, invites:{}};
 try { data = JSON.parse(await readFile(file,'utf8')); }
 catch (error) { if (error.code !== 'ENOENT') throw error; }
 if (data.snapshot) await engine.load(data.snapshot);
 const players = new Map();
 let queue = Promise.resolve();
 const commit = async next => {
  await writeFile(file+'.tmp',JSON.stringify(next),{mode:0o600});
  await rename(file+'.tmp',file);
  data = next;
 };
 const authorize = secret => {
  if (!timingSafeEqual(Buffer.from(digest(secret || '')),Buffer.from(digest(adminKey)))) throw problem(401,'admin-required');
 };
 const handle = async (operation, secret, body) => {
  const now = Date.now();
  for (const [session, player] of players) if (now-player.seen > 1800000) players.delete(session);
  if (operation === 'login') {
   if (!data.snapshot || !/^[A-Za-z0-9_-]{32}$/.test(body.code)) throw problem(401,'invalid-code');
   const actorId = data.invites[digest(body.code)];
   const snapshot = actorId && await engine.view(actorId);
   if (!snapshot) throw problem(401,'invalid-code');
   for (const [session, player] of players) if (player.actorId === actorId) players.delete(session);
   const session = token();
   players.set(session,{actorId,seen:now,inputAt:0,lastScene:JSON.stringify(snapshot.scene)});
   return {session,snapshot};
  }
  if (operation === 'play') {
   const player = players.get(secret);
   if (!player) throw problem(401,'invalid-session');
   player.seen = now;
   if (body.action !== undefined) {
    if (!actions.has(body.action) || !body.data || typeof body.data !== 'object') throw problem(400,'invalid-command');
    if (body.action === 'input' && now-player.inputAt<35) throw problem(429,'too-fast');
    if (body.action !== 'input' && now-(player.actionAt||0)<100) throw problem(429,'too-fast');
    if (body.action !== 'input') player.actionAt=now;
    await engine.command(player.actorId,body.action,body.data,player.inputAt);
    if (body.action === 'input') player.inputAt = now;
    const snapshot = await engine.snapshot();
    if (snapshot !== data.snapshot) {
     try { await commit({...data, snapshot, revision:data.revision+1}); }
     catch (error) { await engine.load(data.snapshot); throw error; }
    }
   }
   const snapshot = await engine.view(player.actorId);
   if (!snapshot) throw problem(401,'invalid-session');
   const scene = JSON.stringify(snapshot.scene);
   if (scene === player.lastScene) delete snapshot.scene;
   player.lastScene = scene;
   return {snapshot};
  }
  authorize(secret);
  if (operation === 'read') return {revision:data.revision, snapshot:data.snapshot};
  if (operation === 'publish') {
   if (body.revision !== data.revision) throw problem(409,'campaign-changed');
   if (typeof body.snapshot !== 'string') throw problem(400,'invalid-campaign');
   let parsed;
   try { parsed = JSON.parse(body.snapshot); }
   catch { throw problem(400,'invalid-campaign'); }
   if (!parsed?.scenes?.[parsed.activeSceneId]?.floors || !Array.isArray(parsed.entities)) throw problem(400,'invalid-campaign');
   try {
    await engine.load(body.snapshot);
    await commit({...data,snapshot:await engine.snapshot(),revision:data.revision+1});
   } catch (error) {
    if (data.snapshot) await engine.load(data.snapshot);
    throw error;
   }
   return {revision:data.revision};
  }
  if (operation === 'invite') {
   if (!data.snapshot || !await engine.view(body.actorId)) throw problem(404,'unknown-character');
   const code = token();
   const invites = Object.fromEntries(Object.entries(data.invites).filter(([,actor])=>actor!==body.actorId));
   invites[digest(code)] = body.actorId;
   await commit({...data,invites});
   for (const [session, player] of players) if (player.actorId===body.actorId) players.delete(session);
   return {code};
  }
  throw problem(404,'unknown-operation');
 };
 return (operation, secret, body={}) => {
  const result = queue.then(()=>handle(operation,secret,body));
  queue = result.catch(()=>{});
  return result;
 };
}
