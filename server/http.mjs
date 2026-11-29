import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {mkdir,readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openCampaign} from './campaign.mjs';
import {startBrowserEngine} from './browser-engine.mjs';

const directory=fileURLToPath(new URL('../',import.meta.url));
const dataDirectory=resolve(process.env.MESA_DATA_DIRECTORY||'.mesa-data');
const adminKey=process.env.MESA_ADMIN_KEY;
if (!adminKey || adminKey.length<32) throw Error('Configure MESA_ADMIN_KEY (32+ characters).');
await mkdir(dataDirectory,{recursive:true,mode:0o700});
const contentTypes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.json':'application/json'};
const routes=new Set(['read','publish','invite','login','play']);
const bodyLimit=16*1024*1024;
let operate;
const server=createServer(async (req,res)=>{
 const json=(status,value)=>{
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(value));
 };
 try {
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(path.startsWith('/mesa-session/')){
   const operation=path.slice('/mesa-session/'.length);
   if(req.method!=='POST'||!routes.has(operation))return json(404,{error:'not-found'});
   if(!operate)return json(503,{error:'starting'});
   if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{error:'invalid-content-type'});
   const limit=operation==='publish'?bodyLimit:8192;
   if(Number(req.headers['content-length'])>limit)return json(413,{error:'body-too-large'});
   const chunks=[];let length=0;
   for await (const chunk of req){
    length+=chunk.length;
    if(length>limit)return json(413,{error:'body-too-large'});
    chunks.push(chunk);
   }
   let body;
   try { body=JSON.parse(Buffer.concat(chunks).toString()); }
   catch { return json(400,{error:'invalid-json'}); }
   if(!body||typeof body!=='object'||Array.isArray(body))return json(400,{error:'invalid-json'});
   const secret=req.headers.authorization?.match(/^Bearer ([^ ]+)$/)?.[1];
   return json(200,await operate(operation,secret,body));
  }
  const relative=path==='/'?'index.html':path.slice(1);
  if(!['GET','HEAD'].includes(req.method)||!(/^(assets|css|js)\//.test(relative)||['index.html','favicon.svg'].includes(relative)))return json(404,{error:'not-found'});
  const root=relative.split('/')[0];
  const target=resolve(directory,relative);
  if(relative.includes('/')&&!target.startsWith(resolve(directory,root)+'/'))return json(404,{error:'not-found'});
  if(relative==='index.html'){
   const html=(await readFile(target,'utf8')).replace('</head>',
    '<script src="js/hosted-session.js" defer></script></head>');
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
   res.end(req.method==='HEAD'?undefined:html);
   return;
  }
  const info=await stat(target).catch(()=>null);
  if(!info?.isFile())return json(404,{error:'not-found'});
  res.writeHead(200,{'Content-Type':contentTypes[extname(target)]||'application/octet-stream','Content-Length':info.size,'X-Content-Type-Options':'nosniff'});
  if(req.method==='HEAD')res.end();else createReadStream(target).pipe(res);
 }catch(error){
  if(!error.status)console.error(error);
  if(!res.headersSent)json(error.status||500,{error:error.code||'server-error'});
  else res.destroy();
 }
});
const port=Number(process.env.PORT||8787);
await new Promise(resolve=>server.listen(port,process.env.HOST||'127.0.0.1',resolve));
try {
 const engine=await startBrowserEngine('http://127.0.0.1:'+server.address().port+'/');
 operate=await openCampaign({file:resolve(dataDirectory,'campaign.json'),engine,adminKey});
 console.log('Mesa Estelar online on port '+server.address().port);
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async ()=>{
  await engine.close();
  server.closeAllConnections();
  server.close();
 });
}catch(error){server.close();throw error;}
