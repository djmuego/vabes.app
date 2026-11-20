/** Voice-only addition for the existing report dialog, after the message control handoff. */
export const reportVoiceGlue = `// VOICE-REPORT-LIFECYCLE-1120: report history is independent of section navigation.
const messageReportDialog=document.getElementById('vabesReportView');
if(!messageReportDialog)throw Error('Message report lifecycle requires the report dialog');
const stopMessageReportSpeech=()=>globalThis.stopChatMessageSpeech();
new MutationObserver(stopMessageReportSpeech).observe(messageReportDialog,{attributes:true,attributeFilter:['open']});
if(messageReportDialog.open)stopMessageReportSpeech();`;

export function prepareMessageReportPage(source) {
  const anchor = 'globalThis.syncChatMessageProviderControl?.();';
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const normalized = source.replaceAll('\r\n', '\n');
  if (normalized.includes('\r')) throw Error('Invalid line endings');
  if (normalized.split('<script id="vabes-report-view">').length !== 2 || normalized.split(anchor).length !== 2)
    throw Error('Expected one report view and one message control handoff');
  const replacement = anchor + '\n' + reportVoiceGlue;
  if (normalized.includes('VOICE-REPORT-LIFECYCLE-1120')) {
    if (normalized.split(replacement).length !== 2 || normalized.split('VOICE-REPORT-LIFECYCLE-1120').length !== 2)
      throw Error('Partial or duplicate report speech lifecycle');
    return source;
  }
  return normalized.replace(anchor, replacement).replaceAll('\n', eol);
}
