import { StringDecoder } from 'node:string_decoder';

// Incremental token tally for one Claude Code session JSONL. Bytes may be fed in any slices: a partial last line waits in
// `rest` and a multi-byte character split between slices waits in the decoder, so slicing never changes the result.
export function claudeUsageEntry(file, sessionId) {
  return { size: 0, offset: 0, rest: '', dec: new StringDecoder('utf8'), sess: { file, sessionId, cwd: '', start: 0, end: 0, models: {}, in: 0, out: 0, cr: 0, cw: 0, n: 0 } };
}

export function feedClaudeUsage(c, buf) {
  const lines = (c.rest + c.dec.write(buf)).split('\n'); c.rest = lines.pop() || ''; c.offset += buf.length;
  for (const ln of lines) {
    if (!ln.includes('"usage"') && !ln.includes('"cwd"')) continue; let j; try { j = JSON.parse(ln); } catch { continue; }
    const S = c.sess; if (j.cwd && !S.cwd) S.cwd = String(j.cwd); const ts = j.timestamp ? Date.parse(j.timestamp) : 0;
    if (ts) { if (!S.start || ts < S.start) S.start = ts; if (ts > S.end) S.end = ts; }
    const u = j.message && j.message.usage; if (u && j.type === 'assistant') { S.in += u.input_tokens || 0; S.out += u.output_tokens || 0; S.cr += u.cache_read_input_tokens || 0; S.cw += u.cache_creation_input_tokens || 0; S.n++; const mdl = String(j.message.model || ''); if (mdl) S.models[mdl] = (S.models[mdl] || 0) + 1; }
  }
}
