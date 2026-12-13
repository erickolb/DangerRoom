import {randomUUID} from 'node:crypto';
import {AppError,positiveId} from './errors.mjs';

const kinds=['inventory','reviews','journal'];
const title=issue=>`${issue.series?.name||issue.series_name||'Issue'}${issue.series?.year_began ? ` (${issue.series.year_began})` : ''} #${issue.number ?? issue.id}`;
export const metronRating=rating=>Math.max(1,Math.min(5,Math.floor(rating)));

export class MetronIntegration {
  constructor(repo,metron,covers,{autoProcess=true}={}) {
    this.repo=repo;this.db=repo.db;this.metron=metron;this.covers=covers;this.autoProcess=autoProcess;
    this.account=metron.accountKey||'';this.stopped=false;this.work=null;this.job=null;this.report=null;this.reviewReport=null;
    const saved=this.db.prepare('SELECT payload FROM metron_integration_settings WHERE id=1').get();
    this.settings=saved ? JSON.parse(saved.payload) : {};
    if(this.settings.account!==this.account)this.settings={account:this.account,inventory:false,reviews:false,journal:false};
    this.persist();
    // A scrobble interrupted during a request may already have reached Metron. Never replay it.
    this.db.prepare("UPDATE metron_events SET status=CASE WHEN kind='journal' THEN 'uncertain' ELSE 'pending' END,error='Interrupted during a Metron request.' WHERE status='sending'").run();
    this.db.prepare("UPDATE metron_events SET status='cancelled',error='Account or integration setting changed.' WHERE status='pending' AND (account!=? OR kind NOT IN (SELECT key FROM json_each(?) WHERE value=1))")
      .run(this.account,JSON.stringify(this.settings));
  }
  persist(){this.db.prepare('INSERT OR REPLACE INTO metron_integration_settings VALUES (1,?)').run(JSON.stringify(this.settings));}
  state(){
    const now=this.metron.now?.()??Date.now();
    const waitUntil=Math.max(this.repo.stateGet('blocked_until'),this.repo.stateGet('next_request'),this.job?.retry_at||0);
    const job=this.job && this.job.status==='running' && waitUntil>now
      ? {...this.job,retry_at:waitUntil,progress:`Waiting for Metron request pacing until ${new Date(waitUntil).toISOString()}. ${this.job.progress}`}
      : this.job;
    return {configured:Boolean(this.account),settings:Object.fromEntries(kinds.map(k=>[k,Boolean(this.settings[k])])),
      counts:this.db.prepare('SELECT status,COUNT(*) AS count FROM metron_events WHERE account=? GROUP BY status').all(this.account),
      events:this.db.prepare("SELECT id,kind,issue_id,status,error,created_at FROM metron_events WHERE account=? ORDER BY id DESC LIMIT 20").all(this.account),
      job,report:this.report,review_report:this.reviewReport};
  }
  update(data){
    if(Object.keys(data).length===0||Object.keys(data).some(k=>!kinds.includes(k)||typeof data[k]!=='boolean'))throw new AppError(400,'Send true or false for inventory, reviews, or journal.');
    if(!this.account&&Object.values(data).some(Boolean))throw new AppError(409,'Configure a Metron API token and restart DangerRoom first.');
    if(this.job?.status==='running')throw new AppError(409,'Wait for the inventory operation to finish before changing integrations.');
    Object.assign(this.settings,data);this.persist();
    for(const kind of kinds)if(!this.settings[kind])this.db.prepare("UPDATE metron_events SET status='cancelled',error='Integration disabled.' WHERE kind=? AND account=? AND status IN ('pending','failed')").run(kind,this.account);
    if(!this.settings.inventory)this.report=null;
    if(!this.settings.reviews)this.reviewReport=null;
    return this.state();
  }
  start(){if(this.autoProcess)this.timer=setInterval(()=>{void this.pump();},1000).unref();}
  close(){this.stopped=true;clearInterval(this.timer);this.metron.close?.();return this.work||Promise.resolve();}
  async pump(){
    if(this.stopped||this.work||this.job?.status==='running'||this.repo.stateGet('blocked_until')>(this.metron.now?.()??Date.now()))return;
    const row=this.db.prepare("SELECT * FROM metron_events WHERE status='pending' AND account=? ORDER BY id LIMIT 1").get(this.account);
    if(!row)return;
    if(!this.settings[row.kind]){this.db.prepare("UPDATE metron_events SET status='cancelled' WHERE id=?").run(row.id);return;}
    this.work=this.deliver(row);
    try{await this.work;}finally{this.work=null;}
  }
  async provider(operation){
    for(;;){
      if(this.stopped)throw new AppError(503,'Server stopped; run a new inventory check after restart.');
      try{return await operation();}
      catch(error){
        if(error.status!==429)throw error;
        const now=this.metron.now?.()??Date.now();
        const until=Math.max(this.repo.stateGet('blocked_until'),this.repo.stateGet('next_request'),now+Math.max(1,error.retryAfter||60)*1000);
        if(this.job){this.job.retry_at=until;this.job.rate_limit_retries=(this.job.rate_limit_retries||0)+1;}
        await this.metron.waitUntil(until);
        if(this.job)delete this.job.retry_at;
      }
    }
  }
  requireExportOwnership(id,activity='Rating'){
    if(this.repo.issueStatus(id).owned)return;
    const error=new AppError(409,`${activity} export skipped: this comic is not in My Collection.`);
    error.ownershipRequired=true;throw error;
  }
  async add(id,{retry=true,beforeRequest}={}){
    const operation=()=>this.metron.request('collection/add/',{method:'POST',body:{issue_id:id},beforeRequest});
    const item=await (retry?this.provider(operation):operation());
    if(!Number.isSafeInteger(item?.id)||item.id<1||item.issue?.id!==id)throw new AppError(502,'Metron returned an unexpected collection item.');
    return item;
  }
  async deliver(row){
    this.db.prepare("UPDATE metron_events SET status='sending',error=NULL WHERE id=?").run(row.id);
    try{
      const data=JSON.parse(row.payload);
      if(row.kind==='inventory')await this.add(row.issue_id,{retry:false});
      if(row.kind==='reviews'){
        const beforeRequest=()=>this.requireExportOwnership(row.issue_id);beforeRequest();
        const item=await this.add(row.issue_id,{retry:false,beforeRequest});
        await this.metron.request(`collection/${item.id}/`,{method:'PATCH',body:{rating:metronRating(data.rating)},beforeRequest});
      }
      if(row.kind==='journal'){
        const beforeRequest=()=>this.requireExportOwnership(row.issue_id,'Reading journal');beforeRequest();
        await this.metron.request('collection/scrobble/',{method:'POST',body:{issue_id:row.issue_id,date_read:`${data.date}T12:00:00Z`},beforeRequest});
      }
      this.db.prepare("UPDATE metron_events SET status='sent',error=NULL WHERE id=?").run(row.id);
    }catch(error){
      if(error.ownershipRequired){
        this.db.prepare("UPDATE metron_events SET status='cancelled',error=? WHERE id=?").run(error.message,row.id);return;
      }
      if(error.status===429){
        this.db.prepare("UPDATE metron_events SET status='pending',error='Rate limited by Metron; queued for automatic retry after cooldown.' WHERE id=?").run(row.id);
        return;
      }
      // Ambiguous failures must never automatically replay a scrobble.
      const status=row.kind==='journal' && ![400,401,403,404,429].includes(error.status) ? 'uncertain' : 'failed';
      this.db.prepare('UPDATE metron_events SET status=?,error=? WHERE id=?').run(status,error.status ? error.message : 'Metron synchronization failed; local data is saved.',row.id);
    }
  }
  retry(id){
    id=positiveId(id,'Event');
    const row=this.db.prepare("SELECT * FROM metron_events WHERE id=? AND account=? AND status='failed'").get(id,this.account);
    if(!row||row.kind==='journal'||!this.settings[row.kind])throw new AppError(409,'Only failed inventory and review events with integration enabled can be retried.');
    if(row.kind==='reviews')this.requireExportOwnership(row.issue_id);
    if(row.kind==='reviews'&&this.repo.issue(row.issue_id)?.user_rating!==JSON.parse(row.payload).rating)throw new AppError(409,'This rating has changed in DangerRoom. Submit the current rating instead of retrying an older one.');
    this.db.prepare("UPDATE metron_events SET status='pending',error=NULL WHERE id=?").run(id);return this.state();
  }
  requireInventory(){if(!this.settings.inventory||!this.account)throw new AppError(409,'Enable inventory integration first.');}
  async remoteInventory(){
    const rows=new Map();let expected=null;
    for(let page=1;page<=10000;page++){
      if(this.stopped)throw new AppError(503,'Server stopped before the inventory check finished. Run a new check after restart.');
      const data=await this.provider(()=>this.metron.get(`collection/?page=${page}`,0,true));
      if(!Number.isSafeInteger(data.count)||data.count<0||(expected!==null&&expected!==data.count))throw new AppError(502,'Metron inventory changed during the check. Run Check Synchronization again.');
      expected=data.count;
      if(!Array.isArray(data.results))throw new AppError(502,'Metron returned an invalid inventory page.');
      for(const item of data.results){
        const id=positiveId(item.issue?.id);positiveId(item.id,'Collection item');
        if(rows.has(id))throw new AppError(502,'Metron inventory changed during the check. Run Check Synchronization again.');
        rows.set(id,item);
      }
      this.job.progress=`Checked ${rows.size} Metron ${this.job.scope==='reviews'?'review candidates':'inventory issues'} (page ${page}).`;
      if(!data.next){if(rows.size!==expected)throw new AppError(502,'Metron returned an incomplete inventory. Run Check Synchronization again.');return rows;}
    }
    throw new AppError(502,'Metron inventory has too many pages.');
  }
  makeReport(remote){
    const local=new Map(this.repo.collection('owned').map(row=>[row.issue.id,row.issue]));
    const shared=[...local.keys()].filter(id=>remote.has(id)).length;
    const missing=[...[...local].filter(([id])=>!remote.has(id)).map(([id,issue])=>({key:`to-metron:${id}`,direction:'to-metron',issue_id:id,label:title(issue)})),
      ...[...remote].filter(([id])=>!local.has(id)).map(([id,item])=>({key:`to-dangerroom:${id}`,direction:'to-dangerroom',issue_id:id,collection_id:item.id,label:title(item.issue)}))];
    missing.sort((a,b)=>a.direction.localeCompare(b.direction)||a.label.localeCompare(b.label,undefined,{numeric:true}));
    this.report={id:randomUUID(),checked_at:new Date().toISOString(),local_count:local.size,metron_count:remote.size,shared,
      metron_percent:remote.size ? shared/remote.size*100 : 100,local_percent:local.size ? shared/local.size*100 : 100,missing};
    this.remote=remote;return this.report;
  }
  launch(type,operation,scope='inventory'){
    if(scope==='reviews'){if(!this.settings.reviews||!this.account)throw new AppError(409,'Enable review integration first.');}
    else this.requireInventory();
    if(this.job?.status==='running'||this.work)throw new AppError(409,'A Metron operation is already running. Try again shortly.');
    this.job={id:randomUUID(),type,scope,status:'running',progress:'Starting…',errors:[]};
    this.work=(async()=>{
      try{await operation();this.job.status='complete';}catch(error){this.job.status='failed';this.job.error=error.status ? error.message : 'Metron inventory operation failed. Run the check again.';}
      finally{this.work=null;}
    })();
    return this.state();
  }
  check(confirmed){
    if(confirmed!==true)throw new AppError(400,'Confirm the API-intensive inventory check.');
    return this.launch('check',async()=>{this.report=null;this.makeReport(await this.remoteInventory());this.job.progress='Inventory check complete.';});
  }
  localReviews(){
    return new Map(this.db.prepare('SELECT id FROM issues').all().map(({id})=>{
      const issue=this.repo.issue(id);return [id,{issue,read:Boolean(issue.read),rating:issue.user_rating}];
    }).filter(([,item])=>item.read||item.rating!==null));
  }
  reviewValue(item){
    const rating=item?.rating==null?null:Number(item.rating);
    if(rating!==null&&(!Number.isInteger(rating)||rating<1||rating>5))throw new AppError(502,'Metron returned an invalid personal rating.');
    return {read:Boolean(item?.is_read),rating};
  }
  makeReviewReport(remote){
    const allLocal=this.localReviews();
    const local=new Map([...allLocal].filter(([id])=>this.repo.issueStatus(id).owned));
    const remoteRead=new Map([...remote].filter(([,item])=>item.is_read||item.rating!=null));
    const ids=new Set([...local.keys(),...remoteRead.keys()]);let shared=0,metronShared=0;const missing=[];
    for(const id of ids){
      const l=allLocal.get(id),r=remote.get(id),rv=this.reviewValue(r),lv={read:l?.read||false,rating:l?.rating??null};
      if(l&&remoteRead.has(id)&&lv.read===rv.read&&(lv.rating===null?null:metronRating(lv.rating))===rv.rating){metronShared++;if(local.has(id))shared++;continue;}
      const directions=[];
      // Metron exposes a rating patch and an additive read scrobble, but no unread operation.
      const owned=this.repo.issueStatus(id).owned;
      if(l && owned && (lv.read||!rv.read))directions.push('to-metron');
      if(remoteRead.has(id))directions.push('to-dangerroom');
      missing.push({key:`review:${id}`,issue_id:id,collection_id:r?.id??null,label:title(l?.issue||r.issue),local:lv,metron:rv,directions,
        note:[!owned?'DangerRoom → Metron requires this comic to be in My Collection.':'',!lv.read&&rv.read?'Metron cannot be marked unread through its API.':''].filter(Boolean).join(' ')});
    }
    missing.sort((a,b)=>a.label.localeCompare(b.label,undefined,{numeric:true}));
    this.reviewRemote=remote;
    this.reviewReport={id:randomUUID(),checked_at:new Date().toISOString(),local_count:local.size,metron_count:remoteRead.size,shared,local_shared:shared,metron_shared:metronShared,
      local_percent:local.size?shared/local.size*100:100,metron_percent:remoteRead.size?metronShared/remoteRead.size*100:100,missing};
    return this.reviewReport;
  }
  checkReviews(confirmed){
    if(confirmed!==true)throw new AppError(400,'Confirm the API-intensive review check.');
    return this.launch('check',async()=>{this.reviewReport=null;this.makeReviewReport(await this.remoteInventory());this.job.progress='Review check complete.';},'reviews');
  }
  synchronizeReviews(data){
    if(!this.settings.reviews||!this.account)throw new AppError(409,'Enable review integration first.');
    if(!this.reviewReport||data.report_id!==this.reviewReport.id)throw new AppError(409,'Run the review synchronization check again.');
    if(!Array.isArray(data.selected)||!data.selected.length||data.selected.length>20000||data.selected.some(key=>typeof key!=='string'))throw new AppError(400,'Select one or more review entries.');
    const keys=new Set(data.selected),rows=this.reviewReport.missing.filter(row=>keys.has(row.key));
    if(rows.length!==keys.size)throw new AppError(400,'Choose entries from the current review check.');
    const directions=data.directions;
    if(!directions||typeof directions!=='object'||Array.isArray(directions)||rows.some(row=>!row.directions.includes(directions[row.key])))throw new AppError(400,'Choose an available synchronization direction for every selected review.');
    const plans=rows.map(row=>({...row,direction:directions[row.key]}));
    return this.launch('synchronize',async()=>{
      let completed=0;
      for(const row of plans){
        this.job.progress=`Synchronizing reviews ${++completed} of ${plans.length}: ${row.label}`;
        try{
          const local=this.repo.issue(row.issue_id),lv={read:Boolean(local?.read),rating:local?.user_rating??null};
          if(lv.read!==row.local.read||lv.rating!==row.local.rating)throw new AppError(409,'DangerRoom review changed after the check; run a fresh check.');
          let remote=this.reviewRemote.get(row.issue_id);
          if(remote){
            remote=await this.provider(()=>this.metron.get(`collection/${remote.id}/`,0,true));
            const rv=this.reviewValue(remote);
            if(remote.issue?.id!==row.issue_id||rv.read!==row.metron.read||rv.rating!==row.metron.rating)throw new AppError(409,'Metron review changed after the check; run a fresh check.');
          }
          const latest=this.repo.issue(row.issue_id);
          if(Boolean(latest?.read)!==row.local.read||(latest?.user_rating??null)!==row.local.rating)throw new AppError(409,'DangerRoom review changed during synchronization; run a fresh check.');
          if(row.direction==='to-metron'){
            const beforeRequest=()=>this.requireExportOwnership(row.issue_id);beforeRequest();
            remote=remote||await this.add(row.issue_id,{beforeRequest});
            const rv=this.reviewValue(remote);
            if(!lv.read&&rv.read)throw new AppError(409,'Metron cannot be marked unread through its API.');
            // Never resend an already-read issue: review reconciliation is not journal backfill.
            if(lv.read&&!rv.read){
              const dateRead=local.read?.read_at;
              const payload={issue_id:row.issue_id,...(dateRead?{date_read:dateRead}:{})};
              await this.provider(()=>this.metron.request('collection/scrobble/',{method:'POST',body:payload,beforeRequest}));
              remote={...remote,is_read:true};
            }
            const rating=lv.rating===null?null:metronRating(lv.rating);
            if(this.reviewValue(remote).rating!==rating)await this.provider(()=>this.metron.request(`collection/${remote.id}/`,{method:'PATCH',body:{rating},beforeRequest}));
            this.reviewRemote.set(row.issue_id,{...remote,rating});
          }else{
            if(!remote)throw new AppError(409,'Metron review no longer exists.');
            let issue=local,edition=local?.editions.find(e=>e.key===local.read?.edition_key)||local?.editions[0];
            if(!edition){issue=await this.provider(()=>this.metron.issue(row.issue_id));edition=issue.editions.find(e=>e.key==='standard');}
            if(!edition)throw new AppError(502,'No cover metadata is available.');
            const file=edition.cover_file||await this.covers.save(edition.source_image);
            const current=this.repo.issue(row.issue_id);
            if(Boolean(current?.read)!==row.local.read||(current?.user_rating??null)!==row.local.rating)throw new AppError(409,'DangerRoom review changed during synchronization; run a fresh check.');
            const rv=this.reviewValue(remote);
            // Preserve a local half-star value when its mapped Metron rating already matches.
            const rating=lv.rating!==null&&metronRating(lv.rating)===rv.rating?lv.rating:rv.rating;
            const {editions,copies,read,saved_at,user_rating,reading_log_count,subscribed,...metadata}=issue;
            this.repo.reconcileReview(metadata,edition,file,{read:rv.read,rating});
          }
        }catch(error){
          this.job.errors.push({key:row.key,label:row.label,error:error.status?error.message:'Review synchronization failed. Check again before retrying.'});
          if([502,503].includes(error.status)){this.job.progress='Stopped after a provider request failure. Remaining reviews are available after a new check.';break;}
        }
      }
      this.makeReviewReport(this.reviewRemote);this.report=null;
      if(!this.job.errors.length)this.job.progress='Selected reviews synchronized.';
    },'reviews');
  }
  synchronize(data){
    this.requireInventory();
    if(!this.report||data.report_id!==this.report.id)throw new AppError(409,'Run Check Synchronization again before synchronizing.');
    if(data.all!==true&&(!Array.isArray(data.selected)||!data.selected.length||data.selected.length>20000||data.selected.some(key=>typeof key!=='string')))throw new AppError(400,'Select one or more inventory entries.');
    const keys=new Set(data.all===true ? this.report.missing.map(row=>row.key) : data.selected),rows=this.report.missing.filter(row=>keys.has(row.key));
    if(!rows.length)throw new AppError(400,'Select one or more inventory entries.');
    if(rows.length!==keys.size)throw new AppError(400,'Choose only entries from the current inventory check.');
    return this.launch('synchronize',async()=>{
      let completed=0;
      for(const row of rows){
        if(this.stopped)throw new AppError(503,'Server stopped before synchronization finished. Run a new inventory check after restart.');
        this.job.progress=`Synchronizing ${++completed} of ${rows.length}: ${row.label}`;
        try{
          if(row.direction==='to-metron'){
            if(!this.repo.issueStatus(row.issue_id).owned)throw new AppError(409,'No longer owned in DangerRoom; skipped.');
            this.remote.set(row.issue_id,await this.add(row.issue_id));
          }else{
            // Revalidate a selected remote entry before importing a potentially stale check.
            const item=await this.provider(()=>this.metron.get(`collection/${row.collection_id}/`,0,true));
            if(item.issue?.id!==row.issue_id)throw new AppError(409,'Metron inventory entry changed; run a new check.');
            if(!this.repo.issueStatus(row.issue_id).owned){
              const local=this.repo.issue(row.issue_id);
              let edition=local?.editions.find(e=>e.key==='standard');
              const issue=edition ? local : await this.provider(()=>this.metron.issue(row.issue_id));
              edition=edition||issue.editions.find(e=>e.key==='standard');
              if(!edition)throw new AppError(502,'Metron returned no standard cover.');
              const file=edition.cover_file||await this.covers.save(edition.source_image);
              const {editions,copies,read,saved_at,user_rating,reading_log_count,subscribed,...metadata}=issue;
              // Metadata/artwork fetches yield to ordinary local additions. Recheck immediately before saving.
              if(!this.repo.issueStatus(row.issue_id).owned)this.repo.save(metadata,edition,file,{owned:true,read:false},{integrate:false});
            }
          }
        }catch(error){
          this.job.errors.push({key:row.key,label:row.label,error:error.status ? error.message : 'Synchronization failed; run a new check before retrying.'});
          if([502,503].includes(error.status)){this.job.progress='Stopped after a provider pause or request failure. Unprocessed entries remain in the report for a later synchronization.';break;}
        }
      }
      this.makeReport(this.remote);
      if(!this.job.errors.length)this.job.progress='Selected inventory entries synchronized.';
    });
  }
}
