import test from 'node:test';
import assert from 'node:assert/strict';
import {journalPages,journalAlt} from '../public/journal-share.js';
const items=Array.from({length:19},(_,i)=>({read_date:`2026-10-${String(Math.min(i+1,31)).padStart(2,'0')}`,issue:{series:{name:'Test Heroes',year_began:2024},number:String(i+1)}}));
test('journal and single mosaic remain unpaginated; paginated mosaic retains every reading in order',()=>{
  for(const style of ['journal','single'])assert.deepEqual(journalPages(items,style),[items]);
  const pages=journalPages(items,'paginated');assert.deepEqual(pages.map(p=>p.length),[8,8,3]);assert.deepEqual(pages.flat(),items);
  const repeated=[items[0],items[0],...items.slice(1,8)];assert.deepEqual(journalPages(repeated,'paginated').flat(),repeated);
  assert.equal(journalPages(items.slice(0,8),'paginated').length,1);
});
test('paginated alt text identifies its image and lists only the readings on that image',()=>{
  const pages=journalPages(items,'paginated');
  for(let i=0;i<pages.length;i++){
    const alt=journalAlt('2026-10',pages[i],i,pages.length);
    assert.match(alt,new RegExp(`Image ${i+1} of 3\\.`));
    assert.equal(alt.split('\n').filter(line=>line.startsWith('October ')).length,pages[i].length);
    for(const entry of items)assert.equal(alt.includes(` #${entry.issue.number}.`),pages[i].includes(entry));
  }
  assert.doesNotMatch(journalAlt('2026-10',items),/Image \d+ of/);
  assert.match(journalAlt('2026-10',[items[0],items[0]]),/October 1, 2026: Test Heroes \(2024\) #1\.\nOctober 1, 2026: Test Heroes \(2024\) #1\./);
});
