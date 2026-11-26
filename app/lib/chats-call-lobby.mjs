/** In-call lobby copy (Chats). Pure strings for embed + tests. */

export function callLobbyStatusText(language, state, muted) {
  const en = language === 'en';
  if (muted) return en ? 'Mic off' : 'Микрофон выкл.';
  switch (state) {
    case 'listening':
      return en ? 'Listening' : 'Слушаю';
    case 'thinking':
      return en ? 'Thinking' : 'Думаю';
    case 'speaking':
      return en ? 'Speaking' : 'Говорю';
    case 'mic-off':
      return en ? 'Mic off' : 'Микрофон выкл.';
    default:
      return en ? 'On call' : 'На линии';
  }
}

export function formatCallLobbyTimer(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
