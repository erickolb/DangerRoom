import {setTimeout as sleepTimer} from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { AppError, positiveId } from './errors.mjs';
import {subscriptionWeek} from '../public/subscription-dates.js';

const imageHosts = new Set(['static.metron.cloud', 'metron.cloud']);
export function imageURL(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && imageHosts.has(url.hostname) && !url.username && !url.password && !url.port && url.pathname.startsWith('/media/') ? url.href : null;
  } catch { return null; }
}
export function resourceURL(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && u.hostname === 'metron.cloud' && !u.username && !u.password && !u.port ? u.href : null; } catch { return null; }
}
export function editionsFor(raw) {
  const base = { key: 'standard', name: 'Standard cover', source_image: imageURL(raw.image), upc: raw.upc || '', sku: raw.sku || '', price: raw.price ?? null, price_currency: raw.price_currency || '' };
  return [base, ...(raw.variants || []).map(v => {
    // Nested variants currently have no ID. Preserve the exact metadata and use a stable fingerprint, not array position.
    const identity = [v.name || '', v.upc || '', v.sku || '', imageURL(v.image) || ''];
    return { key: `variant-${createHash('sha256').update(JSON.stringify(identity)).digest('hex')}`, name: v.name || 'Unnamed variant', source_image: imageURL(v.image), upc: v.upc || '', sku: v.sku || '', price: v.price ?? null, price_currency: v.price_currency || '' };
  })];
}
export function seriesType(value) {
  return value && Number.isSafeInteger(value.id) && value.id>0 && typeof value.name==='string' && value.name.trim()
    ? {id:value.id,name:value.name.trim()} : null;
}
export function essentialIssue(raw) {
  return {
    id: positiveId(raw.id), series: { id: raw.series.id, name: raw.series.name, volume: raw.series.volume, year_began: raw.series.year_began, language: raw.series.language || null, series_type: seriesType(raw.series.series_type) },
    display_name: `${raw.series.name}${raw.series.year_began ? ` (${raw.series.year_began})` : ''} #${raw.number}`,
    number: String(raw.number), alt_number: raw.alt_number || '', title: raw.title || '', name: raw.name || [],
    publisher: raw.publisher || null, imprint: raw.imprint || null,
    cover_date: raw.cover_date || null, store_date: raw.store_date || null, isbn: raw.isbn || '',
    page_count: raw.page ?? raw.page_count ?? null, rating: raw.rating || null,
    resource_url: resourceURL(raw.resource_url), modified: raw.modified || null,
    attribution: Array.isArray(raw.attribution) ? raw.attribution : [],
  };
}
export function searchFilters(params) {
  if (params.has('cover_hash_near')) {
    const hash=params.get('cover_hash_near'), distance=params.get('cover_hash_max_distance') ?? '14';
    const page=positiveId(params.get('page') || 1,'Page');
    if(!/^[a-f0-9]{16}$/i.test(hash) || !/^(1[0-9]|20)$/.test(distance) || page>10000) throw new AppError(400,'Choose a valid cover hash and a distance from 10 to 20.');
    return new URLSearchParams({cover_hash_near:hash.toLowerCase(),cover_hash_max_distance:distance,page:String(page)});
  }
  const q = (params.get('q') || '').trim();
  const number = (params.get('number') || '').trim();
  const year = (params.get('year') || '').trim();
  const upc = (params.get('upc') || '').trim();
  const page = positiveId(params.get('page') || 1, 'Page');
  if ((!q && !upc) || q.length > 160 || number.length > 30 || page > 10000) throw new AppError(400, 'Enter a series name or UPC, using a shorter search if needed.');
  if (year && !/^\d{4}$/.test(year)) throw new AppError(400, 'Series year must contain four digits.');
  if (upc && !/^\d{1,18}$/.test(upc)) throw new AppError(400, 'Enter a UPC containing 1–18 digits.');
  const filters = new URLSearchParams();
  if (params.get('mode') === 'upc' && !upc) throw new AppError(400, 'Enter a UPC to search.');
  if (params.get('mode') !== 'upc') {
    if (q) filters.set('series_name', q);
    if (number) filters.set('number', number);
    if (year) filters.set('series_year_began', year);
  }
  if (upc) filters.set(upc.length > 12 ? 'upc' : 'upc_starts_with', upc);
  filters.set('page', String(page));
  return filters;
}

export class Metron {
  constructor(repo, { token = '', username = '', password = '', fetchImpl = fetch, interval = 3100, now = Date.now, sleep = (ms,signal)=>sleepTimer(ms,undefined,{signal}) } = {}) {
    this.repo = repo; this.fetch = fetchImpl; this.interval = interval;this.now=now;this.sleep=sleep;this.shutdown=new AbortController();
    this.authorization = token ? `Bearer ${token}` : username && password ? `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` : '';
    this.repo.db.exec("CREATE TABLE IF NOT EXISTS metron_diagnostics (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL)");
    const saved = this.repo.db.prepare('SELECT payload FROM metron_diagnostics WHERE id=1').get();
    this.observed = saved ? JSON.parse(saved.payload) : { since: this.now(), requests: 0, cache_hits: 0, windows: {}, recent: [] };
    delete this.observed.scan_requests; delete this.observed.last_scan;
    this.observed.recent = this.observed.recent.map(entry => ({...entry, source:'DangerRoom'}));
    this.cacheGeneration = 0; this.inflight = new Map(); this.queue = Promise.resolve();
    this.persistDiagnostics();
  }
  close(){this.shutdown.abort();}
  pacingInterval(){
    let interval=Math.max(this.interval,this.repo.stateGet('request_interval'));
    for(const window of Object.values(this.observed.windows)){
      if(window?.remaining>0 && window.reset*1000>this.now())interval=Math.max(interval,Math.ceil((window.reset*1000-this.now())/window.remaining)+25);
    }
    return interval;
  }
  async waitUntil(until){
    while(until>this.now()){
      if(this.shutdown.signal.aborted)throw new AppError(503,'DangerRoom is stopping; queued Metron work is retained.');
      try{await this.sleep(Math.min(1000,until-this.now()),this.shutdown.signal);}
      catch{throw new AppError(503,'DangerRoom is stopping; queued Metron work is retained.');}
    }
    if(this.shutdown.signal.aborted)throw new AppError(503,'DangerRoom is stopping; queued Metron work is retained.');
  }
  get configured() { return Boolean(this.authorization); }
  get accountKey() { return this.configured ? createHash('sha256').update(this.authorization).digest('hex') : ''; }
  persistDiagnostics() {
    this.repo.db.prepare('INSERT OR REPLACE INTO metron_diagnostics VALUES (1,?)').run(JSON.stringify(this.observed));
  }
  diagnostics() {
    return { ...this.observed, configured: this.configured, server_time: this.now(),
      blocked_until: this.repo.stateGet('blocked_until'), burst_until: this.repo.stateGet('burst_until'),
      sustained_until: this.repo.stateGet('sustained_until'), next_request: this.repo.stateGet('next_request'),
      interval_ms: this.pacingInterval(), in_flight: this.inflight.size,
      cached_entries: this.repo.db.prepare('SELECT COUNT(*) AS n FROM cache WHERE expires_at>?').get(this.now()).n };
  }
  flushQueryCache() {
    this.cacheGeneration++;
    const cleared = this.repo.db.prepare('DELETE FROM cache').run().changes;
    return { cleared, ...this.diagnostics() };
  }
  async get(path, ttl, fresh = false) { return this.request(path,{ttl,fresh}); }
  async request(path, {ttl=0,fresh=true,method='GET',body,beforeRequest}={}) {
    if(method!=='GET'){fresh=true;ttl=0;}
    const cacheGeneration = this.cacheGeneration;
    const requestKey = method==='GET' ? (fresh ? `fresh:${path}` : path) : Symbol(path);
    const cached = !fresh && this.repo.cacheGet(path);
    if (cached) { this.observed.cache_hits++; this.persistDiagnostics(); return cached; }
    if (this.inflight.has(requestKey)) return this.inflight.get(requestKey);
    const task = this.queue.then(async () => {
      const existing = !fresh && this.repo.cacheGet(path);
      if (existing) return existing;
      if (!this.configured) throw new AppError(503, 'Metron is not connected yet. Add METRON_API_TOKEN to .env and restart DangerRoom. Your saved collection remains available.');
      const checkPause=()=>{
        const now=this.now(),blocked=this.repo.stateGet('blocked_until');
        if(blocked<=now)return;
        const daily=this.repo.stateGet('sustained_until')>now,burst=this.repo.stateGet('burst_until')>now;
        throw new AppError(429,daily ? 'Metron’s daily request limit has been reached.' : burst ? 'Metron’s per-minute request limit has been reached. Daily quota may still be available.' : 'Metron has asked DangerRoom to pause requests; this does not necessarily mean your daily quota is exhausted.',Math.ceil((blocked-now)/1000));
      };
      checkPause();
      await this.waitUntil(this.repo.stateGet('next_request'));
      checkPause();
      beforeRequest?.();
      this.repo.statePut('next_request', this.now() + this.pacingInterval());
      this.observed.requests++;
      const entry = { at: this.now(), source: 'DangerRoom', status: 'pending' };
      this.observed.recent.unshift(entry); this.observed.recent.length = Math.min(20, this.observed.recent.length);
      this.persistDiagnostics();
      let response;
      try { response = await this.fetch(`https://metron.cloud/api/${path}`, { method, ...(body===undefined?{}:{body:JSON.stringify(body)}), headers: { Authorization: this.authorization, Accept: 'application/json', ...(body===undefined?{}:{'Content-Type':'application/json'}), 'User-Agent': 'DangerRoom (personal comic inventory)' }, signal: AbortSignal.any([AbortSignal.timeout(20000),this.shutdown.signal]), redirect: 'error' }); }
      catch { entry.status = 'network error'; this.persistDiagnostics(); throw new AppError(502, 'Could not reach Metron. Try again shortly; saved comics remain available.'); }
      entry.status = response.status;
      this.observed.last_response = this.now();
      for (const name of ['Burst', 'Sustained']) {
        const read = field => {
          const raw = response.headers.get(`X-RateLimit-${name}-${field}`);
          return raw !== null && raw.trim() !== '' && Number.isFinite(Number(raw)) ? Number(raw) : null;
        };
        this.observed.windows[name] = { limit: read('Limit'), remaining: read('Remaining'), reset: read('Reset'), observed_at: this.now() };
      }
      this.persistDiagnostics();
      let until = 0;
      for (const window of ['Burst', 'Sustained']) {
        if (response.headers.get(`X-RateLimit-${window}-Remaining`) === '0') {
          const reset = Number(response.headers.get(`X-RateLimit-${window}-Reset`)) * 1000;
          if (Number.isFinite(reset) && reset > this.now()) {
            this.repo.statePut(window === 'Burst' ? 'burst_until' : 'sustained_until', reset);
            until = Math.max(until, reset);
          }
        }
      }
      if (response.status === 429) {
        this.repo.statePut('request_interval',Math.min(60000,Math.max(1000,this.pacingInterval()*2)));
        const retry = response.headers.get('Retry-After');
        const seconds = /^\d+$/.test(retry || '') ? Number(retry) : Math.max(0, (Date.parse(retry) - this.now()) / 1000);
        until = Math.max(until, this.now() + (Number.isFinite(seconds) && seconds > 0 ? seconds : 60) * 1000);
      }
      if (until > this.now()) this.repo.statePut('blocked_until', Math.max(until,this.repo.stateGet('blocked_until')));
      this.repo.statePut('next_request',Math.max(this.repo.stateGet('next_request'),this.now()+this.pacingInterval()));
      if (response.status === 429) throw new AppError(429, 'Metron has asked us to pause. Please try again after the waiting period.', Math.max(1, Math.ceil((until - this.now()) / 1000)));
      if ([401, 403].includes(response.status)) throw new AppError(502, 'Metron rejected the configured credentials. Check your API token and restart DangerRoom.');
      if (response.status === 404) throw new AppError(404, 'No matching Metron comic or collection item was found.');
      if(response.status===400)throw new AppError(502,'Metron rejected the submitted account data.');
      if (!response.ok) throw new AppError(502, 'Metron is temporarily unavailable. Please try again later.');
      let payload;
      try { payload = await response.json(); } catch { throw new AppError(502, 'Metron returned an unexpected response.'); }
      if (ttl > 0 && cacheGeneration === this.cacheGeneration) this.repo.cachePut(path, payload, ttl);
      return payload;
    });
    this.queue = task.catch(() => {});
    this.inflight.set(requestKey, task);
    try { return await task; } finally { this.inflight.delete(requestKey); }
  }
  async search(params) {
    const filters = searchFilters(params);
    const imageSearch=filters.has('cover_hash_near');
    const data = await this.get(`issue/?${filters}`, imageSearch ? 0 : 6 * 60 * 60 * 1000, imageSearch);
    const results=data.results.map(r=>{
      const cached=this.repo.cacheGet(`series/${positiveId(r.series.id)}/`);
      const type=seriesType(r.series.series_type)||seriesType(r.series_type)||seriesType(this.repo.knownSeriesType?.(r.series.id))||seriesType(cached?.id===r.series.id ? cached.series_type : null);
      return {id:r.id,display_name:r.issue||`${r.series.name} #${r.number}`,series:{...r.series,series_type:type},
        series_type_pending:!type && cached?.id!==r.series.id,
        number:r.number,cover_date:r.cover_date,image:imageURL(r.image)};
    });
    return {count:data.count,page:Number(filters.get('page')),next:Boolean(data.next),previous:Boolean(data.previous),results};
  }

  async enrichSeriesType(id) {
    id=positiveId(id,'Series');
    const series=await this.get(`series/${id}/`,24*60*60*1000);
    if(series.id!==id)throw new AppError(502,'Metron returned unexpected series data.');
    return {series_id:id,series_type:seriesType(series.series_type),quota_exhausted:this.repo.stateGet('blocked_until')>this.now()};
  }

  async subscriptionPage(id, page=1, {view='list',today,fresh=false}={}) {
    id=positiveId(id,'Series');page=positiveId(page,'Page');
    if(page>10000)throw new AppError(400,'Invalid results page.');
    if(!['week','upcoming','missing','list'].includes(view))throw new AppError(400,'Choose a subscription view.');
    const filters=new URLSearchParams({series_id:String(id),page:String(page)});
    if(view!=='list'){
      let week;try{week=subscriptionWeek(today);}catch{throw new AppError(400,'Choose a valid date.');}
      if(view==='week'){filters.set('store_date_range_after',week.start);filters.set('store_date_range_before',week.end);}
      if(view==='upcoming')filters.set('store_date_range_after',new Date(Date.parse(week.end+'T12:00:00Z')+86400000).toISOString().slice(0,10));
      if(view==='missing')filters.set('store_date_range_before',new Date(Date.parse(week.start+'T12:00:00Z')-86400000).toISOString().slice(0,10));
    }
    const data=await this.get(`issue/?${filters}`,6*60*60*1000,fresh);
    if(!Array.isArray(data.results)||data.results.some(r=>r.series?.id!==id))throw new AppError(502,'Metron returned unexpected series issues.');
    return {page,next:Boolean(data.next),results:data.results.map(r=>({
      id:positiveId(r.id),series:r.series,number:String(r.number),display_name:r.issue||`${r.series.name} #${r.number}`,
      cover_date:r.cover_date||null,store_date:r.store_date||null,image:imageURL(r.image),
    }))};
  }

  async seriesTypes() {
    const types=new Map();
    for(let page=1;page<=10;page++){
      const data=await this.get(`series_type/?page=${page}`,24*60*60*1000);
      const rows=Array.isArray(data)?data:data.results;
      if(!Array.isArray(rows))throw new AppError(502,'Metron returned an unexpected series-type list.');
      for(const row of rows){const type=seriesType(row);if(type)types.set(type.id,type);}
      if(!data.next)return [...types.values()].sort((a,b)=>a.name.localeCompare(b.name));
    }
    throw new AppError(502,'Metron returned too many series-type pages.');
  }
  async issue(id, fresh = false) {
    const raw = await this.get(`issue/${positiveId(id)}/`, 24 * 60 * 60 * 1000, fresh);
    if (raw.id !== Number(id) || !raw.series?.name) throw new AppError(502, 'Metron returned incomplete comic data.');
    return { ...essentialIssue(raw), editions: editionsFor(raw) };
  }
}
