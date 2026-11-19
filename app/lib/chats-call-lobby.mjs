/** In-call lobby copy and draggable placement (Chats). Pure helpers + optional DOM bind. */

export const CHATS_CALL_LOBBY_POS_LS_KEY = 'chats.call.lobby.pos';
export const CHATS_CALL_BARGE_VOICE_LS_KEY = 'chats.call.barge.voice';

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

export function callLobbyBargeHintText(language) {
  return language === 'en'
    ? 'You can interrupt: start talking or touch the sphere'
    : 'Можно перебить: начни говорить или коснись сферы';
}

export function chatsCallBargeInFromVoiceSetting(voiceBargeEnabled) {
  return voiceBargeEnabled === false ? 'tap' : 'voice';
}

export function parseCallLobbyPos(raw) {
  try {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const x = Number(value?.x);
    const y = Number(value?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x, y };
  } catch {
    return null;
  }
}

export function clampCallLobbyPos(pos, bounds) {
  const width = Math.max(0, Number(bounds?.width) || 0);
  const height = Math.max(0, Number(bounds?.height) || 0);
  const lobbyWidth = Math.max(0, Number(bounds?.lobbyWidth) || 0);
  const lobbyHeight = Math.max(0, Number(bounds?.lobbyHeight) || 0);
  const maxX = width > lobbyWidth ? (width - lobbyWidth) / width : 0;
  const maxY = height > lobbyHeight ? (height - lobbyHeight) / height : 0;
  return {
    x: Math.max(0, Math.min(maxX, Number(pos?.x) || 0)),
    y: Math.max(0, Math.min(maxY, Number(pos?.y) || 0)),
  };
}

export function callLobbyPixelsFromPos(pos, bounds) {
  const clamped = clampCallLobbyPos(pos, bounds);
  return {
    left: clamped.x * bounds.width,
    top: clamped.y * bounds.height,
    fractions: clamped,
  };
}

export function applyCallLobbyPositionStyle(lobby, pos, bounds, { reducedMotion = false } = {}) {
  if (!lobby) return null;
  if (!pos) {
    lobby.style.left = '50%';
    lobby.style.top = '';
    lobby.style.bottom = '92px';
    lobby.style.transform = 'translateX(-50%)';
    lobby.classList.remove('chats-call-lobby--placed');
    return null;
  }
  const px = callLobbyPixelsFromPos(pos, bounds);
  lobby.classList.add('chats-call-lobby--placed');
  lobby.style.left = `${px.left}px`;
  lobby.style.top = `${px.top}px`;
  lobby.style.bottom = '';
  lobby.style.transform = reducedMotion ? 'none' : 'none';
  return px.fractions;
}

export function measureCallLobbyBounds(area, lobby) {
  const ar = area.getBoundingClientRect();
  const lr = lobby.getBoundingClientRect();
  return {
    width: ar.width,
    height: ar.height,
    lobbyWidth: lr.width,
    lobbyHeight: lr.height,
    areaLeft: ar.left,
    areaTop: ar.top,
  };
}

export function fractionsFromLobbyPoint(bounds, leftPx, topPx) {
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  return clampCallLobbyPos({ x: leftPx / width, y: topPx / height }, bounds);
}

export function refreshCallLobbyLayout(lobby, area, storage, { reducedMotion = false } = {}) {
  if (!lobby || !area) return null;
  const raw = storage?.getItem?.(`tb6.${CHATS_CALL_LOBBY_POS_LS_KEY}`);
  const pos = parseCallLobbyPos(raw);
  const bounds = measureCallLobbyBounds(area, lobby);
  return applyCallLobbyPositionStyle(lobby, pos, bounds, { reducedMotion });
}

function pointerDistance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function bindCallLobbyInteractions({
  lobby,
  area,
  storage,
  getController = () => null,
  getReducedMotion = () => false,
  tapDistancePx = 5,
}) {
  if (!lobby || !area || lobby.dataset.callLobbyBound === '1') return;
  lobby.dataset.callLobbyBound = '1';
  const sphere = lobby.querySelector('.chats-call-lobby__sphere');
  const bar = lobby.querySelector('.chats-call-lobby__bar');
  if (sphere && !sphere.getAttribute?.('tabindex')) sphere.setAttribute?.('tabindex', '0');

  const posKey = `tb6.${CHATS_CALL_LOBBY_POS_LS_KEY}`;
  const readPos = () => parseCallLobbyPos(storage?.getItem?.(posKey));
  const writePos = (pos) => storage?.setItem?.(posKey, JSON.stringify(pos));
  const clearPos = () => storage?.removeItem?.(posKey);

  const layout = () => refreshCallLobbyLayout(lobby, area, storage, { reducedMotion: getReducedMotion() });

  let drag = null;

  const maybeInterrupt = () => {
    const ctrl = getController();
    const state = ctrl?.state;
    if (state === 'speaking' || state === 'thinking') ctrl?.interrupt?.();
  };

  const onPointerDown = (event) => {
    if (event.button !== 0) return;
    const handle = event.target?.closest?.('.chats-call-lobby__sphere, .chats-call-lobby__bar');
    if (!handle || !lobby.contains(handle)) return;
    if (event.target?.closest?.('button')) return;
    const bounds = measureCallLobbyBounds(area, lobby);
    const lobbyRect = lobby.getBoundingClientRect();
    drag = {
      start: { x: event.clientX, y: event.clientY },
      origin: { left: lobbyRect.left - bounds.areaLeft, top: lobbyRect.top - bounds.areaTop },
      bounds,
      moved: false,
      tapSphere: !!handle?.closest?.('.chats-call-lobby__sphere'),
    };
    lobby.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  const onPointerMove = (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.start.x;
    const dy = event.clientY - drag.start.y;
    drag.moved = drag.moved || pointerDistance(drag.start, { x: event.clientX, y: event.clientY }) >= tapDistancePx;
    const left = drag.origin.left + dx;
    const top = drag.origin.top + dy;
    const fractions = fractionsFromLobbyPoint(drag.bounds, left, top);
    applyCallLobbyPositionStyle(lobby, fractions, drag.bounds, { reducedMotion: true });
    event.preventDefault();
  };

  const onPointerUp = (event) => {
    if (!drag) return;
    try { lobby.releasePointerCapture?.(event.pointerId); } catch {}
    const moved = drag.moved;
    const bounds = measureCallLobbyBounds(area, lobby);
    if (!moved) {
      if (drag.tapSphere) maybeInterrupt();
    } else {
      const lobbyRect = lobby.getBoundingClientRect();
      const fractions = fractionsFromLobbyPoint(
        bounds,
        lobbyRect.left - bounds.areaLeft,
        lobbyRect.top - bounds.areaTop,
      );
      writePos(fractions);
      layout();
    }
    drag = null;
  };

  const onDblClick = (event) => {
    if (!event.target?.closest?.('.chats-call-lobby__sphere')) return;
    clearPos();
    layout();
    event.preventDefault();
  };

  const onKeyDown = (event) => {
    if (!event.target?.closest?.('.chats-call-lobby__sphere')) return;
    if (event.key !== ' ' && event.key !== 'Escape') return;
    event.preventDefault();
    maybeInterrupt();
  };

  lobby.addEventListener('pointerdown', onPointerDown);
  lobby.addEventListener('pointermove', onPointerMove);
  lobby.addEventListener('pointerup', onPointerUp);
  lobby.addEventListener('pointercancel', onPointerUp);
  lobby.addEventListener('dblclick', onDblClick);
  lobby.addEventListener('keydown', onKeyDown);
  if (typeof globalThis?.addEventListener === 'function') {
    globalThis.addEventListener('resize', layout);
  }
  layout();
}