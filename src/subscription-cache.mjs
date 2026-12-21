export function subscriptionRelease(repo,row) {
  const standard={key:'standard',name:'Standard cover',source_image:row.image};
  return {...row,...repo.issueStatus(row.id),subscribed:true,
    edition:repo.subscriptionCover(row.id)||standard,
    thumbnail_edition:repo.subscriptionCover(row.id,{collected:true})||standard};
}

export class SubscriptionCache {
  constructor(repo,metron,{timeZone=process.env.SUBSCRIPTION_REFRESH_TZ||'America/New_York'}={}) {
    this.repo=repo;this.metron=metron;
    this.clock=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
    this.snapshot=repo.subscriptionSnapshot();
  }
  status() {
    return {running:Boolean(this.job),updated_at:this.snapshot?.updated_at||null,error:this.error||null};
  }
  data() {
    const items=this.repo.subscriptions();
    const catalogs=Object.fromEntries(items.filter(s=>Object.hasOwn(this.snapshot?.catalogs||{},s.id))
      .map(s=>[s.id,this.snapshot.catalogs[s.id]]));
    if(items.some(s=>!Object.hasOwn(catalogs,s.id))&&!this.error&&!this.stopped)this.refresh();
    return {items,catalogs,...this.status()};
  }
  refresh() {
    if(this.job||this.stopped)return this.status();
    this.error=null;
    this.job=this.generate().catch(error=>{if(!this.stopped)this.error=error.message||'Subscription refresh failed.';})
      .finally(()=>{this.job=null;});
    return this.status();
  }
  async generate() {
    const catalogs={};
    for(const series of this.repo.subscriptions()) {
      const rows=new Map();
      for(let page=1;page<=10000;page++) {
        if(this.stopped)return;
        const result=await this.metron.subscriptionPage(series.id,page,{fresh:true});
        for(const row of result.results)if(row.store_date)rows.set(row.id,row);
        if(!result.next)break;
        if(page===10000)throw Error('Too many subscription issue pages.');
      }
      catalogs[series.id]=[...rows.values()];
    }
    if(this.stopped)return;
    for(const id of Object.keys(catalogs))catalogs[id]=catalogs[id].map(row=>subscriptionRelease(this.repo,row));
    const snapshot={updated_at:new Date().toISOString(),catalogs};
    this.repo.saveSubscriptionSnapshot(snapshot);this.snapshot=snapshot;
  }
  scheduledDay(date) {
    const parts=Object.fromEntries(this.clock.formatToParts(date).map(p=>[p.type,p.value]));
    const day=new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00Z`);
    if(Number(parts.hour)<3)day.setUTCDate(day.getUTCDate()-1);
    return day.toISOString().slice(0,10);
  }
  start() {
    const tick=()=>{
      const day=this.scheduledDay(new Date());
      if(this.job||this.lastAttempt===day)return;
      if(this.snapshot&&this.scheduledDay(new Date(this.snapshot.updated_at))===day)return;
      this.lastAttempt=day;this.refresh();
    };
    tick();this.timer=setInterval(tick,30000);this.timer.unref();
  }
  async close() {
    this.stopped=true;clearInterval(this.timer);await this.job;
  }
}
