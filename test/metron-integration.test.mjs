import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createApp} from '../src/server.mjs';
import {MetronIntegration,metronRating} from '../src/metron-integration.mjs';

const raw=id=>({id,series:{id:4,name:'Test Heroes',year_began:2024,volume:1},number:String(id),publisher:{id:1,name:'Test'},image:null,variants:[]});
async function harness(t,{remote=[],fetchOverride,token='test-token',metronOptions={}}={}){
  const dir=await mkdtemp(join(tmpdir(),'dangerroom-integration-'));
  const calls=[],items=new Map(remote.map(id=>[id,{id:id+1000,issue:raw(id),quantity:3,rating:2,is_read:true}]));
  const app=createApp({dataDir:dir,integrationOptions:{autoProcess:false},metronOptions:{token,interval:0,...metronOptions,fetchImpl:async(url,options)=>{
    const path=new URL(url).pathname.slice(5)+new URL(url).search;
    const data=options.body?JSON.parse(options.body):undefined;
    calls.push({path,method:options.method,data,headers:options.headers});
    const override=await fetchOverride?.({path,options,data,items});if(override)return override;
    if(path==='collection/add/'){
      if(!items.has(data.issue_id))items.set(data.issue_id,{id:data.issue_id+1000,issue:raw(data.issue_id),quantity:1,rating:null,is_read:false});
      return Response.json(items.get(data.issue_id));
    }
    if(path==='collection/scrobble/'){
      if(!items.has(data.issue_id))items.set(data.issue_id,{id:data.issue_id+1000,issue:raw(data.issue_id),rating:null});
      const item=items.get(data.issue_id);item.is_read=true;item.read_count=(item.read_count||0)+1;
      return Response.json(item);
    }
    if(path.startsWith('collection/?')){
      const page=Number(new URL(url).searchParams.get('page')),all=[...items.values()];
      return Response.json({count:all.length,next:page*2<all.length?'https://metron.cloud/api/collection/?page='+String(page+1):null,results:all.slice((page-1)*2,page*2)});
    }
    if(/^collection\/\d+\/$/.test(path)){
      const item=[...items.values()].find(item=>item.id===Number(path.split('/')[1]));
      if(!item)return Response.json({}, {status:404});
      if(options.method==='PATCH')item.rating=data.rating;
      return Response.json(item);
    }
    const match=path.match(/^issue\/(\d+)\/$/);
    if(match)return Response.json(raw(Number(match[1])));
    throw Error('Unexpected mock path: '+path);
  }}});
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  const base=`http://127.0.0.1:${app.server.address().port}`;
  t.after(async()=>{await app.integration.close();await new Promise(resolve=>app.server.close(resolve));await rm(dir,{recursive:true,force:true});});
  async function request(path,method='GET',data){
    const response=await fetch(base+path,{method,headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});
    return {status:response.status,data:await response.json()};
  }
  const add=(id,extra={})=>request('/api/entries','POST',{issue_id:id,edition_key:'standard',owned:true,read:false,...extra});
  async function drain(){while(app.repo.db.prepare("SELECT 1 FROM metron_events WHERE status='pending'").get())await app.integration.pump();}
  async function finish(){await app.integration.work;return app.integration.state();}
  return {...app,dir,base,calls,items,request,add,drain,finish};
}

test('settings default off, persist, and never backfill; all write paths emit only enabled future events',async t=>{
  const h=await harness(t);
  assert.deepEqual(h.integration.state().settings,{inventory:false,reviews:false,journal:false});
  await h.add(1,{read:true,rating:4.5,log_date:'2026-11-01'});
  assert.equal(h.repo.db.prepare('SELECT COUNT(*) n FROM metron_events').get().n,0);
  assert.equal((await h.request('/api/metron/integration','PATCH',{reviews:'yes'})).status,400);
  assert.equal((await h.request('/api/metron/integration','PATCH',{inventory:true,reviews:true,journal:true})).status,200);
  assert.equal(h.calls.filter(c=>c.path.startsWith('collection/')).length,0);
  await h.add(2,{rating:4.5,log_date:'2026-11-02'});
  await h.request('/api/issues/1/rating','PATCH',{rating:.5,edition_key:'standard'});
  await h.request('/api/issues/1/read','PATCH',{read:true,rating:3.5,edition_key:'standard',log_date:'2026-11-03'});
  await h.request('/api/issues/1/reading-log','POST',{edition_key:'standard',log_date:'2026-11-04'});
  const rows=h.repo.db.prepare('SELECT * FROM metron_events ORDER BY id').all();
  assert.deepEqual(rows.map(row=>row.kind),['inventory','reviews','journal','reviews','reviews','journal','journal']);
  assert.equal(h.repo.issue(2).user_rating,4.5);
  await h.drain();
  assert.equal(h.integration.state().counts.find(c=>c.status==='sent').count,7);
  assert.deepEqual(h.calls.filter(c=>c.method==='PATCH').map(c=>c.data.rating),[4,1,3]);
  assert.deepEqual(h.calls.filter(c=>c.path==='collection/scrobble/').map(c=>c.data),[
    {issue_id:2,date_read:'2026-11-02T12:00:00Z'},{issue_id:1,date_read:'2026-11-03T12:00:00Z'},{issue_id:1,date_read:'2026-11-04T12:00:00Z'}]);
  assert.equal(h.repo.issue(2).user_rating,4.5);
  const restart=new MetronIntegration(h.repo,h.metron,h.covers,{autoProcess:false});
  assert.deepEqual(restart.state().settings,{inventory:true,reviews:true,journal:true});
  assert.equal(restart.state().counts.find(c=>c.status==='sent').count,7);
  assert.deepEqual([.5,1,1.5,2.5,3.5,4.5,5].map(metronRating),[1,1,1,2,3,4,5]);
});

test('toggles operate independently; rating and scrobble never send each other’s fields',async t=>{
  const h=await harness(t);
  h.integration.update({reviews:true});
  await h.add(1,{rating:4.5,log_date:'2026-11-01'});await h.drain();
  assert.deepEqual(h.calls.filter(c=>c.path.startsWith('collection/')).map(c=>[c.path,c.data]),[
    ['collection/add/',{issue_id:1}],['collection/1001/',{rating:4}]]);
  h.integration.update({reviews:false,journal:true});
  await h.add(2,{rating:2.5,log_date:'2026-11-02'});await h.drain();
  assert.deepEqual(h.calls.filter(c=>c.path==='collection/scrobble/').map(c=>c.data),[{issue_id:2,date_read:'2026-11-02T12:00:00Z'}]);
  await h.request('/api/issues/1/read','PATCH',{read:true,edition_key:'standard'});
  assert.equal(h.repo.db.prepare('SELECT COUNT(*) n FROM metron_events').get().n,2);
});

test('outbox commits atomically with local saves and disabling does not later replay events',async t=>{
  const h=await harness(t);h.integration.update({inventory:true,reviews:true,journal:true});
  await h.add(1);
  h.repo.db.exec("CREATE TRIGGER fail_metron_event BEFORE INSERT ON metron_events BEGIN SELECT RAISE(ABORT,'test rollback'); END;");
  assert.equal((await h.add(2)).status,500);
  assert.equal(h.repo.issue(2),null);
  assert.equal((await h.request('/api/issues/1/rating','PATCH',{rating:4,edition_key:'standard'})).status,500);
  assert.equal(h.repo.issue(1).user_rating,null);
  h.repo.db.exec('DROP TRIGGER fail_metron_event');
  h.integration.update({inventory:false});h.integration.update({inventory:true});
  await h.integration.pump();
  assert.equal(h.calls.filter(c=>c.path==='collection/add/').length,0);
  assert.equal(h.integration.state().events[0].status,'cancelled');
});

test('paginated inventory comparison uses distinct issue membership and selective synchronization adds both directions without echo or history',async t=>{
  const h=await harness(t,{remote:[1,3,4]});
  await h.add(1);await h.add(1);await h.add(2);
  h.integration.update({inventory:true,reviews:true,journal:true});
  assert.equal((await h.request('/api/metron/integration/check','POST',{confirmed:false})).status,400);
  assert.equal((await h.request('/api/metron/integration/check','POST',{confirmed:true})).status,202);
  let state=await h.finish();
  assert.equal(state.report.local_count,2);assert.equal(state.report.metron_count,3);assert.equal(state.report.shared,1);
  assert.equal(state.report.local_percent,50);assert.ok(Math.abs(state.report.metron_percent-100/3)<.001);
  assert.deepEqual(state.report.missing.map(row=>row.key),['to-dangerroom:3','to-dangerroom:4','to-metron:2']);
  assert.equal((await h.request('/api/metron/integration/synchronize','POST',{report_id:'stale',selected:['to-metron:2']})).status,409);
  assert.equal((await h.request('/api/metron/integration/synchronize','POST',{report_id:state.report.id,selected:['to-metron:999']})).status,400);
  const sync=await h.request('/api/metron/integration/synchronize','POST',{report_id:state.report.id,selected:['to-metron:2','to-dangerroom:3']});
  assert.equal(sync.status,202);state=await h.finish();
  assert.deepEqual(state.job.errors,[]);
  assert.equal(h.repo.collection('owned').length,4); // 2 copies of 1 plus 2 and imported 3
  assert.equal(h.repo.issueStatus(3).owned,true);assert.equal(h.repo.issueStatus(4).owned,false);
  assert.equal(h.repo.issue(3).read,null);assert.equal(h.repo.issue(3).user_rating,null);assert.equal(h.repo.issueLog(3).length,0);
  assert.equal(h.items.has(2),true);assert.equal(h.items.get(1).quantity,3);assert.equal(h.items.get(1).rating,2);
  assert.equal(h.repo.db.prepare('SELECT COUNT(*) n FROM metron_events').get().n,0);
  assert.equal(state.report.local_percent,100);assert.equal(state.report.metron_percent,75);
  assert.deepEqual(state.report.missing.map(row=>row.key),['to-dangerroom:4']);
});

test('empty inventories report 100%, provider failure never produces a partial comparison',async t=>{
  let fail=false;
  const h=await harness(t,{fetchOverride:({path})=>fail&&path==='collection/?page=1'?new Response('',{status:503}):undefined});
  h.integration.update({inventory:true});h.integration.check(true);let state=await h.finish();
  assert.equal(state.report.local_percent,100);assert.equal(state.report.metron_percent,100);
  fail=true;h.integration.check(true);state=await h.finish();
  assert.equal(state.report,null);assert.equal(state.job.status,'failed');
});

test('failed synchronization preserves local changes and uncertain scrobbles are never replayed',async t=>{
  let fail=true;
  const h=await harness(t,{fetchOverride:({path})=>{if(fail&&path.startsWith('collection/'))throw Error('connection lost');}});
  h.integration.update({inventory:true,journal:true});
  assert.equal((await h.add(1,{log_date:'2026-11-01'})).status,201);await h.drain();
  let events=h.integration.state().events;
  assert.equal(events.find(e=>e.kind==='inventory').status,'failed');
  assert.equal(events.find(e=>e.kind==='journal').status,'uncertain');
  assert.equal(h.repo.issueLog(1).length,1);assert.equal(h.repo.issueStatus(1).owned,true);
  const uncertain=events.find(e=>e.kind==='journal');
  assert.equal((await h.request(`/api/metron/integration/events/${uncertain.id}/retry`,'POST')).status,409);
  fail=false;
  const inventory=events.find(e=>e.kind==='inventory');h.integration.retry(inventory.id);await h.drain();
  assert.equal(h.calls.filter(c=>c.path==='collection/scrobble/').length,1);
  assert.equal(h.integration.state().events.find(e=>e.kind==='inventory').status,'sent');
});

test('provider pause prevents outbound requests; credential changes disable integration and cancel old events',async t=>{
  const h=await harness(t);h.integration.update({inventory:true});await h.add(1);
  h.repo.statePut('blocked_until',Date.now()+60000);await h.integration.pump();
  assert.equal(h.calls.filter(c=>c.path.startsWith('collection/')).length,0);
  const next=new MetronIntegration(h.repo,{accountKey:'different-token'},h.covers,{autoProcess:false});
  assert.deepEqual(next.state().settings,{inventory:false,reviews:false,journal:false});
  assert.equal(h.repo.db.prepare('SELECT status FROM metron_events').get().status,'cancelled');
});

test('missing credentials cannot enable integration and the mobile API cannot manage integration',async t=>{
  const h=await harness(t,{token:''});
  assert.equal((await h.request('/api/metron/integration','PATCH',{inventory:true})).status,409);
  const device=h.devices.add('Integration test');
  const response=await fetch(h.base+'/mobile/api/metron/integration',{headers:{'X-Device-Id':device.deviceId,Authorization:`Bearer ${device.token}`}});
  assert.equal(response.status,403);
});


test('restart recovery resumes safe pending events but never replays a sending journal entry',async t=>{
  const h=await harness(t);h.integration.update({inventory:true,journal:true});
  await h.add(1,{log_date:'2026-11-01'});
  h.repo.db.prepare("UPDATE metron_events SET status='sending' WHERE kind='journal'").run();
  const restarted=new MetronIntegration(h.repo,h.metron,h.covers,{autoProcess:false});
  assert.equal(restarted.state().events.find(row=>row.kind==='journal').status,'uncertain');
  await restarted.pump();
  assert.equal(restarted.state().events.find(row=>row.kind==='inventory').status,'sent');
  assert.equal(h.calls.filter(row=>row.path==='collection/scrobble/').length,0);
});

test('partial synchronization reports failures and leaves failed/unprocessed items available',async t=>{
  const h=await harness(t,{remote:[1,2,3],fetchOverride:({path})=>path==='collection/1002/'?new Response('',{status:503}):undefined});
  h.integration.update({inventory:true});h.integration.check(true);let state=await h.finish();
  const id=state.report.id;
  h.integration.synchronize({report_id:id,all:true});state=await h.finish();
  assert.equal(h.repo.issueStatus(1).owned,true);assert.equal(h.repo.issueStatus(2).owned,false);assert.equal(h.repo.issueStatus(3).owned,false);
  assert.equal(state.job.errors.length,1);assert.equal(state.job.errors[0].key,'to-dangerroom:2');
  assert.deepEqual(state.report.missing.map(row=>row.key),['to-dangerroom:2','to-dangerroom:3']);
  assert.equal(h.calls.filter(row=>row.path==='collection/1003/').length,0);
});

test('incomplete provider pagination cannot publish misleading synchronization percentages',async t=>{
  const h=await harness(t,{fetchOverride:({path})=>path==='collection/?page=1'?Response.json({count:2,next:null,results:[]}):undefined});
  h.integration.update({inventory:true});h.integration.check(true);const state=await h.finish();
  assert.equal(state.report,null);assert.equal(state.job.status,'failed');assert.match(state.job.error,/incomplete inventory/);
});

test('a changed remote entry is not imported and already-owned incoming issues do not add copies',async t=>{
  const h=await harness(t,{remote:[2,3]});h.integration.update({inventory:true});h.integration.check(true);let state=await h.finish();
  // A new local addition and remote deletion occur after the checked snapshot.
  await h.add(2);h.integration.update({inventory:false});h.integration.update({inventory:true});
  h.integration.check(true);state=await h.finish();
  h.items.delete(3);
  h.integration.synchronize({report_id:state.report.id,all:true});state=await h.finish();
  assert.equal(h.repo.collection('owned').length,1);assert.equal(h.repo.issue(3),null);
  assert.equal(state.job.errors[0].key,'to-dangerroom:3');
});


test('an ordinary local addition during an inventory import does not create a duplicate copy',async t=>{
  const h=await harness(t,{remote:[2]});h.integration.update({inventory:true});
  h.integration.check(true);let state=await h.finish();
  h.integration.covers={save:async()=>{
    const {editions,...metadata}=await h.metron.issue(2);
    h.repo.save(metadata,editions[0],null,{owned:true,read:false});return null;
  }};
  h.integration.synchronize({report_id:state.report.id,all:true});state=await h.finish();
  assert.deepEqual(state.job.errors,[]);assert.equal(h.repo.issue(2).copies.length,1);
});

test('retrying an old failed review cannot overwrite a newer local rating',async t=>{
  const h=await harness(t,{fetchOverride:({options})=>options.method==='PATCH'?new Response('',{status:503}):undefined});
  h.integration.update({reviews:true});await h.add(1,{rating:2.5});await h.drain();
  const old=h.integration.state().events[0];assert.equal(old.status,'failed');
  await h.request('/api/issues/1/rating','PATCH',{rating:4.5,edition_key:'standard'});
  assert.equal((await h.request(`/api/metron/integration/events/${old.id}/retry`,'POST')).status,409);
});


test('inventory pagination resumes its rejected read after 429 with reduced shared pacing',async t=>{
  let now=Date.now(),rejected=false;const attempts=[],waits=[];
  const h=await harness(t,{remote:[1,2,3],metronOptions:{now:()=>now,sleep:async ms=>{waits.push(ms);now+=ms;}},fetchOverride:({path})=>{
    if(path.startsWith('collection/?'))attempts.push({path,at:now});
    if(path==='collection/?page=2'&&!rejected){rejected=true;return new Response('',{status:429,headers:{'Retry-After':'2'}});}
  }});
  h.integration.update({inventory:true});h.integration.check(true);const state=await h.finish();
  assert.equal(state.job.status,'complete');assert.equal(state.report.metron_count,3);assert.equal(state.job.rate_limit_retries,1);
  assert.deepEqual(attempts.map(row=>row.path),['collection/?page=1','collection/?page=2','collection/?page=2']);
  assert.ok(attempts[2].at-attempts[1].at>=2000);assert.ok(h.metron.pacingInterval()>=1000);assert.ok(waits.length);
});

test('selected inventory write is requeued after 429 and the job continues through remaining items',async t=>{
  let now=Date.now(),rejected=false;const writes=[];
  const h=await harness(t,{metronOptions:{now:()=>now,sleep:async ms=>{now+=ms;}},fetchOverride:({path,data})=>{
    if(path==='collection/add/'){
      writes.push({id:data.issue_id,at:now});
      if(!rejected){rejected=true;return new Response('',{status:429,headers:{'Retry-After':'3'}});}
    }
  }});
  await h.add(1);await h.add(2);h.integration.update({inventory:true});h.integration.check(true);let state=await h.finish();
  h.integration.synchronize({report_id:state.report.id,all:true});state=await h.finish();
  assert.equal(state.job.status,'complete');assert.deepEqual(state.job.errors,[]);assert.equal(state.report.local_percent,100);
  assert.deepEqual(writes.map(row=>row.id),[1,1,2]);assert.ok(writes[1].at-writes[0].at>=3000);assert.ok(writes[2].at-writes[1].at>=1000);
});

test('429 requeues durable scrobbles while ambiguous failures remain non-retryable',async t=>{
  let now=Date.now(),rejected=false,count=0;
  const h=await harness(t,{metronOptions:{now:()=>now,sleep:async ms=>{now+=ms;}},fetchOverride:({path})=>{
    if(path==='collection/scrobble/'){count++;if(!rejected){rejected=true;return new Response('',{status:429,headers:{'Retry-After':'2'}});}}
  }});
  h.integration.update({journal:true});await h.add(1,{log_date:'2026-11-01'});await h.integration.pump();
  assert.equal(h.integration.state().events[0].status,'pending');assert.match(h.integration.state().events[0].error,/automatic retry/);
  await h.integration.pump();assert.equal(count,1);
  now+=2000;await h.integration.pump();assert.equal(count,2);assert.equal(h.integration.state().events[0].status,'sent');
});


test('an inventory check waits through daily quota exhaustion and resumes the same next page',async t=>{
  let now=Date.now(),firstAt=null,secondAt=null;
  const h=await harness(t,{remote:[1,2,3],metronOptions:{now:()=>now,sleep:async ms=>{now+=ms;}},fetchOverride:({path,items})=>{
    if(path==='collection/?page=1'){
      firstAt=now;
      return Response.json({count:3,next:'page2',results:[...items.values()].slice(0,2)},{headers:{'X-RateLimit-Sustained-Remaining':'0','X-RateLimit-Sustained-Reset':String((now+86400000)/1000)}});
    }
    if(path==='collection/?page=2')secondAt=now;
  }});
  h.integration.update({inventory:true});h.integration.check(true);const state=await h.finish();
  assert.equal(state.job.status,'complete');assert.equal(state.report.metron_count,3);
  assert.ok(secondAt-firstAt>=86400000);assert.equal(state.job.rate_limit_retries,1);
});


test('review comparison includes read OR rated comics, ignores mapped half-star differences, and gates on Reviews only',async t=>{
  const h=await harness(t,{remote:[1,2,3,4,5,6]});
  assert.equal((await h.request('/api/metron/integration/reviews/check','POST',{confirmed:true})).status,409);
  await h.add(1,{read:true,rating:4.5});h.items.get(1).rating=4;
  await h.add(2,{read:true,rating:3});h.items.get(2).rating=4;
  await h.add(3,{read:true});h.items.get(3).rating=null;
  h.items.get(4).is_read=false;h.items.get(4).rating=5;
  await h.add(5);h.items.get(5).is_read=false;h.items.get(5).rating=null;
  await h.add(6,{rating:2});await h.request('/api/issues/6/read','PATCH',{read:false});
  await h.add(7,{read:true});
  h.integration.update({reviews:true});
  assert.equal((await h.request('/api/metron/integration/reviews/check','POST',{confirmed:false})).status,400);
  assert.equal((await h.request('/api/metron/integration/reviews/check','POST',{confirmed:true})).status,202);
  const state=await h.finish();assert.equal(state.job.scope,'reviews');assert.equal(state.job.status,'complete');
  const report=state.review_report;
  assert.equal(report.local_count,5);assert.equal(report.metron_count,5);assert.equal(report.shared,2);
  assert.deepEqual(report.missing.map(row=>row.issue_id),[2,4,6,7]);
  assert.deepEqual(report.missing.find(row=>row.issue_id===2).directions,['to-metron','to-dangerroom']);
  assert.deepEqual(report.missing.find(row=>row.issue_id===6).directions,['to-dangerroom']);
  assert.equal(h.integration.settings.inventory,false);
});

test('selected review synchronization applies both directions without ownership, journal backfill, or echo',async t=>{
  const h=await harness(t,{remote:[1,2,3,4]});
  await h.add(1,{rating:3});h.items.get(1).rating=4;
  await h.add(2,{rating:4.5});h.items.get(2).rating=null;h.items.get(2).is_read=false;
  await h.add(4,{rating:5,log_date:'2026-11-02'});h.items.get(4).rating=null;
  h.items.get(3).rating=2;h.items.get(3).is_read=false;
  h.integration.update({reviews:true,journal:true});h.integration.checkReviews(true);let state=await h.finish();
  const report=state.review_report;
  assert.equal((await h.request('/api/metron/integration/reviews/synchronize','POST',{report_id:report.id,selected:['review:1'],directions:{}})).status,400);
  const sync=await h.request('/api/metron/integration/reviews/synchronize','POST',{report_id:report.id,selected:['review:1','review:2','review:3','review:4'],directions:{'review:1':'to-dangerroom','review:2':'to-metron','review:3':'to-dangerroom','review:4':'to-dangerroom'}});
  assert.equal(sync.status,202);state=await h.finish();assert.deepEqual(state.job.errors,[]);
  assert.equal(h.repo.issue(1).user_rating,4);assert.equal(h.items.get(2).rating,4);assert.equal(h.items.get(2).is_read,true);assert.equal(h.items.get(2).read_count,1);
  assert.equal(h.repo.issue(2).user_rating,4.5);assert.equal(h.repo.issue(3).user_rating,2);assert.equal(h.repo.issue(3).read,null);
  assert.equal(h.repo.issue(3).copies.length,0);assert.equal(h.repo.issueLog(3).length,0);
  assert.equal(h.repo.issue(4).user_rating,null);assert.equal(h.repo.issueLog(4).length,1);
  assert.equal(h.repo.db.prepare('SELECT COUNT(*) n FROM metron_events').get().n,0);
  assert.equal(state.review_report.missing.length,0);
  assert.equal(h.calls.filter(call=>call.path==='collection/scrobble/').length,1);
});

test('importing matching whole stars preserves a local half-star rating when only read status differs',async t=>{
  const h=await harness(t,{remote:[1]});await h.add(1,{rating:4.5});await h.request('/api/issues/1/read','PATCH',{read:false});h.items.get(1).rating=4;
  h.integration.update({reviews:true});h.integration.checkReviews(true);let state=await h.finish();
  h.integration.synchronizeReviews({report_id:state.review_report.id,selected:['review:1'],directions:{'review:1':'to-dangerroom'}});state=await h.finish();
  assert.deepEqual(state.job.errors,[]);assert.equal(h.repo.issue(1).user_rating,4.5);assert.ok(h.repo.issue(1).read);assert.equal(state.review_report.missing.length,0);
});

test('stale local and remote reviews cannot be overwritten by an old synchronization snapshot',async t=>{
  const h=await harness(t,{remote:[1,2]});await h.add(1,{rating:4});await h.add(2,{rating:4});
  h.integration.update({reviews:true});h.integration.checkReviews(true);let state=await h.finish();
  await h.request('/api/issues/1/rating','PATCH',{rating:5,edition_key:'standard'});h.items.get(2).rating=3;
  h.integration.synchronizeReviews({report_id:state.review_report.id,selected:['review:1','review:2'],directions:{'review:1':'to-dangerroom','review:2':'to-metron'}});state=await h.finish();
  assert.equal(state.job.errors.length,2);assert.equal(h.repo.issue(1).user_rating,5);assert.equal(h.items.get(2).rating,3);
});

test('review synchronization retries a rate-limited scrobble and rating patch without duplicate accepted reads',async t=>{
  let now=Date.now(),scrobbleRejected=false,patchRejected=false;
  const h=await harness(t,{remote:[1],metronOptions:{now:()=>now,sleep:async ms=>{now+=ms;}},fetchOverride:({path,options})=>{
    if(path==='collection/scrobble/'&&!scrobbleRejected){scrobbleRejected=true;return new Response('',{status:429,headers:{'Retry-After':'2'}});}
    if(options.method==='PATCH'&&!patchRejected){patchRejected=true;return new Response('',{status:429,headers:{'Retry-After':'2'}});}
  }});
  await h.add(1,{rating:4.5});h.items.get(1).is_read=false;h.items.get(1).rating=null;
  h.integration.update({reviews:true});h.integration.checkReviews(true);let state=await h.finish();
  h.integration.synchronizeReviews({report_id:state.review_report.id,selected:['review:1'],directions:{'review:1':'to-metron'}});state=await h.finish();
  assert.equal(state.job.status,'complete');assert.deepEqual(state.job.errors,[]);assert.equal(state.job.rate_limit_retries,2);
  assert.equal(h.items.get(1).read_count,1);assert.equal(h.items.get(1).rating,4);assert.equal(state.review_report.missing.length,0);
});


test('ratings outside My Collection stay local and do not enqueue automatic review exports',async t=>{
  const h=await harness(t);h.integration.update({reviews:true});
  await h.add(1,{owned:false,read:true,rating:4.5});
  await h.request('/api/issues/1/rating','PATCH',{rating:3.5,edition_key:'standard'});
  await h.request('/api/issues/1/read','PATCH',{read:true,rating:2.5,edition_key:'standard'});
  assert.equal(h.repo.issue(1).user_rating,2.5);assert.equal(h.repo.issue(1).copies.length,0);
  assert.equal(h.repo.db.prepare("SELECT COUNT(*) n FROM metron_events WHERE kind='reviews'").get().n,0);
  await h.integration.pump();assert.equal(h.calls.filter(c=>c.path.startsWith('collection/')).length,0);
  await h.add(1);await h.request('/api/issues/1/rating','PATCH',{rating:4.5,edition_key:'standard'});await h.drain();
  assert.equal(h.items.get(1).rating,4);assert.equal(h.repo.issue(1).user_rating,4.5);
});

test('unowned journal entries stay local across the save and reading routes',async t=>{
  const h=await harness(t);h.integration.update({reviews:true,journal:true});
  assert.equal((await h.add(1,{owned:false,rating:4.5,log_date:'2026-11-01'})).status,201);
  assert.equal((await h.request('/api/issues/1/read','PATCH',{read:true,edition_key:'standard',log_date:'2026-11-02'})).status,200);
  assert.equal((await h.request('/api/issues/1/reading-log','POST',{edition_key:'standard',log_date:'2026-11-03'})).status,201);
  assert.equal(h.repo.issueLog(1).length,3);
  assert.deepEqual(h.integration.state().events,[]);
  await h.drain();
  assert.equal(h.items.has(1),false);
});

test('queued journal entries are cancelled if ownership is lost before the paced request',async t=>{
  let now=Date.now(),h,removeDuringWait=false;
  h=await harness(t,{metronOptions:{now:()=>now,sleep:async ms=>{now+=ms;if(removeDuringWait){removeDuringWait=false;h.repo.removeCopy(h.repo.issue(1).copies[0].id);}}}});
  h.integration.update({journal:true});await h.add(1,{log_date:'2026-11-01'});
  h.repo.statePut('next_request',now+1000);removeDuringWait=true;await h.integration.pump();
  assert.equal(h.integration.state().events[0].status,'cancelled');
  assert.match(h.integration.state().events[0].error,/Reading journal.*My Collection/);
  assert.equal(h.repo.issueLog(1).length,1);
  assert.equal(h.calls.filter(c=>c.path==='collection/scrobble/').length,0);
});

test('queued ratings are cancelled if the last owned copy is removed before delivery',async t=>{
  const h=await harness(t);h.integration.update({reviews:true});await h.add(1,{rating:4});
  h.repo.removeCopy(h.repo.issue(1).copies[0].id);await h.integration.pump();
  assert.equal(h.integration.state().events[0].status,'cancelled');assert.match(h.integration.state().events[0].error,/My Collection/);
  assert.equal(h.calls.filter(c=>c.path.startsWith('collection/')).length,0);
});

test('ownership is checked again after provider pacing before the rating can create a Metron entry',async t=>{
  let now=Date.now(),h,removeDuringWait=false;
  h=await harness(t,{metronOptions:{now:()=>now,sleep:async ms=>{now+=ms;if(removeDuringWait){removeDuringWait=false;h.repo.removeCopy(h.repo.issue(1).copies[0].id);}}}});
  h.integration.update({reviews:true});await h.add(1,{rating:4});
  h.repo.statePut('next_request',now+1000);removeDuringWait=true;await h.integration.pump();
  assert.equal(h.integration.state().events[0].status,'cancelled');assert.equal(h.calls.filter(c=>c.path.startsWith('collection/')).length,0);
});

test('manual review export is unavailable for unowned comics but inbound review synchronization still works',async t=>{
  const h=await harness(t,{remote:[2]});await h.add(1,{owned:false,read:true,rating:4.5});await h.add(2,{owned:false,read:true,rating:4});
  h.integration.update({reviews:true});h.integration.checkReviews(true);let state=await h.finish();
  assert.equal(state.review_report.missing.some(r=>r.issue_id===1),false);
  assert.deepEqual(state.review_report.missing.find(r=>r.issue_id===2).directions,['to-dangerroom']);
  const invalid=await h.request('/api/metron/integration/reviews/synchronize','POST',{report_id:state.review_report.id,selected:['review:1'],directions:{'review:1':'to-metron'}});assert.equal(invalid.status,400);
  h.integration.synchronizeReviews({report_id:state.review_report.id,selected:['review:2'],directions:{'review:2':'to-dangerroom'}});state=await h.finish();
  assert.deepEqual(state.job.errors,[]);assert.equal(h.repo.issue(2).user_rating,2);assert.equal(h.repo.issue(2).copies.length,0);
  assert.equal(h.calls.filter(c=>c.method!=='GET'&&c.path.startsWith('collection/')).length,0);
});

test('manual rating exports recheck ownership when the checked comic is subsequently removed',async t=>{
  const h=await harness(t);await h.add(1,{rating:4});h.integration.update({reviews:true});h.integration.checkReviews(true);let state=await h.finish();
  h.repo.removeCopy(h.repo.issue(1).copies[0].id);
  h.integration.synchronizeReviews({report_id:state.review_report.id,selected:['review:1'],directions:{'review:1':'to-metron'}});state=await h.finish();
  assert.equal(state.job.errors.length,1);assert.match(state.job.errors[0].error,/My Collection/);
  assert.equal(h.calls.filter(c=>c.method!=='GET'&&c.path.startsWith('collection/')).length,0);
});


test('unowned local-only ratings and readings do not lower the owned-review synchronization percentage',async t=>{
  const h=await harness(t,{remote:[1]});h.items.get(1).rating=4;
  await h.add(1,{rating:4.5});await h.add(2,{owned:false,read:true,rating:3.5});await h.add(3,{owned:false,read:true});
  h.integration.update({reviews:true});h.integration.checkReviews(true);const state=await h.finish();
  assert.equal(state.review_report.local_count,1);assert.equal(state.review_report.local_shared,1);assert.equal(state.review_report.local_percent,100);
  assert.equal(state.review_report.metron_count,1);assert.equal(state.review_report.metron_percent,100);assert.deepEqual(state.review_report.missing,[]);
  assert.equal(h.repo.issue(2).user_rating,3.5);assert.ok(h.repo.issue(3).read);
});

test('Metron matches and inbound differences retain their own numerator without inflating the owned local percentage',async t=>{
  const h=await harness(t,{remote:[1,2,4]});h.items.get(1).rating=4;
  await h.add(1,{rating:4.5});await h.add(2,{owned:false,read:true,rating:2});await h.add(3,{owned:false,read:true,rating:5});
  h.integration.update({reviews:true});h.integration.checkReviews(true);const state=await h.finish(),report=state.review_report;
  assert.equal(report.local_count,1);assert.equal(report.local_shared,1);assert.equal(report.local_percent,100);
  assert.equal(report.metron_count,3);assert.equal(report.metron_shared,2);assert.ok(Math.abs(report.metron_percent-200/3)<.001);
  assert.deepEqual(report.missing.map(row=>row.issue_id),[4]);assert.deepEqual(report.missing[0].directions,['to-dangerroom']);
});
