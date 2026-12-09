/**
 * Safe markdown subset for chat messages (AUD-08 scope 4).
 * Escape first; never emit raw HTML from model text.
 */

const ENTITY = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

export function escapeChatHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (ch) => ENTITY[ch] || ch);
}

function safeHttpUrl(raw) {
  const url = String(raw ?? '').trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function inlineFormat(escaped) {
  let s = escaped;
  s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
    const url = safeHttpUrl(href);
    if (!url) return label;
    return `<a href="${escapeChatHtml(url)}" rel="noopener noreferrer" target="_blank">${label}</a>`;
  });
  return s;
}

function isTableRow(line) {
  const t = String(line ?? '').trim();
  return t.includes('|') && !/^\|[\s\-:|]+\|$/.test(t);
}

function isTableSeparator(line) {
  return /^\|[\s\-:|]+\|$/.test(String(line ?? '').trim());
}

function parseTableRow(line) {
  return String(line)
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => inlineFormat(cell.trim()));
}

function renderTable(lines) {
  if (lines.length < 2 || !isTableSeparator(lines[1])) {
    return lines.map((ln) => `<p>${inlineFormat(ln)}</p>`).join('\n');
  }
  const head = parseTableRow(lines[0]);
  const body = lines.slice(2).map(parseTableRow);
  const th = head.map((c) => `<th>${c}</th>`).join('');
  const rows = body
    .map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('');
  return `<table class="chat-md-table"><thead><tr>${th}</tr></thead><tbody>${rows}</tbody></table>`;
}

function renderList(items, ordered) {
  const tag = ordered ? 'ol' : 'ul';
  return `<${tag} class="chat-md-list">${items.map((it) => `<li>${inlineFormat(it)}</li>`).join('')}</${tag}>`;
}

/**
 * @param {string} text
 * @returns {string} HTML fragment (no outer wrapper)
 */
export function renderChatMarkdown(text) {
  const raw = String(text ?? '');
  const escaped = escapeChatHtml(raw);
  if (!escaped.trim()) return '';

  const lines = escaped.split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const buf = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) {
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      const code = buf.join('\n');
      const langAttr = lang ? ` data-lang="${escapeChatHtml(lang)}"` : '';
      blocks.push(
        `<pre class="chat-md-code"${langAttr}><code>${code}</code><button type="button" class="chat-md-copy" data-copy-code>Копировать</button></pre>`,
      );
      continue;
    }

  if (/^#{1,6}\s+/.test(line)) {
      const title = line.replace(/^#{1,6}\s+/, '');
      blocks.push(`<p class="chat-md-heading"><strong>${inlineFormat(title)}</strong></p>`);
      i += 1;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i += 1;
      }
      blocks.push(renderList(items, false));
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(renderList(items, true));
      continue;
    }

    if (isTableRow(line) && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const tbl = [line];
      i += 1;
      tbl.push(lines[i]);
      i += 1;
      while (i < lines.length && isTableRow(lines[i])) {
        tbl.push(lines[i]);
        i += 1;
      }
      blocks.push(renderTable(tbl));
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const para = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() && !lines[i].startsWith('```')) {
      if (/^#{1,6}\s+/.test(lines[i]) || /^\s*[-*]\s+/.test(lines[i]) || /^\s*\d+\.\s+/.test(lines[i])) break;
      if (isTableRow(lines[i]) && i + 1 < lines.length && isTableSeparator(lines[i + 1])) break;
      para.push(lines[i]);
      i += 1;
    }
    const joined = para.map((ln) => inlineFormat(ln)).join('<br>\n');
    blocks.push(`<p class="chat-md-para">${joined}</p>`);
  }

  return blocks.join('\n');
}