import { voiceModuleCardFromOwlPublic } from './owl-voice-status-wire.mjs';

/**
 * @param {{ owl?: object, lang?: 'ru'|'en', wakeEnabled?: boolean, micGranted?: boolean|null, voiceBargeEnabled?: boolean }} opts
 */
export function buildVoiceSettingsDocument(opts = {}) {
  const lang = opts.lang === 'en' ? 'en' : 'ru';
  const card = voiceModuleCardFromOwlPublic(opts.owl, {
    lang,
    wakeEnabled: opts.wakeEnabled,
    micGranted: opts.micGranted,
  });
  const tx = (ru, en) => (lang === 'en' ? en : ru);
  if (!card) {
    return {
      html: `<p class="settings-note">${tx(
        'Нет данных о голосе и маршруте. Открой вкладку «Звуки» или дождись ответа табло.',
        'No voice route data yet. Open Sounds or wait for the board status.',
      )}</p><p><button type="button" class="btn" data-settings-action="owl-sounds">${tx('Звуки', 'Sounds')}</button></p>`,
      empty: true,
    };
  }
  const voiceBargeOn = opts.voiceBargeEnabled !== false;
  const rows = [
    [tx('Маршрут рассуждений', 'Reasoning route'), card.brain || '—'],
    [tx('Голос', 'Voice'), card.voice],
    [tx('Микрофон', 'Microphone'), card.mic],
    [tx('Позывной', 'Wake word'), card.wake],
  ];
  const body = rows
    .map(
      ([label, value]) =>
        `<div class="settings-kv"><span class="settings-kv-label">${label}</span><span class="settings-kv-value">${String(value)}</span></div>`,
    )
    .join('');
  const bargeToggle = `<label class="settings-toggle settings-toggle-block settings-spaced" for="settingChatsCallBargeVoice"><input type="checkbox" id="settingChatsCallBargeVoice" data-settings-chats-barge-voice${voiceBargeOn ? ' checked' : ''} /><span>${tx('Перебивать голосом', 'Interrupt by voice')}</span></label><p class="settings-note">${tx('Выкл. — перебить можно касанием сферы.', 'Off — interrupt with a tap on the call sphere.')}</p>`;
  return {
    html: `<section class="settings-card" aria-labelledby="owlVoiceSettingsTitle"><div class="settings-card-head"><h2 id="owlVoiceSettingsTitle">${tx('Голос и мозг агента', 'Agent voice and brain')}</h2><span class="settings-badge">${tx('Доступно', 'Available')}</span></div>${body}${bargeToggle}<p class="settings-note">${tx('Полные настройки звуков — во вкладке «Звуки».', 'Full sound controls are on the Sounds tab.')}</p><button type="button" class="btn" data-settings-action="owl-sounds">${tx('Звуки', 'Sounds')}</button></section>`,
    empty: false,
  };
}