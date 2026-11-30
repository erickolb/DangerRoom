import {comicTitleText} from './comic-title.js';
import {localToday} from './reading-log.js';

export const shareIcon='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-4M9 14l6 4"/></svg>';
export const monthLabel=month=>new Date(`${month}-15T12:00:00`).toLocaleDateString('en-US',{month:'long',year:'numeric'});
export function journalPages(items,style){
  if(style!=='paginated')return [items];
  return Array.from({length:Math.ceil(items.length/8)},(_,i)=>items.slice(i*8,i*8+8));
}
export function journalAlt(month,items,page=null,total=null){
  return `Comics Reading Journal — ${monthLabel(month)}${page===null?'':`\nImage ${page+1} of ${total}.`}\n\n`+items.map(entry=>`${new Date(entry.read_date+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}: ${comicTitleText(entry.issue,{year:true})}.`).join('\n');
}
function loadImage(src){
  return new Promise((resolve,reject)=>{
    const image=new Image();const timer=setTimeout(()=>{image.src='';reject(Error('Cover loading timed out. Please try again.'));},20000);
    image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);reject(Error('Could not load artwork. Please try again.'));};image.src=src;
  });
}
function fit(ctx,image,x,y,width,height){
  if(!image){ctx.fillStyle='#61303e';ctx.fillRect(x,y,width,height);return;}
  const scale=Math.min(width/image.naturalWidth,height/image.naturalHeight),w=image.naturalWidth*scale,h=image.naturalHeight*scale;
  ctx.drawImage(image,x+(width-w)/2,y+(height-h)/2,w,h);
}
function lines(ctx,text,width){
  const result=[];let line='';
  for(const word of text.split(/\s+/)){
    if(ctx.measureText(line+(line?' ':'')+word).width>width && line){result.push(line);line='';}
    // Split unusually long series identifiers rather than clipping the image.
    for(const char of (line?' ':'')+word){if(ctx.measureText(line+char).width>width){result.push(line);line='';}line+=char;}
  }
  if(line)result.push(line);return result;
}
export async function renderJournal(month,items,style,art){
  const canvas=document.createElement('canvas');canvas.width=1200;
  // Export is a one-shot raster operation. Prefer a CPU-backed surface so PNG
  // encoding does not depend on a busy WebKit/Metal GPU process.
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.font='28px system-ui';
  const titles=items.map(entry=>lines(ctx,comicTitleText(entry.issue,{year:true}),850));
  const heights=titles.map(title=>Math.max(128,title.length*36+32));
  canvas.height=style==='journal'?180+heights.reduce((a,b)=>a+b,0):style==='paginated'?1200:180+Math.ceil(items.length/4)*420;
  if(canvas.height>16000)throw Error('This month is too tall for a single image. Choose Mosaic (Paginated).');
  ctx.fillStyle='#261119';ctx.fillRect(0,0,canvas.width,canvas.height);
  fit(ctx,art.get('/mask.png'),32,36,80,80);
  ctx.fillStyle='#fff2f5';ctx.font='42px Georgia';ctx.fillText('Comics Reading Journal',136,74);
  ctx.fillStyle='#eea1af';ctx.font='30px system-ui';ctx.fillText(monthLabel(month),136,118);
  ctx.strokeStyle='#61303e';ctx.beginPath();ctx.moveTo(32,150);ctx.lineTo(1168,150);ctx.stroke();
  let y=170;
  items.forEach((entry,i)=>{
    const image=art.get(entry.edition?.cover_file);
    if(style==='journal'){
      const h=heights[i];ctx.fillStyle='#e45770';ctx.fillRect(32,y+12,80,28);
      ctx.fillStyle='#190c12';ctx.font='20px system-ui';ctx.textAlign='center';ctx.fillText(new Date(entry.read_date+'T12:00:00').toLocaleDateString('en-US',{month:'short'}).toUpperCase(),72,y+34);
      ctx.fillStyle='#fff2f5';ctx.font='38px system-ui';ctx.fillText(String(Number(entry.read_date.slice(8))),72,y+88);ctx.textAlign='left';
      fit(ctx,image,140,y+10,64,100);ctx.fillStyle='#fff2f5';ctx.font='28px system-ui';
      titles[i].forEach((line,index)=>ctx.fillText(line,232,y+44+index*36));y+=h;
    }else fit(ctx,image,32+(i%4)*288,170+Math.floor(i/4)*420,272,408);
  });
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw Error('Could not create this image. Choose Mosaic (Paginated).');
  return {blob,width:canvas.width,height:canvas.height};
}
const saveBlob=(blob,name)=>{const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);};
function base64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);});}
export async function mountJournalShare(app,month,items,current){
  if(!/^\d{4}-\d{2}$/.test(month)||month>=localToday().slice(0,7)||!items.length)throw Error('Choose a past month with reading journal entries.');
  const native=window.DangerRoomAndroid,hasNative=typeof native?.exportJournal==='function';
  app.innerHTML=`<a class="back-link" href="#/reading-log?month=${month}">← Reading Log</a><h2>Reading Journal - Social Media Post</h2><div class="journal-style" role="group" aria-label="Image style">${[['journal','Journal'],['single','Mosaic (Single)'],['paginated','Mosaic (Paginated)']].map(([value,title])=>`<button type="button" class="quiet" data-journal-style="${value}" aria-pressed="${value==='single'}">${title}</button>`).join('')}</div><div class="journal-export"><section><div id="journal-preview" aria-busy="true"></div><nav class="journal-pagination" aria-label="Journal images" hidden><button type="button" class="quiet" id="journal-prev" aria-label="Previous image">←</button><span id="journal-page-count" aria-live="polite"></span><button type="button" class="quiet" id="journal-next" aria-label="Next image">→</button></nav><div class="actions"><button type="button" id="journal-save" disabled>Save image</button>${hasNative?`<button type="button" class="quiet" id="journal-share" disabled>${shareIcon} Share</button>`:''}</div></section><aside class="journal-alt-panel"><div class="section-heading"><h3>Suggested Alt Text</h3><button type="button" class="quiet" id="journal-copy">Copy</button></div><p id="journal-alt" class="journal-alt" aria-live="polite"></p></aside></div><p id="journal-export-status" role="status"></p>`;
  const $=s=>app.querySelector(s),art=new Map(),outputs=new Map();let style='single',page=0,epoch=0,busy=false,loading=true;
  const status=text=>{if(current())$('#journal-export-status').textContent=text;};
  const activePages=()=>journalPages(items,style);
  const activeAlt=()=>journalAlt(month,activePages()[page],style==='paginated'?page:null,activePages().length);
  function buttons(){const ready=outputs.has(style)&&!busy;$('#journal-save').disabled=!ready;if(hasNative)$('#journal-share').disabled=!ready;}
  async function render(){
    const ticket=++epoch,pages=activePages();page=Math.min(page,pages.length-1);
    app.querySelectorAll('[data-journal-style]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.journalStyle===style)));
    $('.journal-pagination').hidden=style!=='paginated';$('#journal-prev').disabled=page===0;$('#journal-next').disabled=page===pages.length-1;
    $('#journal-page-count').textContent=`Image ${page+1} of ${pages.length}`;$('#journal-alt').textContent=activeAlt();
    $('#journal-save').textContent=pages.length>1?'Save all images':'Save image';$('#journal-preview').setAttribute('aria-busy','true');$('#journal-preview').textContent='Creating image…';buttons();
    try{
      if(!outputs.has(style)){
        const requested=style,generated=[];
        for(let i=0;i<pages.length;i++){if(!current()||ticket!==epoch)return;generated.push(await renderJournal(month,pages[i],requested,art));}
        if(!current()||ticket!==epoch)return;outputs.set(requested,generated);
      }
      if(!current()||ticket!==epoch)return;
      const result=outputs.get(style)[page],url=URL.createObjectURL(result.blob),image=new Image();image.alt=activeAlt();image.onload=image.onerror=()=>URL.revokeObjectURL(url);image.src=url;$('#journal-preview').replaceChildren(image);status('');
    }catch(error){if(current()&&ticket===epoch){$('#journal-preview').textContent='Image unavailable.';status(error.message);}}
    finally{if(current()&&ticket===epoch){$('#journal-preview').setAttribute('aria-busy','false');buttons();}}
  }
  async function nativeExport(save){
    const pages=activePages(),files=await Promise.all(outputs.get(style).map(async(result,i)=>({name:`comics-reading-journal-${month}${style==='paginated'?`-${i+1}`:''}.png`,data:await base64(result.blob),alt:journalAlt(month,pages[i],style==='paginated'?i:null,pages.length)})));
    if(!current())return;
    return await new Promise((resolve,reject)=>{
      const id=crypto.randomUUID();window.dangerroomResponses??={};const timer=setTimeout(()=>{delete window.dangerroomResponses[id];reject(Error('Export did not finish. Please try again.'));},300000);
      window.dangerroomResponses[id]=result=>{clearTimeout(timer);delete window.dangerroomResponses[id];result.error?reject(Error(result.error)):resolve(result);};
      try{native.exportJournal(JSON.stringify({files,save,message:`My Comics Reading Journal from Danger Room for ${monthLabel(month)}`}),id);}catch(error){clearTimeout(timer);delete window.dangerroomResponses[id];reject(error);}
    });
  }
  async function download(){
    if(busy)return;busy=true;buttons();
    try{
      if(hasNative){const result=await nativeExport(true);if(result.saved)status('Saved to Downloads/DangerRoom.');}
      else{const results=outputs.get(style);for(let i=0;i<results.length;i++)saveBlob(results[i].blob,`comics-reading-journal-${month}${style==='paginated'?`-${i+1}`:''}.png`);if(results.length>1)status('Allow multiple downloads in your browser to save every image.');}
    }catch(error){status(error.message);}finally{busy=false;if(current())buttons();}
  }
  $('#journal-save').onclick=download;
  if(hasNative)$('#journal-share').onclick=async()=>{if(busy)return;busy=true;buttons();try{await nativeExport(false);}catch(error){status(error.message);}finally{busy=false;if(current())buttons();}};
  $('#journal-copy').onclick=async()=>{try{await navigator.clipboard.writeText(activeAlt());status('Alt text copied.');}catch{const range=document.createRange();range.selectNodeContents($('#journal-alt'));window.getSelection().removeAllRanges();window.getSelection().addRange(range);status('Alt text selected. Copy the selected text.');}};
  $('#journal-prev').onclick=()=>{page--;void render();};$('#journal-next').onclick=()=>{page++;void render();};
  app.querySelectorAll('[data-journal-style]').forEach(button=>button.onclick=()=>{if(busy||loading)return;style=button.dataset.journalStyle;page=0;void render();});
  $('#journal-alt').textContent=activeAlt();$('#journal-preview').textContent='Loading artwork…';
  try{
    const sources=[['/mask.png','/mask.png'],...new Set(items.map(item=>item.edition?.cover_file).filter(Boolean))].map(value=>Array.isArray(value)?value:[value,`/covers/${value}`]);
    // Sequential loads avoid a burst of authenticated cover requests on mobile.
    for(const [key,src] of sources){if(!current())return;art.set(key,await loadImage(src));}
    loading=false;if(current())await render();
  }catch(error){if(current()){$('#journal-preview').setAttribute('aria-busy','false');$('#journal-preview').textContent='Image unavailable.';status(error.message);}}
}
