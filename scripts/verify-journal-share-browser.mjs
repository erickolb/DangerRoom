import {createApp} from '../src/server.mjs';
import {essentialIssue,editionsFor} from '../src/metron.mjs';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const dir=await mkdtemp(join(tmpdir(),'dangerroom-journal-'));
const fixture=createApp({dataDir:dir});
for(let i=0;i<10;i++){
  const raw={id:800+i,series:{id:88,name:'Journal Heroes',year_began:2026},number:String(i+1),image:'https://static.metron.cloud/cover.png'};
  fixture.repo.save(essentialIssue(raw),editionsFor(raw)[0],null,{owned:true,read:true,log_date:`2026-10-${String(i+1).padStart(2,'0')}`});
}
let browser;
try{
 fixture.server.listen(0,'127.0.0.1');await once(fixture.server,'listening');const origin=`http://127.0.0.1:${fixture.server.address().port}`;
 browser=await chromium.launch({headless:true,...(process.env.BETA_BROWSER_EXECUTABLE?{executablePath:process.env.BETA_BROWSER_EXECUTABLE}:{})});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/#/reading-log?month=2026-10');
 await page.locator('#log-month-picker').waitFor();
 await page.getByRole('link',{name:'Share',exact:true}).click();await page.locator('#journal-save:enabled').waitFor();
 const dims=()=>page.locator('#journal-preview img').evaluate(img=>({width:img.naturalWidth,height:img.naturalHeight}));
 await page.waitForFunction(()=>document.querySelector('#journal-preview img')?.naturalWidth>0);
 assert.deepEqual(await dims(),{width:1200,height:1440});
 await page.getByRole('button',{name:'Journal',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#journal-preview img')?.naturalHeight===1460);
 assert.equal(await page.locator('.journal-pagination').isVisible(),false);
 await page.getByRole('button',{name:'Mosaic (Paginated)',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#journal-preview img')?.naturalHeight===1200);
 assert.equal(await page.locator('#journal-page-count').textContent(),'Image 1 of 2');
 const first=await page.locator('#journal-alt').textContent();assert.match(first,/Image 1 of 2/);assert.equal(first.split('\n').filter(x=>x.startsWith('October ')).length,8);
 await page.getByRole('button',{name:'Next image',exact:true}).click();
 const last=await page.locator('#journal-alt').textContent();assert.match(last,/Image 2 of 2/);assert.equal(last.split('\n').filter(x=>x.startsWith('October ')).length,2);
 assert.match(last,/#1\./);assert.match(last,/#2\./);assert.doesNotMatch(last,/#3\./);
 assert.equal(await page.locator('#journal-next').isDisabled(),true);
 await page.evaluate(()=>{window.journalClipboard='';navigator.clipboard.writeText=async text=>{window.journalClipboard=text;};});
 await page.getByRole('button',{name:'Copy',exact:true}).click();assert.equal(await page.evaluate(()=>window.journalClipboard),last);
 const download=page.waitForEvent('download');await page.locator('#journal-save').click();assert.match((await download).suggestedFilename(),/comics-reading-journal-2026-10-1.png/);
 // Mock the native boundary to inspect the actual image/text payload on both viewport sizes.
 for(const width of [1280,390,320]){
  await page.setViewportSize({width,height:900});
  await page.evaluate(()=>{window.DangerRoomAndroid={exportJournal:(payload,id)=>{window.journalPayload=JSON.parse(payload);window.dangerroomResponses[id]({shared:true});}};});
  await page.getByRole('link',{name:'Reading Log',exact:false}).filter({hasText:'← Reading Log'}).click();await page.getByRole('link',{name:'Share',exact:true}).click();await page.locator('#journal-share:enabled').waitFor();
  await page.getByRole('button',{name:'Mosaic (Paginated)',exact:true}).click();await page.locator('#journal-share:enabled').waitFor();await page.evaluate(()=>{delete window.journalPayload;});await page.locator('#journal-share').click();await page.waitForFunction(()=>window.journalPayload?.files?.length===2);
  const payload=await page.evaluate(()=>window.journalPayload);assert.equal(payload.files.length,2);assert.match(payload.files[1].alt,/Image 2 of 2/);assert.equal(payload.message,'My Comics Reading Journal from Danger Room for October 2026');assert.equal(payload.save,false);
  for(const f of payload.files)assert.equal(Buffer.from(f.data,'base64').subarray(1,4).toString(),'PNG');
  assert.equal(await page.locator('.journal-export').evaluate(el=>el.scrollWidth<=el.clientWidth),true,`export fits at ${width}px`);
 }
 await mkdir('test-results/journal',{recursive:true});await page.screenshot({path:'test-results/journal/mobile.png',fullPage:true});
 // Rendering uses contained cover proportions and preserves their colors in reading order.
 const pixels=await page.evaluate(async()=>{
  const {renderJournal}=await import('/journal-share.js');const art=new Map();
  for(const [key,color] of [['first','#ff0000'],['second','#00ff00'],['third','#0000ff']]){
   const c=document.createElement('canvas');c.width=100;c.height=200;c.getContext('2d').fillStyle=color;c.getContext('2d').fillRect(0,0,100,200);
   const blob=await new Promise(r=>c.toBlob(r)),url=URL.createObjectURL(blob),img=new Image();img.src=url;await img.decode();URL.revokeObjectURL(url);art.set(key,img);
  }
  const items=['first','second','third'].map(cover_file=>({edition:{cover_file},read_date:'2026-10-01',issue:{series:{name:'Test'},number:'1'}}));
  const output=await renderJournal('2026-10',items,'single',art),img=new Image(),url=URL.createObjectURL(output.blob);img.src=url;await img.decode();
  const c=document.createElement('canvas');c.width=output.width;c.height=output.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);URL.revokeObjectURL(url);
  return [ctx.getImageData(168,300,1,1).data,ctx.getImageData(456,300,1,1).data,ctx.getImageData(744,300,1,1).data,ctx.getImageData(33,300,1,1).data].map(x=>Array.from(x));
 });
 assert.deepEqual(pixels,[[255,0,0,255],[0,255,0,255],[0,0,255,255],[38,17,25,255]]);
 const today=new Date(),currentMonth=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`;
 for(const month of [currentMonth,'2026-09']){await page.goto(origin+`/#/reading-log?month=${month}`);await page.locator('#log-month-picker').waitFor();assert.equal(await page.getByRole('link',{name:'Share',exact:true}).count(),0);}
 assert.deepEqual(errors,[]);console.log('Journal browser checks passed: all layouts, pagination/alt/copy, download, native payload, image geometry, and 320–1280px layouts.');
}finally{await browser?.close();await new Promise(r=>fixture.server.close(r));await rm(dir,{recursive:true,force:true});}
