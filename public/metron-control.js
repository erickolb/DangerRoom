import {createReviewControls} from './metron-reviews.js';
export function mountMetronIntegration(container,{api,esc,current,notify}) {
  let state=null,busy=false,timer=null,reportId=null,requestVersion=0,pendingAction=null,syncError='';
  const selected=new Set(),reviewControls=createReviewControls(esc);
  const alive=()=>current()&&container.isConnected;
  const selectionControls=()=>'<div class="sync-selection"><button type="button" class="quiet" data-select="all">Check all</button><button type="button" class="quiet" data-select="none">Check none</button><span data-selection-count></span></div>';
  function render(){
    if(!alive())return;
    const settings=state.settings,job=state.job?.scope==='reviews'?null:state.job,report=state.report,running=state.job?.status==='running';
    const syncing=pendingAction==='synchronize'||job?.type==='synchronize'&&running;
    const syncStatus=syncing&&pendingAction==='synchronize'?'Starting synchronization…':syncError||job?.error||job?.progress;
    const syncFeedback=syncing||syncError||job?.type==='synchronize';
    if(reportId!==report?.id){selected.clear();reportId=report?.id;}
    const toggles=[['inventory','Inventory','Add future inventory additions to your Metron collection.'],['reviews','Reviews','Send future ratings for comics in My Collection to Metron. Ratings on unowned comics stay local. Half stars round down (4.5 → 4); 0.5 sends 1. Your DangerRoom rating stays unchanged.'],['journal','Reading journal','Send future reading journal entries for comics in My Collection to Metron with their reading dates. Entries for unowned comics stay local.']];
    const expanded=container.querySelector('.integration-delivery')?.open;
    const focus=document.activeElement;
    const focusKey=container.contains(focus) ? focus.dataset.integration : null;
    container.innerHTML=`<section class="metron-section"><h3>Metron Account Integration</h3><p>Optionally connect this instance to the account associated with its configured Metron API token. Each switch applies only to events recorded in DangerRoom going forward, including events submitted through Hardlight. Switching on does not send or import existing inventory, ratings, or readings.</p>${!state.configured?'<p class="notice">Configure a Metron API token on the server and restart DangerRoom to enable account integration.</p>':''}<div class="integration-switches">${toggles.map(([key,label,help])=>`<label class="integration-setting"><span><strong>${label}</strong><small id="metron-${key}-help">${help}</small></span><input type="checkbox" role="switch" aria-label="${label} integration" aria-describedby="metron-${key}-help" data-integration="${key}" ${settings[key]?'checked':''} ${!state.configured||running||busy?'disabled':''}></label>`).join('')}</div><p class="hint">Metron stores reviews and reading history in its collection: either feature may create a Metron collection entry even when inventory integration is off. No deletions, cleared ratings, or past history are synchronized automatically.</p><details class="integration-delivery"><summary>Recent synchronization events</summary><p>Local changes save immediately; Metron requests run in the background. Disabling a switch cancels its queued events. Rate-limited requests wait and retry automatically; other failed requests are not retried automatically. An uncertain reading may already have reached Metron; check the account before recording it there manually.</p><ul>${state.counts.map(row=>`<li>${esc(row.status)}: ${row.count}</li>`).join('')||'<li>No events yet.</li>'}</ul><ol>${state.events.map(row=>`<li>${esc(row.kind)} · issue ${row.issue_id} · ${esc(row.status)}${row.error?` — ${esc(row.error)}`:''}${row.status==='failed'&&row.kind!=='journal'&&settings[row.kind]?` <button type="button" class="quiet" data-retry="${row.id}" ${busy?'disabled':''}>Retry</button>`:''}</li>`).join('')}</ol></details></section>${settings.inventory?`<section class="metron-section"><h3>Metron Inventory Integration</h3><p>Compare issue membership in both inventories. Covers, copy quantities, ratings, and reading history are not compared. Selected Metron-only issues import one standard-cover copy into DangerRoom.</p><button type="button" id="check-metron-sync" ${running||busy?'disabled':''}>Check Synchronization</button>${job&&job.type!=='synchronize'?`<div role="status" class="sync-progress"><p>${esc(job.progress)}</p>${job.error?`<p class="form-error">${esc(job.error)}</p>`:''}${job.errors?.length?`<p>Some entries could not be synchronized:</p><ul>${job.errors.map(row=>`<li>${esc(row.label)} — ${esc(row.error)}</li>`).join('')}</ul>`:''}</div>`:''}${report?`<div class="sync-report"><p class="hint">Snapshot: ${esc(new Date(report.checked_at).toLocaleString())}. Empty inventories count as 100% synchronized.</p><div class="sync-percentages"><p><strong>${report.metron_percent.toFixed(1)}%</strong><span>Metron inventory synchronized with DangerRoom<br>${report.shared} of ${report.metron_count} issues</span></p><p><strong>${report.local_percent.toFixed(1)}%</strong><span>DangerRoom inventory synchronized with Metron<br>${report.shared} of ${report.local_count} issues</span></p></div>${report.missing.length?`${selectionControls()}${['to-metron','to-dangerroom'].map(direction=>`<fieldset class="sync-items" ${running||busy?'disabled':''}><legend>${direction==='to-metron'?'Missing from Metron — add to Metron':'Missing from DangerRoom — add to DangerRoom'}</legend><ul>${report.missing.filter(row=>row.direction===direction).map(row=>`<li><label><input type="checkbox" value="${esc(row.key)}" data-sync-item ${selected.has(row.key)?'checked':''}><span>${esc(row.label)}</span></label></li>`).join('')||'<li>All issues are synchronized in this direction.</li>'}</ul></fieldset>`).join('')}${selectionControls()}`:'<p>Both inventories contain the same issues.</p>'}<div class="sync-submit"><button type="button" id="synchronize-metron" aria-describedby="metron-sync-status" ${running||busy||!selected.size?'disabled':''}>Synchronize</button><div id="metron-sync-status" class="sync-submit-status" role="status" aria-live="polite" aria-atomic="true">${syncFeedback?`${syncing?'<span class="sync-working" aria-hidden="true"></span>':''}<span>${esc(syncStatus)}</span>`:''}</div></div>${job?.type==='synchronize'&&job.errors?.length?`<div class="sync-errors"><p>Some entries could not be synchronized:</p><ul>${job.errors.map(row=>`<li>${esc(row.label)} — ${esc(row.error)}</li>`).join('')}</ul></div>`:''}</div>`:''}</section>`:''}${reviewControls.render(state,{busy,pendingAction})}`;
    reviewControls.bind(container,state,{api,act,busy});
    if(expanded)container.querySelector('.integration-delivery').open=true;
    if(focusKey)container.querySelector(`[data-integration=${focusKey}]`)?.focus();
    container.querySelectorAll('[data-integration]').forEach(input=>input.onchange=()=>act(()=>api('/metron/integration',{method:'PATCH',body:JSON.stringify({[input.dataset.integration]:input.checked})})));
    container.querySelectorAll('[data-retry]').forEach(button=>button.onclick=()=>act(()=>api(`/metron/integration/events/${button.dataset.retry}/retry`,{method:'POST'})));
    const check=container.querySelector('#check-metron-sync');
    if(check)check.onclick=()=>{
      if(!window.confirm('Check both inventories now? This reads every page of your Metron inventory and may use substantial API quota. No inventory changes will be made until you select items and click Synchronize.'))return;
      void act(()=>api('/metron/integration/check',{method:'POST',body:JSON.stringify({confirmed:true})}));
    };
    container.querySelectorAll('[data-sync-item]').forEach(input=>input.onchange=()=>{if(input.checked)selected.add(input.value);else selected.delete(input.value);updateSelection();});
    container.querySelectorAll('[data-select]').forEach(button=>{button.disabled=running||busy;button.onclick=()=>{selected.clear();if(button.dataset.select==='all')report.missing.forEach(row=>selected.add(row.key));container.querySelectorAll('[data-sync-item]').forEach(input=>input.checked=selected.has(input.value));updateSelection();};});
    const sync=container.querySelector('#synchronize-metron');
    if(sync)sync.onclick=()=>act(()=>api('/metron/integration/synchronize',{method:'POST',body:JSON.stringify({report_id:report.id,...(selected.size===report.missing.length?{all:true}:{selected:[...selected]})})}),'synchronize');
    updateSelection();
  }
  function updateSelection(){container.querySelectorAll('[data-selection-count]').forEach(el=>el.textContent=`${selected.size} selected`);const button=container.querySelector('#synchronize-metron');if(button)button.disabled=busy||state.job?.status==='running'||!selected.size;}
  function schedule(){clearTimeout(timer);if(alive())timer=setTimeout(()=>{void load();},2000);}
  async function load(){
    if(!alive()||busy)return;
    const version=++requestVersion;
    try{const next=await api('/metron/integration');if(!alive()||version!==requestVersion)return;const changed=JSON.stringify(next)!==JSON.stringify(state);state=next;if(changed)render();}catch(error){if(alive())notify(error.message,true);}
    schedule();
  }
  async function act(action,kind=null){
    if(busy)return;const focusKey=document.activeElement?.dataset.integration;busy=true;pendingAction=kind;if(kind==='synchronize')syncError='';++requestVersion;clearTimeout(timer);render();
    try{state=await action();}catch(error){if(kind==='synchronize')syncError=error.message;if(alive())notify(error.message,true);}
    finally{busy=false;pendingAction=null;render();if(focusKey&&alive())container.querySelector(`[data-integration=${focusKey}]`)?.focus();schedule();}
  }
  void load();
}
