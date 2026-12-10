import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveOtherWants} from '../public/wanted-variants.js';

function fixture(){
  const calls=[];
  return {calls,ctx:{issue:{id:42},editions:[{key:'owned',wanted:false},{key:'a',name:'Cover A',wanted:true},{key:'b',name:'Cover B',wanted:true}],api:async(path,options)=>calls.push([path,options.method])}};
}
test('keeping or dismissing the prompt preserves every wanted cover',async()=>{
  for(const choice of [false,null]){
    const {ctx,calls}=fixture();
    await resolveOtherWants(ctx,'owned',async editions=>{assert.deepEqual(editions.map(e=>e.name),['Cover A','Cover B']);return choice;});
    assert.deepEqual(calls,[]);assert.ok(ctx.editions[1].wanted && ctx.editions[2].wanted);
  }
});
test('remove deletes only other wanted editions and updates local state',async()=>{
  const {ctx,calls}=fixture();ctx.editions[0].wanted=true;
  await resolveOtherWants(ctx,'owned',async()=>true);
  assert.deepEqual(calls,[['/wants/42/a','DELETE'],['/wants/42/b','DELETE']]);
  assert.deepEqual(ctx.editions.map(e=>e.wanted),[true,false,false]);
});
test('no other wanted covers means no prompt or deletion',async()=>{
  const {ctx,calls}=fixture();ctx.editions=ctx.editions.slice(0,1);
  await resolveOtherWants(ctx,'owned',()=>assert.fail('Unexpected prompt'));
  assert.deepEqual(calls,[]);
});
test('a failed removal preserves the remaining wants and reports failure',async()=>{
  const {ctx}=fixture();ctx.api=async path=>{if(path.endsWith('/b'))throw Error('Offline');};
  await assert.rejects(resolveOtherWants(ctx,'owned',async()=>true),/Offline/);
  assert.equal(ctx.editions[1].wanted,false);assert.equal(ctx.editions[2].wanted,true);
});
