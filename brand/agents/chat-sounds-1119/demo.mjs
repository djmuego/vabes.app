import { createChatInteractionSounds } from '../../../app/lib/chat-interaction-sounds.mjs';

const enabled = document.querySelector('#enabled');
const volume = document.querySelector('#volume');
const output = document.querySelector('#volume-value');
const status = document.querySelector('#status');
const buttons = [...document.querySelectorAll('[data-cue]')];
const sounds = createChatInteractionSounds({
  getSettings: () => ({ enabled: enabled.checked, volume: Number(volume.value) / 100 }),
});
let preparing = Promise.resolve(false);
let nextId = 0;

function sync() {
  output.value = `${volume.value}%`;
  buttons.forEach(button => { button.disabled = !enabled.checked || Number(volume.value) === 0; });
  sounds.syncSettings();
  status.textContent = enabled.checked && Number(volume.value) > 0
    ? 'Выберите образец для прослушивания.' : 'Прослушивание выключено.';
}

document.addEventListener('pointerdown', event => { preparing = sounds.unlockFromGesture(event); });
document.addEventListener('keydown', event => { preparing = sounds.unlockFromGesture(event); });
enabled.addEventListener('change', sync);
volume.addEventListener('input', sync);
document.addEventListener('visibilitychange', () => sounds.syncSettings());
window.addEventListener('pagehide', () => sounds.dispose(), { once: true });

for (const button of buttons) {
  button.addEventListener('click', async () => {
    if (!await preparing) {
      status.textContent = 'Звук ещё не готов. Повторите нажатие или проверьте разрешение звука в браузере.';
      return;
    }
    const id = `demo-${++nextId}`;
    // These are synthetic confirmations for explicit sample preview only.
    const result = button.dataset.cue === 'mic-ready'
      ? sounds.microphoneReady({ sessionId: id, ready: true })
      : button.dataset.cue === 'message-sent'
        ? sounds.messageAccepted({ messageId: id, accepted: true })
        : sounds.notification({ eventId: id, isNew: true, decision: { play: 'done' } });
    status.textContent = result.played ? 'Образец воспроизводится.'
      : result.reason === 'busy' ? 'Дождитесь окончания предыдущего образца.' : 'Прослушивание недоступно.';
  });
}

try {
  const response = await fetch('./measurements.json');
  const report = await response.json();
  for (const cue of report.cues) {
    document.querySelector(`[data-metrics="${cue.file}"]`).textContent =
      `${cue.durationMs} мс · пик WAV ${cue.peakDbFS.toFixed(1)} dBFS · RMS ${cue.rmsDbFS.toFixed(1)} dBFS`;
  }
} catch {
  status.textContent = 'Таблица измерений недоступна. Аудиообразцы можно прослушать отдельно.';
}
