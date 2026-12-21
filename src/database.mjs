import { validateLogDate, validateMonth } from './reading-log.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { AppError } from './errors.mjs';
import { validateRating } from './ratings.mjs';

const naturalOrder = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
function compareIssueNumber(a, b) {
  const fraction = { '½': 0.5, '¼': 0.25, '¾': 0.75 };
  const numeric = value => Object.hasOwn(fraction, value) ? fraction[value] : /^[-+]?\d+(?:\.\d+)?$/.test(value) ? Number(value) : null;
  const x = numeric(String(a)), y = numeric(String(b));
  return x !== null && y !== null ? x - y : naturalOrder.compare(String(a), String(b));
}
function collectionOrder(a, b) {
  return naturalOrder.compare(a.issue.series.name, b.issue.series.name)
    || (Number(a.issue.series.year_began) || 0) - (Number(b.issue.series.year_began) || 0)
    || naturalOrder.compare(String(a.issue.series.volume ?? ''), String(b.issue.series.volume ?? ''))
    || a.issue.series.id - b.issue.series.id
    || compareIssueNumber(a.issue.number, b.issue.number)
    || a.issue.id - b.issue.id
    || naturalOrder.compare(a.edition.name, b.edition.name)
    || naturalOrder.compare(a.edition.key, b.edition.key)
    || a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
}

export function openDatabase(directory) {
  mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(join(directory, 'dangerroom.sqlite'));
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS issues (id INTEGER PRIMARY KEY, metadata TEXT NOT NULL, saved_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS editions (issue_id INTEGER NOT NULL REFERENCES issues(id), key TEXT NOT NULL,
      metadata TEXT NOT NULL, cover_file TEXT, PRIMARY KEY(issue_id,key));
    CREATE TABLE IF NOT EXISTS copies (id TEXT PRIMARY KEY, issue_id INTEGER NOT NULL, edition_key TEXT NOT NULL,
      added_at TEXT NOT NULL, FOREIGN KEY(issue_id,edition_key) REFERENCES editions(issue_id,key));
    CREATE TABLE IF NOT EXISTS reads (issue_id INTEGER PRIMARY KEY, edition_key TEXT NOT NULL, read_at TEXT NOT NULL,
      FOREIGN KEY(issue_id,edition_key) REFERENCES editions(issue_id,key));
    CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, payload TEXT NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS provider_state (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS issue_ratings (issue_id INTEGER PRIMARY KEY REFERENCES issues(id),
      half_stars INTEGER NOT NULL CHECK(typeof(half_stars)='integer' AND half_stars BETWEEN 1 AND 10), rated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS wants (issue_id INTEGER NOT NULL, edition_key TEXT NOT NULL,
      metadata TEXT NOT NULL, cover_file TEXT, added_at TEXT NOT NULL, PRIMARY KEY(issue_id,edition_key));
    CREATE TABLE IF NOT EXISTS cover_objects (filename TEXT PRIMARY KEY, bucket TEXT NOT NULL, object_key TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS reading_log (id TEXT PRIMARY KEY, issue_id INTEGER NOT NULL, edition_key TEXT NOT NULL,
      read_date TEXT NOT NULL, created_at TEXT NOT NULL, FOREIGN KEY(issue_id,edition_key) REFERENCES editions(issue_id,key));
    CREATE INDEX IF NOT EXISTS reading_log_date ON reading_log(read_date DESC,created_at DESC);
    CREATE INDEX IF NOT EXISTS reading_log_issue ON reading_log(issue_id);
    CREATE TABLE IF NOT EXISTS black_bags (issue_id INTEGER NOT NULL, edition_key TEXT NOT NULL,
      PRIMARY KEY(issue_id,edition_key), FOREIGN KEY(issue_id,edition_key) REFERENCES editions(issue_id,key));
    CREATE TABLE IF NOT EXISTS subscriptions (series_id INTEGER PRIMARY KEY, metadata TEXT NOT NULL, subscribed_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS subscription_snapshot (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL);
    DROP TABLE IF EXISTS scan_captures;
    DELETE FROM cache WHERE key LIKE 'issue/?cover_hash=%';
    CREATE TABLE IF NOT EXISTS metron_integration_settings (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS metron_events (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, issue_id INTEGER NOT NULL,
      payload TEXT NOT NULL, account TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', error TEXT,
      created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS metron_events_status ON metron_events(status,id);
    PRAGMA user_version=9;`);
  return db;
}
export class Repository {
  constructor(db) { this.db = db; }
  isSubscribed(id) { return Boolean(this.db.prepare('SELECT 1 FROM subscriptions WHERE series_id=?').get(id)); }
  subscriptions() {
    return this.db.prepare('SELECT * FROM subscriptions').all().map(row=>({...JSON.parse(row.metadata),subscribed_at:row.subscribed_at}))
      .sort((a,b)=>naturalOrder.compare(a.name,b.name)||(a.year_began||0)-(b.year_began||0)||a.id-b.id);
  }
  subscribe(series) {
    const metadata={id:series.id,name:series.name,volume:series.volume??null,year_began:series.year_began??null};
    this.db.prepare('INSERT OR IGNORE INTO subscriptions VALUES (?,?,?)').run(series.id,JSON.stringify(metadata),new Date().toISOString());
  }
  unsubscribe(id) { this.db.prepare('DELETE FROM subscriptions WHERE series_id=?').run(id); }
  subscriptionSnapshot() {
    const row=this.db.prepare('SELECT payload FROM subscription_snapshot WHERE id=1').get();
    return row?JSON.parse(row.payload):null;
  }
  saveSubscriptionSnapshot(snapshot) {
    this.db.prepare('INSERT OR REPLACE INTO subscription_snapshot VALUES (1,?)').run(JSON.stringify(snapshot));
  }
  subscriptionCover(id, { collected=false }={}) {
    const wanted=this.db.prepare("SELECT * FROM wants WHERE issue_id=? AND edition_key!='standard' ORDER BY added_at, rowid LIMIT 1").get(id);
    if(wanted){const value=JSON.parse(wanted.metadata);return {...value.edition,cover_file:wanted.cover_file};}
    if(collected){
      const owned=this.ownedCover(id),issue=this.issue(id);
      if(owned)return issue.editions.find(e=>e.key===owned.edition_key);
    }
    return null;
  }
  cacheGet(key) {
    const row = this.db.prepare('SELECT payload FROM cache WHERE key=? AND expires_at>?').get(key, Date.now());
    return row ? JSON.parse(row.payload) : null;
  }
  cachePut(key, value, ttl) {
    this.db.prepare('DELETE FROM cache WHERE expires_at<?').run(Date.now());
    this.db.prepare('INSERT OR REPLACE INTO cache VALUES (?,?,?)').run(key, JSON.stringify(value), Date.now() + ttl);
  }
  stateGet(key) { return this.db.prepare('SELECT value FROM provider_state WHERE key=?').get(key)?.value || 0; }
  statePut(key, value) { this.db.prepare('INSERT OR REPLACE INTO provider_state VALUES (?,?)').run(key, value); }
  issue(id) {
    const row = this.db.prepare('SELECT * FROM issues WHERE id=?').get(id);
    if (!row) return null;
    const metadata=JSON.parse(row.metadata);
    return { ...metadata, subscribed:this.isSubscribed(metadata.series.id), saved_at: row.saved_at,
      reading_log_count: this.db.prepare('SELECT COUNT(*) AS count FROM reading_log WHERE issue_id=?').get(id).count,
      user_rating: (this.db.prepare('SELECT half_stars FROM issue_ratings WHERE issue_id=?').get(id)?.half_stars ?? 0) / 2 || null,
      editions: this.db.prepare('SELECT * FROM editions WHERE issue_id=?').all(id).map(e => ({ ...JSON.parse(e.metadata), cover_file: e.cover_file, ...this.coverStatus(id, e.key), black_bagged: this.blackBagged(id, e.key) })),
      copies: this.db.prepare('SELECT * FROM copies WHERE issue_id=? ORDER BY added_at DESC,id').all(id),
      read: this.db.prepare('SELECT * FROM reads WHERE issue_id=?').get(id) || null };
  }
  save(issue, edition, coverFile, { owned, read, rating, log_date }, {integrate=true}={}) {
    if(log_date!==undefined)validateLogDate(log_date);
    if (rating !== undefined) validateRating(rating);
    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('INSERT OR IGNORE INTO issues VALUES (?,?,?)').run(issue.id, JSON.stringify(issue), now);
      this.db.prepare(`INSERT INTO editions VALUES (?,?,?,?) ON CONFLICT(issue_id,key) DO UPDATE SET
        cover_file=COALESCE(editions.cover_file,excluded.cover_file)`).run(issue.id, edition.key, JSON.stringify(edition), coverFile);
      let copyId = null;
      if (owned) {
        copyId = randomUUID();
        this.db.prepare('INSERT INTO copies VALUES (?,?,?,?)').run(copyId, issue.id, edition.key, now);
        this.db.prepare('DELETE FROM wants WHERE issue_id=? AND edition_key=?').run(issue.id, edition.key);
        if(integrate)this.integrationEvent('inventory',issue.id,{});
      }
      if (rating !== undefined) this.writeRating(issue.id, rating, now);
      if (read || rating != null || log_date!==undefined) this.db.prepare('INSERT OR IGNORE INTO reads VALUES (?,?,?)').run(issue.id, edition.key, now);
      if(log_date!==undefined)this.writeLog(issue.id,edition.key,log_date,now);
      this.db.exec('COMMIT');
      return { issue: this.issue(issue.id), copy_id: copyId };
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  refreshIssue(issue, editions) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('UPDATE issues SET metadata=?,saved_at=? WHERE id=?').run(JSON.stringify(issue),new Date().toISOString(),issue.id);
      for(const edition of editions){
        const {cover_file,...metadata}=edition;
        this.db.prepare('UPDATE editions SET metadata=?,cover_file=? WHERE issue_id=? AND key=?').run(JSON.stringify(metadata),cover_file,issue.id,edition.key);
      }
      this.db.exec('COMMIT');
      return this.issue(issue.id);
    } catch(error){this.db.exec('ROLLBACK');throw error;}
  }
  ownedCover(id) {
    return this.db.prepare(`SELECT e.cover_file, e.key AS edition_key FROM copies c
      JOIN editions e ON e.issue_id=c.issue_id AND e.key=c.edition_key
      WHERE c.issue_id=? AND e.cover_file IS NOT NULL
      ORDER BY (e.key!='standard') DESC, c.added_at DESC, c.id DESC LIMIT 1`).get(id) || null;
  }
  knownSeriesType(id) {
    const row=this.db.prepare(`SELECT json_extract(metadata,'$.series.series_type') AS type FROM issues
      WHERE json_extract(metadata,'$.series.id')=? AND json_type(metadata,'$.series.series_type')='object'
      UNION ALL SELECT json_extract(metadata,'$.series.series_type') AS type FROM wants
      WHERE json_extract(metadata,'$.series.id')=? AND json_type(metadata,'$.series.series_type')='object'
      UNION ALL SELECT json_extract(payload,'$.series.series_type') AS type FROM cache
      WHERE key GLOB 'issue/[0-9]*' AND json_valid(payload) AND json_extract(payload,'$.series.id')=?
        AND json_type(payload,'$.series.series_type')='object' LIMIT 1`).get(id,id,id);
    return row ? JSON.parse(row.type) : null;
  }
  issueStatus(id) {
    return { owned: Boolean(this.db.prepare('SELECT 1 FROM copies WHERE issue_id=? LIMIT 1').get(id)),
      wanted: Boolean(this.db.prepare('SELECT 1 FROM wants WHERE issue_id=? LIMIT 1').get(id)),
      read: Boolean(this.db.prepare('SELECT 1 FROM reads WHERE issue_id=?').get(id)) };
  }
  coverStatus(id, key) {
    return { owned: Boolean(this.db.prepare('SELECT 1 FROM copies WHERE issue_id=? AND edition_key=? LIMIT 1').get(id,key)),
      wanted: Boolean(this.db.prepare('SELECT 1 FROM wants WHERE issue_id=? AND edition_key=?').get(id,key)) };
  }
  blackBagged(id, key) { return Boolean(this.db.prepare('SELECT 1 FROM black_bags WHERE issue_id=? AND edition_key=?').get(id,key)); }
  setBlackBag(id, key, enabled) {
    if (typeof enabled !== 'boolean' || typeof key !== 'string') throw new AppError(400, 'Choose a cover and a true or false black-bag status.');
    if (!this.db.prepare('SELECT 1 FROM editions WHERE issue_id=? AND key=?').get(id,key)) throw new AppError(404, 'Saved cover not found.');
    if (enabled) this.db.prepare('INSERT OR IGNORE INTO black_bags VALUES (?,?)').run(id,key);
    else this.db.prepare('DELETE FROM black_bags WHERE issue_id=? AND edition_key=?').run(id,key);
    return this.issue(id);
  }
  want(id, key) {
    const row = this.db.prepare('SELECT * FROM wants WHERE issue_id=? AND edition_key=?').get(id,key);
    return row ? { ...JSON.parse(row.metadata), cover_file: row.cover_file, added_at: row.added_at } : null;
  }
  addWant(issue, edition, coverFile) {
    // Deliberate allowlist: wants never create full inventory issues or editions.
    const metadata = { issue_id: issue.id, display_name: issue.display_name,
      series: { id: issue.series.id, name: issue.series.name, year_began: issue.series.year_began, volume: issue.series.volume, series_type: issue.series.series_type || null },
      number: issue.number, cover_date: issue.cover_date, resource_url: issue.resource_url,
      edition: { key: edition.key, name: edition.name, source_image: edition.source_image } };
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const status = this.coverStatus(issue.id, edition.key);
      let added = false;
      if (!status.owned) added = Boolean(this.db.prepare('INSERT OR IGNORE INTO wants VALUES (?,?,?,?,?)').run(issue.id, edition.key, JSON.stringify(metadata), coverFile, new Date().toISOString()).changes);
      this.db.exec('COMMIT');
      return { added, ...this.coverStatus(issue.id,edition.key) };
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  wantList(query = '') {
    const needle = query.toLocaleLowerCase();
    return this.db.prepare('SELECT * FROM wants ORDER BY added_at DESC,issue_id DESC,edition_key').all()
      .map(row => {const metadata=JSON.parse(row.metadata);return { ...metadata, subscribed:this.isSubscribed(metadata.series.id), cover_file: row.cover_file, added_at: row.added_at };})
      .filter(row => !needle || [row.display_name,row.series.name,row.edition.name].join(' ').toLocaleLowerCase().includes(needle));
  }
  removeWant(id, key) {
    this.db.prepare('DELETE FROM wants WHERE issue_id=? AND edition_key=?').run(id,key);
  }
  reconcileReview(issue,edition,coverFile,{read,rating}) {
    validateRating(rating);
    if(typeof read!=='boolean')throw new AppError(400,'Read status must be true or false.');
    const now=new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try{
      this.db.prepare('INSERT OR IGNORE INTO issues VALUES (?,?,?)').run(issue.id,JSON.stringify(issue),now);
      this.db.prepare(`INSERT INTO editions VALUES (?,?,?,?) ON CONFLICT(issue_id,key) DO UPDATE SET cover_file=COALESCE(editions.cover_file,excluded.cover_file)`).run(issue.id,edition.key,JSON.stringify(edition),coverFile);
      if(rating===null)this.db.prepare('DELETE FROM issue_ratings WHERE issue_id=?').run(issue.id);
      else this.db.prepare('INSERT INTO issue_ratings VALUES (?,?,?) ON CONFLICT(issue_id) DO UPDATE SET half_stars=excluded.half_stars,rated_at=excluded.rated_at').run(issue.id,rating*2,now);
      if(read)this.db.prepare('INSERT OR IGNORE INTO reads VALUES (?,?,?)').run(issue.id,edition.key,now);
      else this.db.prepare('DELETE FROM reads WHERE issue_id=?').run(issue.id);
      this.db.exec('COMMIT');
    }catch(error){this.db.exec('ROLLBACK');throw error;}
    return this.issue(issue.id);
  }
  integrationEvent(kind,id,payload) {
    if((kind==='reviews'||kind==='journal')&&!this.issueStatus(id).owned)return;
    const row=this.db.prepare('SELECT payload FROM metron_integration_settings WHERE id=1').get();
    const settings=row ? JSON.parse(row.payload) : {};
    if(!settings[kind] || !settings.account)return;
    this.db.prepare('INSERT INTO metron_events(kind,issue_id,payload,account,created_at) VALUES (?,?,?,?,?)')
      .run(kind,id,JSON.stringify(payload),settings.account,new Date().toISOString());
  }
  writeRating(id, rating, now) {
    if (rating === null) this.db.prepare('DELETE FROM issue_ratings WHERE issue_id=?').run(id);
    else this.db.prepare('INSERT INTO issue_ratings VALUES (?,?,?) ON CONFLICT(issue_id) DO UPDATE SET half_stars=excluded.half_stars,rated_at=excluded.rated_at').run(id, rating * 2, now);
    if(rating!==null)this.integrationEvent('reviews',id,{rating});
  }
  setRating(id, rating, editionKey) {
    validateRating(rating);
    const issue = this.issue(id);
    if (!issue) throw new AppError(404, 'Comic not found in your collection.');
    if (rating !== null && !issue.editions.some(e => e.key === editionKey)) throw new AppError(400, 'Choose a saved cover.');
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const now = new Date().toISOString();
      this.writeRating(id, rating, now);
      if (rating !== null) this.db.prepare('INSERT OR IGNORE INTO reads VALUES (?,?,?)').run(id, editionKey, now);
      this.db.exec('COMMIT');
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    return this.issue(id);
  }
  writeLog(id,editionKey,readDate,now) {
    const entryId=randomUUID();
    this.db.prepare('INSERT INTO reading_log VALUES (?,?,?,?,?)').run(entryId,id,editionKey,readDate,now);
    this.integrationEvent('journal',id,{date:readDate,entry_id:entryId});
    return entryId;
  }
  readingLog(month) {
    validateMonth(month);
    return this.db.prepare('SELECT * FROM reading_log WHERE read_date>=? AND read_date<=? ORDER BY read_date DESC,created_at DESC,id DESC').all(month+'-01',month+'-31').map(row=>{
      const issue=this.issue(row.issue_id);
      return {...row,issue,edition:issue.editions.find(edition=>edition.key===row.edition_key)};
    });
  }
  issueLog(id) {
    if(!this.issue(id))throw new AppError(404,'Comic not found in your collection.');
    return this.db.prepare('SELECT * FROM reading_log WHERE issue_id=? ORDER BY read_date DESC,created_at DESC,id DESC').all(id);
  }
  removeLog(id) {
    if(!this.db.prepare('DELETE FROM reading_log WHERE id=?').run(id).changes)throw new AppError(404,'Reading log entry not found.');
  }
  setRead(id, read, editionKey, {log_date,remove_log_entries=false,rating}={}) {
    if(rating!==undefined)validateRating(rating);
    if(!read&&rating!==undefined)throw new AppError(400,'A rating can only be submitted while marking read.');
    if(log_date!==undefined)validateLogDate(log_date);
    if(typeof remove_log_entries!=='boolean'||(!read&&log_date!==undefined)||(read&&remove_log_entries))throw new AppError(400,'Invalid reading-log options.');
    const issue=this.issue(id);
    if(!issue)throw new AppError(404,'Comic not found in your collection.');
    if(read&&!issue.editions.some(e=>e.key===editionKey))throw new AppError(400,'Choose a saved cover.');
    this.db.exec('BEGIN IMMEDIATE');
    try{
      if(read){
        const now=new Date().toISOString();
        this.db.prepare('INSERT OR IGNORE INTO reads VALUES (?,?,?)').run(id,editionKey,now);
        if(rating!==undefined)this.writeRating(id,rating,now);
        if(log_date!==undefined)this.writeLog(id,editionKey,log_date,now);
      }else{
        this.db.prepare('DELETE FROM reads WHERE issue_id=?').run(id);
        if(remove_log_entries)this.db.prepare('DELETE FROM reading_log WHERE issue_id=?').run(id);
      }
      this.db.exec('COMMIT');
    }catch(error){this.db.exec('ROLLBACK');throw error;}
    return this.issue(id);
  }
  removeCopy(id) {
    if (!this.db.prepare('DELETE FROM copies WHERE id=?').run(id).changes) throw new AppError(404, 'Owned copy not found.');
  }
  seriesRatings(id) {
    const current=this.issue(id);
    if(!current)throw new AppError(404,'Comic not found in your collection.');
    const rows=this.db.prepare('SELECT i.metadata,r.half_stars FROM issues i LEFT JOIN issue_ratings r ON r.issue_id=i.id').all()
      .map(row=>({...JSON.parse(row.metadata),half_stars:row.half_stars}))
      .filter(row=>row.series.id===current.series.id && /^\d+(?:\.\d+)?$/.test(row.number) && Number(row.number)>0);
    return { max_issue:Math.max(1,...rows.map(row=>Math.ceil(Number(row.number)))),
      points:rows.filter(row=>row.half_stars!=null).map(row=>({number:Number(row.number),rating:row.half_stars/2})).sort((a,b)=>a.number-b.number) };
  }
  ownedSeries(id) {
    const current=this.issue(id);
    if(!current)throw new AppError(404,'Comic not found in your collection.');
    const name=current.series.name.trim().normalize('NFKC').toLocaleLowerCase('en');
    const groups=new Map();
    for(const row of this.collection('owned')){
      if(row.issue.series.name.trim().normalize('NFKC').toLocaleLowerCase('en')!==name)continue;
      let entry=groups.get(row.issue.id);
      if(!entry){entry={...row,copy_count:0};groups.set(row.issue.id,entry);}
      entry.copy_count++;
    }
    return [...groups.values()].map(row=>{
      const preferred=this.ownedCover(row.issue.id);
      return {...row,edition:row.issue.editions.find(e=>e.key===preferred?.edition_key)||row.edition};
    });
  }
  collection(view, query = '', sort = 'alphabetical') {
    const rows = view === 'read'
      ? this.db.prepare('SELECT issue_id,edition_key,read_at AS date FROM reads ORDER BY read_at DESC,issue_id DESC').all()
      : this.db.prepare('SELECT id,issue_id,edition_key,added_at AS date FROM copies ORDER BY added_at DESC,id').all();
    const needle = query.toLocaleLowerCase();
    return rows.map(row => {
      const issue = this.issue(row.issue_id);
      return { id: row.id || `read-${row.issue_id}`, date: row.date, issue,
        edition: issue.editions.find(e => e.key === row.edition_key) };
    }).filter(row => !needle || [row.issue.display_name, row.issue.series.name, row.issue.publisher?.name,
      row.issue.number, row.edition.name, row.edition.upc, row.issue.isbn].filter(Boolean).join(' ').toLocaleLowerCase().includes(needle)).sort(sort === 'recent' ? (a,b) => b.date.localeCompare(a.date) || collectionOrder(a,b) : collectionOrder);
  }
}
