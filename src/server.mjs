import { validateLogDate } from './reading-log.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, Repository } from './database.mjs';
import { Metron } from './metron.mjs';
import { MetronIntegration } from './metron-integration.mjs';
import { Covers } from './covers.mjs';
import { AppError, positiveId } from './errors.mjs';
import { releases } from '../public/releases.js';
import { validateRating } from './ratings.mjs';
import { Devices } from './devices.mjs';
import { SubscriptionCache, subscriptionRelease } from './subscription-cache.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const staticFiles = new Map([
  ['/metron-reviews.js', ['metron-reviews.js','text/javascript; charset=utf-8']],
  ['/metron-control.js', ['metron-control.js','text/javascript; charset=utf-8']],
  ['/journal-share.js', ['journal-share.js','text/javascript; charset=utf-8']],
  ['/cover-art.js', ['cover-art.js','text/javascript; charset=utf-8']],
  ['/cover-unavailable.png', ['cover-unavailable.png','image/png']],
  ['/cover-loading.gif', ['cover-loading.gif','image/gif']],
  ['/cover-loading.png', ['cover-loading.png','image/png']],
  ['/recovery.js', ['recovery.js','text/javascript; charset=utf-8']],
  ['/subscriptions.png', ['subscriptions.png','image/png']],
  ['/subscriptions.js', ['subscriptions.js','text/javascript; charset=utf-8']],
  ['/subscription-dates.js', ['subscription-dates.js','text/javascript; charset=utf-8']],
  ['/upc-scanner.js', ['upc-scanner.js', 'text/javascript; charset=utf-8']],
  ['/barcode.svg', ['barcode.svg', 'image/svg+xml']],
  ['/mobile.js', ['mobile.js', 'text/javascript; charset=utf-8']],
  ['/image-search.png', ['image-search.png', 'image/png']],
  ['/slideshow.png', ['slideshow.png', 'image/png']],
  ['/black-bag.png', ['black-bag.png', 'image/png']],
  ['/black-bag.svg', ['black-bag.svg', 'image/svg+xml']],
  ['/slideshow.js', ['slideshow.js', 'text/javascript; charset=utf-8']],
  ['/cover-transition.js', ['cover-transition.js', 'text/javascript; charset=utf-8']],
  ['/search-filters.js', ['search-filters.js', 'text/javascript; charset=utf-8']],
  ['/search-enrichment.js', ['search-enrichment.js', 'text/javascript; charset=utf-8']],
  ['/comic-title.js', ['comic-title.js', 'text/javascript; charset=utf-8']], ['/format-tpb.png', ['format-tpb.png', 'image/png']], ['/format-hc.png', ['format-hc.png', 'image/png']], ['/format-omni.png', ['format-omni.png', 'image/png']], ['/format-gn.png', ['format-gn.png', 'image/png']],
  ['/ratings.js', ['ratings.js', 'text/javascript; charset=utf-8']],
  ['/reading-log.js', ['reading-log.js', 'text/javascript; charset=utf-8']], ['/reading-log.png', ['reading-log.png', 'image/png']],
  ['/series-ratings.js', ['series-ratings.js', 'text/javascript; charset=utf-8']],
  ['/duplicate.png', ['duplicate.png', 'image/png']], ['/unread.png', ['unread.png', 'image/png']],
  ['/metron.svg', ['metron.svg', 'image/svg+xml']],
  ['/boxes.png', ['boxes.png', 'image/png']], ['/star.png', ['star.png', 'image/png']],
  ['/actions.js', ['actions.js','text/javascript; charset=utf-8']],
  ['/wanted-variants.js', ['wanted-variants.js','text/javascript; charset=utf-8']],
  ['/', ['index.html', 'text/html; charset=utf-8']], ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']], ['/releases.js', ['releases.js', 'text/javascript; charset=utf-8']],
  ['/shopping-list.png', ['shopping-list.png', 'image/png']],
  ['/mask.png', ['mask.png', 'image/png']], ['/box-add.png', ['box-add.png', 'image/png']], ['/book-check.png', ['book-check.png', 'image/png']],
]);
async function body(req,limit=8192) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new AppError(415, 'Send JSON data.');
  let text = '';
  for await (const chunk of req) { text += chunk; if (text.length > limit) throw new AppError(413, 'Request is too large.'); }
  try { const data = JSON.parse(text); if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error(); return data; }
  catch { throw new AppError(400, 'Invalid JSON data.'); }
}
function flags(data) {
  if(Object.hasOwn(data,'log_date'))validateLogDate(data.log_date);
  if (Object.hasOwn(data, 'rating')) validateRating(data.rating);
  if (typeof data.owned !== 'boolean' || typeof data.read !== 'boolean' || (!data.owned && !data.read && data.rating == null)) throw new AppError(400, 'Choose ownership, read status, or both.');
  if (typeof data.edition_key !== 'string' || data.edition_key.length > 100) throw new AppError(400, 'Choose the exact cover before saving.');
}
export function createApp(options = {}) {
  const dataDir = resolve(options.dataDir || process.env.DATA_DIR || join(root, 'data'));
  const db = openDatabase(dataDir), repo = new Repository(db);
  const devices = new Devices(db);
  const metron = options.metron || new Metron(repo, { token: process.env.METRON_API_TOKEN, username: process.env.METRON_USERNAME, password: process.env.METRON_PASSWORD, ...options.metronOptions });
  const covers = options.covers || new Covers(dataDir, options.imageFetch, { db, ...options.coverOptions });
  const integration=new MetronIntegration(repo,metron,covers,options.integrationOptions);
  const subscriptionCache=new SubscriptionCache(repo,metron,options.subscriptionCacheOptions);
  const hosts = new Set(['127.0.0.1', 'localhost', '[::1]', ...(process.env.ALLOWED_HOSTS || '').split(',').map(h => h.trim()).filter(Boolean)]);
  const server = createServer(async (req, res) => {
    const send = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: https://static.metron.cloud https://metron.cloud; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    try {
      const host = new URL(`http://${req.headers.host || 'invalid'}`);
      if (!hosts.has(host.hostname)) throw new AppError(403, 'This host is not allowed.');
      const url = new URL(req.url, host);
      const mobile = url.pathname.startsWith('/mobile/');
      if (mobile) url.pathname = url.pathname.slice(7);
      if (req.headers['sec-fetch-site'] === 'cross-site' && !['GET', 'HEAD'].includes(req.method)) throw new AppError(403, 'Cross-site changes are not allowed.');
      if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin && new URL(req.headers.origin).host !== host.host) throw new AppError(403, 'Cross-site changes are not allowed.');
      if (req.method === 'GET' && url.pathname === '/api/health' && !mobile) return send(200, { status: 'ok', version: releases[0].version, metron_configured: metron.configured, mobile_api: 1 });
      // Mobile always needs an approved device, even on trusted-network installations.
      const device = devices.authenticate(req);
      if (mobile && !device) throw new AppError(401, 'Configure an approved device ID and secret.');
      if (req.method === 'GET' && url.pathname === '/api/device') return send(200, { authorized: device, version: releases[0].version });
      if (req.method === 'GET' && url.pathname === '/api/health') return send(200, { status: 'ok', version: releases[0].version, metron_configured: metron.configured, mobile_api: 1 });
      if (req.method === 'GET' && url.pathname === '/api/slideshow') {
        const unique = new Map();
        for (const row of repo.collection('owned', '')) {
          if (row.edition.cover_file && !row.edition.black_bagged) unique.set(`${row.issue.id}:${row.edition.key}`, row);
        }
        return send(200, { items: [...unique.values()] });
      }
      if(url.pathname.startsWith('/api/metron/integration')){
        if(mobile)throw new AppError(403,'Manage Metron account integration in the web application.');
        if(req.method==='GET'&&url.pathname==='/api/metron/integration')return send(200,integration.state());
        if(req.method==='PATCH'&&url.pathname==='/api/metron/integration')return send(200,integration.update(await body(req)));
        if(req.method==='POST'&&url.pathname==='/api/metron/integration/reviews/check')return send(202,integration.checkReviews((await body(req)).confirmed));
        if(req.method==='POST'&&url.pathname==='/api/metron/integration/reviews/synchronize')return send(202,integration.synchronizeReviews(await body(req,1024*1024)));
        if(req.method==='POST'&&url.pathname==='/api/metron/integration/check')return send(202,integration.check((await body(req)).confirmed));
        if(req.method==='POST'&&url.pathname==='/api/metron/integration/synchronize')return send(202,integration.synchronize(await body(req,1024*1024)));
        const retry=url.pathname.match(/^\/api\/metron\/integration\/events\/(\d+)\/retry$/);
        if(req.method==='POST'&&retry)return send(200,integration.retry(retry[1]));
        throw new AppError(404,'Integration action not found.');
      }
      if (req.method === 'POST' && url.pathname === '/api/metron/cache/flush') return send(200, metron.flushQueryCache());
      if (req.method === 'GET' && url.pathname === '/api/metron/diagnostics') return send(200, metron.diagnostics());
      if(req.method==='GET'&&url.pathname==='/api/series-types')return send(200,{items:await metron.seriesTypes()});
      if (req.method === 'GET' && url.pathname === '/api/search') {
        if(url.searchParams.has('cover_hash_near') && !mobile) throw new AppError(403,'Image cover search is available only through Hardlight.');
        const result=await metron.search(url.searchParams);
        result.results=result.results.map(row=>({...row,...repo.issueStatus(row.id),subscribed:repo.isSubscribed(row.series.id),cover_file:repo.ownedCover(row.id)?.cover_file || null}));
        return send(200,result);
      }
      if(req.method==='GET'&&url.pathname==='/api/subscriptions')return send(200,{items:repo.subscriptions()});
      if(req.method==='GET'&&url.pathname==='/api/subscriptions/snapshot')return send(200,subscriptionCache.data());
      if(req.method==='GET'&&url.pathname==='/api/subscriptions/refresh')return send(200,subscriptionCache.status());
      if(req.method==='POST'&&url.pathname==='/api/subscriptions/refresh')return send(202,subscriptionCache.refresh());
      const subscriptionMatch=url.pathname.match(/^\/api\/subscriptions\/(\d+)(\/issues)?$/);
      if(subscriptionMatch){
        const id=positiveId(subscriptionMatch[1],'Series');
        if(req.method==='PUT'&&!subscriptionMatch[2]){
          const data=await body(req);
          if(typeof data.subscribed!=='boolean')throw new AppError(400,'Subscription status must be true or false.');
          if(data.subscribed&&!repo.isSubscribed(id)){
            const series=await metron.get(`series/${id}/`,24*60*60*1000);
            if(series.id!==id||typeof series.name!=='string'||!series.name.trim())throw new AppError(502,'Metron returned incomplete series data.');
            repo.subscribe(series);
          }else if(!data.subscribed)repo.unsubscribe(id);
          return send(200,{series_id:id,subscribed:repo.isSubscribed(id)});
        }
        if(req.method==='GET'&&subscriptionMatch[2]){
          if(!repo.isSubscribed(id))throw new AppError(404,'This series is not subscribed.');
          const data=await metron.subscriptionPage(id,url.searchParams.get('page')||1,{view:url.searchParams.get('view')||'list',today:url.searchParams.get('today')});
          data.results=data.results.map(row=>subscriptionRelease(repo,row));
          return send(200,data);
        }
      }
      let match = url.pathname.match(/^\/api\/issues\/(\d+)\/black-bag$/);
      const seriesTypeMatch=url.pathname.match(/^\/api\/metron\/series\/(\d+)\/type$/);
      if(req.method==='GET' && seriesTypeMatch)return send(200,await metron.enrichSeriesType(positiveId(seriesTypeMatch[1],'Series')));
      if (req.method === 'PATCH' && match) {
        const data = await body(req);
        return send(200, repo.setBlackBag(positiveId(match[1]),data.edition_key,data.black_bagged));
      }
      match = url.pathname.match(/^\/api\/metron\/issues\/(\d+)$/);
      if (req.method === 'GET' && match) {
        const issue = await metron.issue(positiveId(match[1]));
        issue.editions = issue.editions.map(e => ({ ...e, ...repo.coverStatus(issue.id,e.key) }));
        const local=repo.issue(issue.id);
        Object.assign(issue,{subscribed:repo.isSubscribed(issue.series.id),saved:Boolean(local),copies:local?.copies || [],read:local?.read || null,user_rating:local?.user_rating ?? null,reading_log_count:local?.reading_log_count || 0});
        return send(200, issue);
      }
      if (req.method === 'GET' && url.pathname === '/api/wants') return send(200, { items: repo.wantList((url.searchParams.get('q') || '').slice(0,160)) });
      if (req.method === 'POST' && url.pathname === '/api/wants') {
        const data = await body(req), id = positiveId(data.issue_id);
        if (typeof data.edition_key !== 'string' || !/^(standard|variant-[a-f0-9]{64})$/.test(data.edition_key)) throw new AppError(400, 'Choose the exact cover first.');
        const status = repo.coverStatus(id,data.edition_key);
        if (status.owned || status.wanted) return send(200, { added: false, ...status });
        const saved = repo.issue(id);
        const issue = saved?.editions.some(e => e.key === data.edition_key) ? saved : await metron.issue(id);
        const edition = issue.editions.find(e => e.key === data.edition_key);
        if (!edition) throw new AppError(400, 'That cover is no longer in the Metron result. Choose a cover again.');
        if (!issue.resource_url) throw new AppError(502, 'Metron did not provide a comic page link. Please try this comic again later.');
        const coverFile = edition.cover_file || await covers.save(edition.source_image);
        return send(200, repo.addWant(issue,edition,coverFile));
      }
      match = url.pathname.match(/^\/api\/wants\/(\d+)\/(standard|variant-[a-f0-9]{64})$/);
      if (req.method === 'DELETE' && match) { repo.removeWant(positiveId(match[1]),match[2]); return send(200, { removed:true }); }
      if (req.method === 'GET' && url.pathname === '/api/collection') {
        const view = url.searchParams.get('view') || 'owned';
        if (!['owned', 'read'].includes(view)) throw new AppError(400, 'Choose owned comics or read comics.');
        return send(200, { view, items: repo.collection(view, (url.searchParams.get('q') || '').slice(0, 160), url.searchParams.get('sort')) });
      }
      match = url.pathname.match(/^\/api\/issues\/(\d+)\/series-ratings$/);
      if (req.method === 'GET' && match) return send(200, repo.seriesRatings(positiveId(match[1])));
      match = url.pathname.match(/^\/api\/issues\/(\d+)\/owned-series$/);
      if (req.method === 'GET' && match) return send(200, { items: repo.ownedSeries(positiveId(match[1])) });
      match = url.pathname.match(/^\/api\/issues\/(\d+)$/);
      if (req.method === 'GET' && match) {
        const issue = repo.issue(positiveId(match[1]));
        if (!issue) throw new AppError(404, 'Comic not found in your collection.');
        return send(200, issue);
      }
      match = url.pathname.match(/^\/api\/issues\/(\d+)\/refresh$/);
      if(req.method==='POST' && match){
        const id=positiveId(match[1]),saved=repo.issue(id);
        if(!saved)throw new AppError(404,'Comic not found in your collection.');
        const fresh=await metron.issue(id,true),updates=[];
        for(const old of saved.editions){
          let edition=fresh.editions.find(e=>e.key===old.key);
          if(!edition){
            // Variant fingerprints can change when Metron corrects the cover URL.
            for(const field of ['upc','sku','name']){
              const matches=fresh.editions.filter(e=>e.key!=='standard' && old[field] && e[field]===old[field]);
              if(matches.length===1){edition=matches[0];break;}
            }
          }
          if(!edition)throw new AppError(409,'A saved cover could not be matched unambiguously on Metron. Your saved comic was not changed.');
          updates.push({...edition,key:old.key,cover_file:await covers.download(edition.source_image)});
        }
        const {editions,...metadata}=fresh;
        return send(200,repo.refreshIssue(metadata,updates));
      }
      if (req.method === 'POST' && url.pathname === '/api/entries') {
        const data = await body(req); flags(data);
        const id = positiveId(data.issue_id);
        let issue = repo.issue(id);
        let edition = issue?.editions.find(e => e.key === data.edition_key);
        if (!edition) { issue = await metron.issue(id); edition = issue.editions.find(e => e.key === data.edition_key); }
        if (!edition) throw new AppError(400, 'That cover is no longer in the Metron result. Choose a cover again.');
        const wanted = repo.want(id,edition.key);
        const coverFile = edition.cover_file || (wanted?.edition.source_image === edition.source_image ? wanted.cover_file : null) || await covers.save(edition.source_image);
        const { editions, copies, read, saved_at, user_rating, reading_log_count, ...metadata } = issue;
        return send(201, repo.save(metadata, edition, coverFile, data));
      }
      if(req.method==='GET'&&url.pathname==='/api/reading-log')return send(200,{month:url.searchParams.get('month'),items:repo.readingLog(url.searchParams.get('month'))});
      match=url.pathname.match(/^\/api\/reading-log\/([a-f0-9-]{36})$/);
      if(req.method==='DELETE'&&match){repo.removeLog(match[1]);return send(200,{removed:true});}
      match=url.pathname.match(/^\/api\/issues\/(\d+)\/reading-log$/);
      if(req.method==='GET'&&match)return send(200,{items:repo.issueLog(positiveId(match[1]))});
      if(req.method==='POST'&&match){const data=await body(req);validateLogDate(data.log_date);return send(201,repo.setRead(positiveId(match[1]),true,data.edition_key,{log_date:data.log_date}));}
      match = url.pathname.match(/^\/api\/issues\/(\d+)\/read$/);
      if (req.method === 'PATCH' && match) {
        const data = await body(req);
        if (typeof data.read !== 'boolean') throw new AppError(400, 'Read status must be true or false.');
        return send(200, repo.setRead(positiveId(match[1]), data.read, data.edition_key, {log_date:data.log_date,remove_log_entries:data.remove_log_entries,rating:data.rating}));
      }
      match = url.pathname.match(/^\/api\/issues\/(\d+)\/rating$/);
      if (req.method === 'PATCH' && match) {
        const data = await body(req);
        return send(200, repo.setRating(positiveId(match[1]), data.rating, data.edition_key));
      }
      match = url.pathname.match(/^\/api\/copies\/([a-f0-9-]{36})$/);
      if (req.method === 'DELETE' && match) { repo.removeCopy(match[1]); return send(200, { removed: true }); }
      if (req.method === 'GET' && url.pathname.startsWith('/covers/')) {
        const filename = url.pathname.slice(8), bytes = await covers.read(filename);
        const type = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }[filename.split('.').at(-1)];
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'private, max-age=15552000, immutable' }); return res.end(bytes);
      }
      const file = staticFiles.get(url.pathname);
      if (req.method === 'GET' && file) {
        const bytes = await readFile(join(root, 'public', file[0]));
        res.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-cache' }); return res.end(bytes);
      }
      throw new AppError(404, 'Page not found.');
    } catch (error) {
      if (error.retryAfter) res.setHeader('Retry-After', String(error.retryAfter));
      if (!res.headersSent) send(error.status || 500, { error: error.status ? error.message : 'Something went wrong. Please try again.', ...(error.retryAfter ? { retry_after: error.retryAfter } : {}) });
      else res.end();
    }
  });
  server.requestTimeout = 60000;
  server.on('listening',()=>{integration.start();if(options.scheduleSubscriptionRefresh!==false)subscriptionCache.start();});
  server.on('close', () => {metron.close?.();void Promise.all([integration.close(),subscriptionCache.close()]).then(()=>db.close());});
  return { server, repo, metron, covers, devices, integration, subscriptionCache };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server, integration } = createApp();
  const port = Number(process.env.PORT || 4340), host = process.env.HOST || '127.0.0.1';
  server.listen(port, host, () => console.log(`DangerRoom ${releases[0].version} · http://${host}:${port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {void integration.close();server.close();});
}
