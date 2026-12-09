/** Surgical BATCH_UI wiring for smart defaults (pure string patch). */

const RUNTIME_SNIPPET = '<script src="batch-controls-runtime.js"></script>\n';
const SAFE_START_OLD =
  "const safeStart=l=>!l.procAlive&&l.power==='down'&&!l.guard&&!l.providerLimit&&!['hold','stuck','provider-limit','cap'].includes(l.state)&&l.vendor!=='claude';";
const SAFE_START_NEW = 'const safeStart=l=>VabesBatchControls.isBatchStartEligible(l);';

const OPEN_BUSY_EXIT =
  'if(busy){if(!dialog.open)dialog.showModal();return}returnFocus=document.activeElement;draw();';
const OPEN_BUSY_EXIT_PATCH =
  'if(busy){if(!dialog.open)dialog.showModal();return}if(!selected.size){for(const n of VabesBatchControls.defaultBatchStartSelection(D.lanes,visible))selected.add(n);}returnFocus=document.activeElement;draw();';

const DRAW_CAP_HELPERS =
  'function applyBatchCapPrefill(){const capEl=dialog.querySelector(\'#batchCap\');if(!capEl)return;capEl.value=String(VabesBatchControls.batchUiCapPrefillValue({modelFilter:model,vendorFilter:vendor,lanes:D.lanes,visibleFn:visible,readAtKey:(k)=>ls(k,null),fallback:30}));} ';

const DRAW_END =
  "'</fieldset><div class=\"batch-result\" role=\"status\"></div>';\n }";
const DRAW_END_PATCH =
  "'</fieldset><div class=\"batch-result\" role=\"status\"></div>';\n applyBatchCapPrefill();\n }";

const EXECUTE_TRY_OLD = 'const report=[];\n  try{';
const EXECUTE_TRY_NEW = 'const report=[];let successCount=0;\n  try{';

const EXECUTE_OK_OLD =
  "if(!response.ok)throw Error(tr('Запрос отклонён для цикла ','Request rejected for run ')+l.n);const payload=await response.json();";
const EXECUTE_OK_NEW =
  "if(!response.ok)throw Error(tr('Запрос отклонён для цикла ','Request rejected for run ')+l.n);successCount++;const payload=await response.json();";

const FINALLY_OLD = 'busy=false;const text=report.join';
const FINALLY_NEW =
  "busy=false;if(action==='cap'&&successCount>0&&Number.isInteger(value))VabesBatchControls.batchUiPersistCap({selectedLanes:chosen,capValue:value,writeAtKey:(k,v)=>lsSet(k,v)});if((action==='start'||action==='stop')&&successCount>0){const ux=VabesBatchControls.batchUiSuccessUx({action,successCount,lang:LANG==='en'?'en':'ru'});if(ux.show){toast(ux.message);setTimeout(()=>{if(dialog?.open&&!busy)dialog.close();},ux.closeDelayMs);}}const text=report.join";

export function patchBatchUiSmartDefaults(html) {
  if (!html.includes('const BATCH_UI=')) throw new Error('BATCH_UI block missing');
  let out = html;
  if (out.includes(SAFE_START_OLD)) out = out.replace(SAFE_START_OLD, SAFE_START_NEW);
  else if (!out.includes(SAFE_START_NEW)) throw new Error('BATCH_UI safeStart pattern missing');
  if (!out.includes(RUNTIME_SNIPPET.trim())) {
    out = out.replace('const BATCH_UI=(()=>{', `${RUNTIME_SNIPPET}const BATCH_UI=(()=>{`);
  }
  const openAlreadyWired =
    out.includes('VabesBatchControls.defaultBatchStartSelection(D.lanes,visible)') &&
    out.includes("scope.action==='stop'");
  if (!out.includes(OPEN_BUSY_EXIT_PATCH)) {
    if (out.includes(OPEN_BUSY_EXIT)) out = out.replace(OPEN_BUSY_EXIT, OPEN_BUSY_EXIT_PATCH);
    else if (!openAlreadyWired) throw new Error('BATCH_UI open() pattern missing');
  }
  if (!out.includes('function applyBatchCapPrefill')) {
    out = out.replace(' function draw(){', ` ${DRAW_CAP_HELPERS}function draw(){`);
    out = out.replace(DRAW_END, DRAW_END_PATCH);
  }
  if (!out.includes('let successCount=0')) {
    out = out.replace(EXECUTE_TRY_OLD, EXECUTE_TRY_NEW);
    out = out.replace(EXECUTE_OK_OLD, EXECUTE_OK_NEW);
    out = out.replace(FINALLY_OLD, FINALLY_NEW);
  }
  return out;
}
