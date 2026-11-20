/**
 * GROK-PIPER-DEFAULT-1120: pure page transform for the composed voice page.
 * Importing or calling this module never writes files.
 *
 * Message audio is user-initiated. It keeps playing while the document is hidden
 * (another tab or window selected, or Vabes minimized). Explicit Stop, another
 * message, provider change, project/chat switch and pagehide still cancel it.
 * Live microphone and call teardown on hidden documents are separate code paths and
 * are verified unchanged, never edited here.
 */
const hiddenStop = " document.addEventListener('visibilitychange',()=>{if(document.hidden)stopChatMessageSpeech();});\n";
const pageHide = " window.addEventListener('pagehide',stopChatMessageSpeech);\n";
export const backgroundMarker = ' // GROK-PIPER-DEFAULT-1120: user-started message audio continues while hidden; Stop, supersede, navigation and pagehide cancel.\n';

/** Live call/microphone lifecycle anchors that must survive the transform byte-for-byte. */
export const liveTeardownAnchors = [
  "    if (doc.visibilityState !== 'visible') onTeardown();",
  "  doc.addEventListener('pagehide', onTeardown);",
  '    if (document?.hidden) stop();',
  "document.addEventListener('visibilitychange',()=>{if(document.hidden&&PLANNING_DICTATION)stopPlanningDictation();});",
];
const requiredOverlay = ['data-message-playback="1119"', 'function getChatMessageAudio(){', 'function selectChatMessageSpeechProvider(provider){'];

const count = (text, value) => text.split(value).length - 1;

export function prepareMessageBackgroundPage(source) {
  if (typeof source !== 'string' || /\r(?!\n)/.test(source) || (source.includes('\r\n') && /(?<!\r)\n/.test(source)))
    throw new Error('index.html: mixed or invalid line endings');
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const fit = text => text.replaceAll('\n', eol);
  const stop = fit(hiddenStop), hide = fit(pageHide), marker = fit(backgroundMarker);
  for (const anchor of requiredOverlay)
    if (count(source, anchor) !== 1) throw new Error('index.html: message playback overlay missing; apply the reviewed voice overlay first');
  const live = liveTeardownAnchors.map(anchor => count(source, anchor));
  if (live.some(n => n !== 1)) throw new Error('index.html: live microphone/call teardown anchors changed; reconcile with their owner');
  let next;
  if (count(source, marker) === 1 && count(source, stop) === 0 && count(source, marker + hide) === 1) next = source;
  else if (count(source, marker) === 0 && count(source, stop + hide) === 1 && count(source, stop) === 1) next = source.replace(stop + hide, marker + hide);
  else throw new Error('index.html: missing, partial or duplicate message hidden-document handoff');
  if (liveTeardownAnchors.some((anchor, i) => count(next, anchor) !== live[i])) throw new Error('index.html: live teardown changed');
  if (count(next, hide) !== 1) throw new Error('index.html: pagehide cancellation missing');
  return next;
}
