import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Repository,openDatabase} from '../src/database.mjs';
import {Metron} from '../src/metron.mjs';

async function client(t,options={}){
  const directory=await mkdtemp(join(tmpdir(),'metron-pacing-'));
  const repo=new Repository(openDatabase(directory));let now=Date.now();const calls=[],waits=[];
  const metron=new Metron(repo,{token:'test',interval:100,now:()=>now,sleep:async ms=>{waits.push(ms);now+=ms;},
    fetchImpl:async(url,init)=>{calls.push({path:new URL(url).pathname,method:init.method,at:now});return options.respond?.(calls.length,now)||Response.json({ok:true});},...options});
  t.after(async()=>{metron.close();await metron.queue;repo.db.close();await rm(directory,{recursive:true,force:true});});
  return {repo,metron,calls,waits,now:()=>now};
}

test('reads and writes share one serialized queue and honor the entire persisted next-request delay',async t=>{
  const h=await client(t);h.repo.statePut('next_request',h.now()+5000);
  await Promise.all([h.metron.get('collection/?page=1',0,true),h.metron.request('collection/add/',{method:'POST',body:{issue_id:1}}),h.metron.request('collection/1/',{method:'PATCH',body:{rating:4}})]);
  assert.deepEqual(h.calls.map(c=>c.method),['GET','POST','PATCH']);
  assert.ok(h.waits.reduce((a,b)=>a+b,0)>=5200);
  assert.ok(h.calls[1].at-h.calls[0].at>=100);assert.ok(h.calls[2].at-h.calls[1].at>=100);
});

test('burst and sustained remaining/reset headers proactively slow both reads and writes',async t=>{
  const h=await client(t,{respond:(_count,now)=>Response.json({ok:true},{headers:{
    'X-RateLimit-Burst-Remaining':'2','X-RateLimit-Burst-Reset':String((now+6000)/1000),
    'X-RateLimit-Sustained-Remaining':'2','X-RateLimit-Sustained-Reset':String((now+10000)/1000),
  }})});
  await h.metron.get('collection/?page=1',0,true);assert.ok(h.metron.pacingInterval()>=5000);
  await h.metron.request('collection/add/',{method:'POST',body:{issue_id:1}});
  await h.metron.get('collection/?page=2',0,true);
  assert.ok(h.calls[1].at-h.calls[0].at>=5000);assert.ok(h.calls[2].at-h.calls[1].at>=5000);
});

test('429 honors HTTP-date Retry-After, records a slower pace, and preserves cooldown across restart',async t=>{
  const h=await client(t,{respond:(_count,now)=>new Response('',{status:429,headers:{'Retry-After':new Date(now+12000).toUTCString()}})});
  await assert.rejects(h.metron.get('collection/?page=1',0,true),e=>e.status===429&&e.retryAfter>=11);
  const blocked=h.repo.stateGet('blocked_until'),interval=h.repo.stateGet('request_interval');assert.ok(interval>=1000);
  await assert.rejects(h.metron.request('collection/add/',{method:'POST',body:{issue_id:1}}),e=>e.status===429);
  assert.equal(h.calls.length,1);
  const reopened=new Metron(h.repo,{token:'test',interval:100,now:h.now});
  assert.ok(reopened.pacingInterval()>=interval);assert.equal(reopened.diagnostics().blocked_until,blocked);reopened.close();
});

test('a successful response exhausting daily quota blocks the next read or write without another provider call',async t=>{
  const h=await client(t,{respond:(_count,now)=>Response.json({ok:true},{headers:{'X-RateLimit-Sustained-Remaining':'0','X-RateLimit-Sustained-Reset':String((now+86400000)/1000)}})});
  await h.metron.get('collection/?page=1',0,true);
  await assert.rejects(h.metron.request('collection/add/',{method:'POST',body:{issue_id:1}}),e=>e.status===429&&e.retryAfter>=86400);
  assert.equal(h.calls.length,1);
});

test('provider shutdown cancels long pacing waits promptly',async t=>{
  const h=await client(t,{sleep:(ms,signal)=>new Promise((resolve,reject)=>{const timer=setTimeout(resolve,ms);signal.addEventListener('abort',()=>{clearTimeout(timer);reject(Error('stopped'));},{once:true});})});
  h.repo.statePut('next_request',h.now()+86400000);
  const pending=h.metron.get('collection/?page=1',0,true);
  await Promise.resolve();h.metron.close();
  await assert.rejects(pending,e=>e.status===503);assert.equal(h.calls.length,0);
});
