export function createReviewControls(esc){
  const selected=new Set(),directions=new Map();let reportId=null;
  const describe=value=>`${value.read?'Read':'Unread'} · ${value.rating===null?'Not rated':`${value.rating} / 5 stars`}`;
  const controls=()=>'<div class="sync-selection"><button type="button" class="quiet" data-review-select="all">Check all</button><button type="button" class="quiet" data-review-select="none">Check none</button><span data-review-selection-count></span></div>';
  function render(state,{busy,pendingAction}){
    if(!state.settings.reviews)return '';
    const job=state.job?.scope==='reviews'?state.job:null,report=state.review_report,running=state.job?.status==='running';
    if(reportId!==report?.id){reportId=report?.id;selected.clear();directions.clear();}
    const syncing=pendingAction==='review-synchronize'||job?.type==='synchronize'&&job.status==='running';
    const status=pendingAction==='review-synchronize'?'Starting review synchronization…':job?.error||job?.progress;
    return `<section class="metron-section" id="metron-review-integration"><h3>Metron Review Integration</h3><p>Compare every comic marked read or rated in either system. Half-star ratings already matching their Metron whole-star value count as synchronized. Select differences and choose a direction for conflicting reviews. Export to Metron requires the comic to be in My Collection.</p><p class="hint">This synchronizes read status and ratings, without importing owned copies or reading-journal entries. Marking a Metron issue read requires one scrobble using DangerRoom’s existing marked-read date; already-read issues are not scrobbled again. Metron’s API cannot mark an issue unread.</p><button type="button" id="check-review-sync" ${busy||running?'disabled':''}>Check Synchronization</button>${job?.type==='check'?`<p role="status">${esc(status)}</p>`:''}${report?`<div class="sync-report"><p class="hint">Snapshot: ${esc(new Date(report.checked_at).toLocaleString())}. Empty read/rated sets count as 100% synchronized.</p><div class="sync-percentages"><p><strong>${report.metron_percent.toFixed(1)}%</strong><span>Metron read/rated comics synchronized with DangerRoom<br>${report.shared} of ${report.metron_count} issues</span></p><p><strong>${report.local_percent.toFixed(1)}%</strong><span>DangerRoom read/rated comics synchronized with Metron<br>${report.shared} of ${report.local_count} issues</span></p></div>${report.missing.length?`${controls()}<fieldset class="sync-items" ${busy||running?'disabled':''}><legend>Read status and rating differences</legend><ul>${report.missing.map(row=>`<li class="review-sync-row"><label><input type="checkbox" data-review-item value="${esc(row.key)}" ${selected.has(row.key)?'checked':''} ${!row.directions.length?'disabled':''}><span><strong>${esc(row.label)}</strong><small>DangerRoom: ${esc(describe(row.local))}<br>Metron: ${esc(describe(row.metron))}</small>${row.note?`<small>${esc(row.note)}</small>`:''}</span></label>${!row.directions.length?'<p class="hint review-direction">No synchronization direction is available.</p>':row.directions.length===1?`<p class="hint review-direction">${row.directions[0]==='to-metron'?'DangerRoom → Metron':'Metron → DangerRoom'}</p>`:`<label class="review-direction">Synchronization direction for ${esc(row.label)}<select data-review-direction="${esc(row.key)}"><option value="">Choose a direction…</option>${row.directions.map(direction=>`<option value="${direction}" ${directions.get(row.key)===direction?'selected':''}>${direction==='to-metron'?'DangerRoom → Metron':'Metron → DangerRoom'}</option>`).join('')}</select></label>`}</li>`).join('')}</ul></fieldset>${controls()}`:'<p>All read statuses and ratings are synchronized.</p>'}<div class="sync-submit"><button type="button" id="synchronize-reviews" aria-describedby="review-sync-status" ${busy||running?'disabled':''}>Synchronize</button><div class="sync-submit-status" id="review-sync-status" role="status" aria-live="polite" aria-atomic="true">${syncing||job?.type==='synchronize'?`${syncing?'<span class="sync-working" aria-hidden="true"></span>':''}<span>${esc(status)}</span>`:''}</div></div>${job?.errors?.length?`<div class="sync-errors"><p>Some reviews could not be synchronized:</p><ul>${job.errors.map(row=>`<li>${esc(row.label)} — ${esc(row.error)}</li>`).join('')}</ul></div>`:''}</div>`:''}</section>`;
  }
  function bind(container,state,{api,act,busy}){
    const panel=container.querySelector('#metron-review-integration');if(!panel)return;
    const report=state.review_report,running=state.job?.status==='running';
    const directionFor=row=>directions.get(row.key)|| (row.directions.length===1?row.directions[0]:'');
    function update(){
      const unresolved=report?.missing.filter(row=>selected.has(row.key)&&!directionFor(row)).length||0;
      panel.querySelectorAll('[data-review-selection-count]').forEach(el=>el.textContent=`${selected.size} selected${unresolved?` · choose a direction for ${unresolved}`:''}`);
      const sync=panel.querySelector('#synchronize-reviews');if(sync)sync.disabled=busy||running||!selected.size||Boolean(unresolved);
    }
    panel.querySelector('#check-review-sync').onclick=()=>{
      if(!window.confirm('Check all read/rated comics against Metron now? This reads every page of the Metron collection and may use substantial API quota. No reviews will change until you select entries and synchronize.'))return;
      void act(()=>api('/metron/integration/reviews/check',{method:'POST',body:JSON.stringify({confirmed:true})}),'review-check');
    };
    panel.querySelectorAll('[data-review-item]').forEach(input=>input.onchange=()=>{if(input.checked)selected.add(input.value);else selected.delete(input.value);update();});
    panel.querySelectorAll('[data-review-direction]').forEach(input=>input.onchange=()=>{directions.set(input.dataset.reviewDirection,input.value);update();});
    panel.querySelectorAll('[data-review-select]').forEach(button=>{button.disabled=busy||running;button.onclick=()=>{selected.clear();if(button.dataset.reviewSelect==='all')report.missing.filter(row=>row.directions.length).forEach(row=>selected.add(row.key));panel.querySelectorAll('[data-review-item]').forEach(input=>input.checked=selected.has(input.value));update();};});
    const sync=panel.querySelector('#synchronize-reviews');
    if(sync)sync.onclick=()=>act(()=>api('/metron/integration/reviews/synchronize',{method:'POST',body:JSON.stringify({report_id:report.id,selected:[...selected],directions:Object.fromEntries(report.missing.filter(row=>selected.has(row.key)).map(row=>[row.key,directionFor(row)]))})}),'review-synchronize');
    update();
  }
  return {render,bind};
}
