import {test} from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {openCampaign} from './campaign.mjs';

function testEngine(){
 let world;
 return {
  load:async snapshot=>{world=JSON.parse(snapshot);},
  snapshot:async()=>JSON.stringify(world),
  view:async id=>{
   if(!world.entities.some(actor=>actor.id===id))return null;
   return {selectedEntityId:id,scene:world.scenes.house,entities:world.entities};
  },
  command:async(id,action,data)=>{
   if(action==='input')world.entities.find(actor=>actor.id===id).x+=data.keys.d?1:0;
  }
 };
}

test('players enter without a Mestre connection, share progress and can return after restart',async t=>{
 const directory=await mkdtemp(resolve(tmpdir(),'mesa-campaign-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const adminKey='test-only-secret-'.repeat(3);
 const file=resolve(directory,'campaign.json');
 const open=()=>openCampaign({file,engine:testEngine(),adminKey});
 let service=await open();
 const snapshot=JSON.stringify({activeSceneId:'house',scenes:{house:{floors:[{}]}},
  entities:[{id:'a',x:0},{id:'b',x:0}]});
 await assert.rejects(service('read','wrong'),{code:'admin-required'});
 assert.equal((await service('publish',adminKey,{snapshot,revision:0})).revision,1);
 const {code}=await service('invite',adminKey,{actorId:'a'});
 const other=(await service('invite',adminKey,{actorId:'b'})).code;
 const first=await service('login','',{code});
 const second=await service('login','',{code:other});
 await service('play',first.session,{action:'input',data:{keys:{d:true},actorId:'b'}});
 const observed=await service('play',second.session);
 assert.deepEqual(observed.snapshot.entities,[{id:'a',x:1},{id:'b',x:0}]);
 assert.equal(observed.snapshot.scene,undefined);
 await assert.rejects(service('publish',adminKey,{snapshot,revision:1}),{code:'campaign-changed'});
 await assert.rejects(service('play','wrong',{action:'input',data:{}}),{code:'invalid-session'});
 service=await open();
 const resumed=await service('login','',{code});
 assert.equal(resumed.snapshot.entities[0].x,1);
 await service('invite',adminKey,{actorId:'a'});
 await assert.rejects(service('login','',{code}),{code:'invalid-code'});
 await assert.rejects(service('play',resumed.session),{code:'invalid-session'});
});
