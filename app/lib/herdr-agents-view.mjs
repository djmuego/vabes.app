/** HERDR-CHAT-1: read-only data for the "Агенты" view — one agent pane's recent output, redacted like the HERDR-LOG-1 archive. */
import { herdrRequest } from './herdr-adapter.mjs';
import { redactPaneLine } from './herdr-log.mjs';

// Only panes the adapter lists as agents are readable: an owner's plain shell tab never reaches the page.
export async function readHerdrAgentPane({ endpoint, pane, agents, request = herdrRequest, mask = (s) => s, lines = 200 }) {
  if (typeof pane !== 'string' || !agents.some((a) => a.pane === pane)) return { ok: false, status: 404, error: 'агент не найден' };
  let r;
  try { r = await request(endpoint, 'pane.read', { pane_id: pane, source: 'recent', lines, strip_ansi: true }); }
  catch { return { ok: false, status: 503, error: 'нет связи с Herdr' }; }
  if (r?.type !== 'pane_read' || typeof r.read?.text !== 'string') return { ok: false, status: 502, error: 'Herdr ответил непонятно' };
  const out = r.read.text.replace(/\r/g, '').split('\n').map((l) => redactPaneLine(l.trimEnd(), mask));
  while (out.length && !out[out.length - 1]) out.pop();
  return { ok: true, pane, lines: out };
}
