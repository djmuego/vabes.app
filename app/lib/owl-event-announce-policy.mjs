import { prepareAnnounceAccept } from './owl-announce-dedupe.mjs';
import { normalizeSpeakEventsMode, shouldAnnounceEventVoice } from './owl-event-announce-scope.mjs';

/** Chat announce: dedupe ledger update + whether TTS should run for this event. */
export function planEventAnnounceChat({
  state,
  message,
  now,
  importance = 2,
  kind = 'event',
  voiceSettings = {},
}) {
  const mode = normalizeSpeakEventsMode(voiceSettings);
  const dup = prepareAnnounceAccept(state, message, now);
  if (!dup.accept) return { accept: false, speak: false, msg: dup.msg, mode };
  const speak = shouldAnnounceEventVoice({ mode, importance, kind });
  return { accept: true, speak, msg: dup.msg, mode };
}
