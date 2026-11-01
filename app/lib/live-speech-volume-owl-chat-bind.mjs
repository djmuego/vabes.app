import { bindVabesAudioSettingListener } from './live-speech-volume.mjs';

/** Canonical owl-chat mount — keep in sync with app/owl-chat.js wireLiveVolumeListener(). */
export function wireOwlChatLiveVolumeListener(
  doc,
  state,
  { liveVolumeModule, getCommittedVolume, talk = () => {}, speechSynthesis = null },
) {
  return bindVabesAudioSettingListener(doc, state, {
    liveVolumeModule,
    getCommittedVolume,
    talk,
    speechSynthesis,
  });
}

export function assertOwlChatLiveVolumeSource(owlChatSource) {
  const src = String(owlChatSource || '');
  if (!src.includes('bindVabesAudioSettingListener')) {
    throw new Error('owl-chat must register live volume via bindVabesAudioSettingListener');
  }
  if (src.includes('function applyLiveVolumeFromDetail')) {
    throw new Error('owl-chat must not keep legacy applyLiveVolumeFromDetail handler');
  }
  const chatAdds = (src.match(/addEventListener\(\s*['"]vabes-audio-setting['"]/g) || []).length;
  if (chatAdds > 0) {
    throw new Error('owl-chat must not add vabes-audio-setting directly; use bindVabesAudioSettingListener');
  }
}
