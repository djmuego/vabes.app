const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const pin = 'd48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad';
const source = fs.readFileSync(path.join(root, '.worktrees/codex-project-interior-1119/.tmp/project-nav-windows-preview-1121/candidate/payload/app/index.html'), 'utf8');
const hash = value => createHash('sha256').update(value).digest('hex');
assert.equal(hash(source), pin);

const block = source.match(/<!-- VABES_PROJECT_PLAN_LAUNCH_START -->\s*<script[^>]*>([\s\S]+?)<\/script>\s*<!-- VABES_PROJECT_PLAN_LAUNCH_END -->/)?.[1];
assert.ok(block);
const old = '<span class="ppl-hub-cycle-cell-n">${esc(String(n))}</span>';
assert.equal(block.split(old).length, 2);
const replacement = '<span class="ppl-hub-cycle-cell-n">${esc(String(n))}</span>' +
  '${state ? `<span class="ppl-cycle-focus-status">${esc(state)}</span>` : \'\'}';
const oldButton = 'data-ml="${esc(String(n))}" title="${esc(title)}"';
assert.equal(block.split(oldButton).length, 2);
const newButton = 'data-ml="${esc(String(n))}" aria-label="${esc([\'№\' + n, detail, state].filter(Boolean).join(\' · \'))}" title="${esc(title)}"';
const render = script => {
  const context = vm.createContext({});
  vm.runInContext(script, context, { timeout: 1000 });
  const esc = value => String(value).replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';');
  return context.VabesProjectPlanLaunch.renderProjectList({
    esc, language: 'ru', projects: [{
      key: 'vabes', name: 'Vabes', on: 1, total: 2, lamp: 'amber',
      lanes: [
        { n: 11, lane: 'Fixture A', power: 'up', state: 'working', stateLabel: 'В работе' },
        { n: 12, lane: 'Fixture B', power: 'off', state: 'idle', stateLabel: 'Остановлен' },
      ],
    }],
  });
};
const before = render(block);
const after = render(block.replace(oldButton, newButton).replace(old, replacement));
assert.equal((before.match(/class="ppl-cycle-focus-status"/g) || []).length, 0);
for (const [id, status] of [[11, 'В работе'], [12, 'Остановлен']]) {
  assert.match(after, new RegExp('data-ml="' + id + '" aria-label="[^"]*' + status + '[^"]*"'));
  assert.ok(after.includes('<span class="ppl-cycle-focus-status">' + status + '</span>'));
}
assert.equal((after.match(/data-ml="/g) || []).length, (before.match(/data-ml="/g) || []).length);

const focusedStyles = `
.ppl-hub-card-cycles-block { position: relative; }
.ppl-cycle-focus-status { display: none; }
.ppl-hub-cycle-cell:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
.ppl-hub-cycle-cell:focus-visible .ppl-cycle-focus-status {
  display: block; position: absolute; inset-inline: 0; bottom: 100%; z-index: 2;
  padding: 5px 8px; border: 1px solid var(--brand); border-radius: 6px;
  background: var(--bg); color: var(--ink); text-align: start; overflow-wrap: anywhere;
  pointer-events: none;
}
`;
const styles = [...source.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)].map(match => match[1]).join('\n');
const html = '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Home keyboard status fixture</title><style>' + styles + focusedStyles + '</style><body><main id="s-project">' + after + '</main></body></html>';
const output = path.join(root, '.tmp/home-cycle-status-candidate-1121');
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'index.html'), html);
console.log(JSON.stringify({ implementation: 'isolated fixture', source: pin, candidate: hash(html), baselineMissingVisibleStatus: true, syntheticStates: 2 }));
