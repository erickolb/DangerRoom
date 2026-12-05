import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createReviewControls} from '../public/metron-reviews.js';
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const state=(changes={})=>({settings:{reviews:true},job:null,review_report:{id:'snapshot',checked_at:'2026-12-05T12:00:00Z',metron_percent:0,local_percent:0,shared:0,metron_count:1,local_count:1,missing:[{key:'review:42',label:'Test <Heroes> #1',local:{read:true,rating:4.5},metron:{read:true,rating:3},directions:['to-metron','to-dangerroom'],note:''}]},...changes});

test('review controls are hidden when Reviews is off, independently of Inventory',()=>{
  assert.equal(createReviewControls(esc).render(state({settings:{reviews:false,inventory:true}}),{}),'');
  assert.match(createReviewControls(esc).render(state({settings:{reviews:true,inventory:false}}),{}),/Metron Review Integration/);
});

test('review report shows both values, escaped titles, explicit conflict choices and both selection toolbars',()=>{
  const html=createReviewControls(esc).render(state(),{});
  assert.match(html,/4.5 \/ 5 stars/);assert.match(html,/3 \/ 5 stars/);assert.match(html,/Test &lt;Heroes> #1/);
  assert.match(html,/Choose a direction/);assert.match(html,/DangerRoom → Metron/);assert.match(html,/Metron → DangerRoom/);
  assert.equal((html.match(/data-review-select="all"/g)||[]).length,2);assert.equal((html.match(/data-review-select="none"/g)||[]).length,2);
});

test('review progress uses the working indicator only for an active review synchronization',()=>{
  const controls=createReviewControls(esc);
  const running=controls.render(state({job:{scope:'reviews',type:'synchronize',status:'running',progress:'Waiting for Metron',errors:[]}}),{});
  assert.match(running,/sync-working/);assert.match(running,/Waiting for Metron/);assert.match(running,/aria-live="polite"/);
  const other=controls.render(state({job:{scope:'inventory',type:'synchronize',status:'running',progress:'Inventory only',errors:[]}}),{});
  assert.doesNotMatch(other,/sync-working|Inventory only/);
});


test('unowned local-only ratings show the ownership explanation and a disabled selection',()=>{
  const data=state();data.review_report.missing[0].directions=[];data.review_report.missing[0].note='DangerRoom → Metron requires this comic to be in My Collection.';
  const html=createReviewControls(esc).render(data,{});
  assert.match(html,/data-review-item[^>]*disabled/);assert.match(html,/My Collection/);assert.match(html,/No synchronization direction is available/);assert.doesNotMatch(html,/data-review-direction=/);
});
