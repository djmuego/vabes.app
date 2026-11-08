/**
 * Canonical Vabes stack / connector library (W172+). Check before writing new code.
 * Entries are append-only; adapt in place, do not fork without owner GO.
 */

/** @typedef {{ id: string, order: number, titleRu: string, titleEn: string, summaryRu: string, summaryEn: string, status: 'live'|'planned'|'reference', paths: string[], reuse: string, license?: string }} StackLibraryEntry */

/** @type {Readonly<StackLibraryEntry[]>} */
export const VABES_STACK_LIBRARY = Object.freeze([
  {
    id: 'mcp-host-stdio',
    order: 1,
    titleRu: 'MCP vibes.app (stdio, SDK 1.30.0)',
    titleEn: 'MCP vibes.app (stdio, SDK 1.30.0)',
    summaryRu:
      'Основной коннектор Vabes: конфиг mcp.local.json, stdio через @modelcontextprotocol/sdk, loopback /api/mcp, настройки в «Подключения». Адаптация Luna I1.',
    summaryEn:
      'Primary Vabes connector: mcp.local.json, stdio via @modelcontextprotocol/sdk, loopback /api/mcp, Settings → Connections. Luna I1 port.',
    status: 'live',
    paths: [
      'app/lib/mcp-host.mjs',
      'app/lib/mcp-config.mjs',
      'app/lib/vabes-mcp-stack.mjs',
      'app/lib/vabes-connector-route.mjs',
      'app/lib/monitor-mcp-api.mjs',
    ],
    reuse: 'createVabesMcpStack + connect inject in tests; live stdio by default',
    license: 'MIT (@modelcontextprotocol/sdk)',
  },
  {
    id: 'telegram-remote-wire',
    order: 2,
    titleRu: 'Telegram-пульт (коннектор)',
    titleEn: 'Telegram remote wire (connector)',
    summaryRu:
      'Зарезервированный стек W173: типизированные команды, allowlist, секрет только в локальных настройках. Референс — Luna telegram-wire; в Vabes пока план.',
    summaryEn:
      'Reserved W173 stack: typed commands, allowlist, token in local settings only. Reference Luna telegram-wire; not wired in Vabes yet.',
    status: 'planned',
    paths: ['app/telegram-settings.mjs', 'Obsidian/50 Спеки/MCP-LUNA-PORT-1.md'],
    reuse: 'Do not rewrite tokens flow; extend telegram-settings when W173 GO',
  },
  {
    id: 'subscription-cli-architect',
    order: 3,
    titleRu: 'Подписка CLI (Cursor / Codex / Claude)',
    titleEn: 'Subscription CLI (Cursor / Codex / Claude)',
    summaryRu:
      'Дополняет MCP: мета-архитектор и чат через planning-architect-cli и architect-subscription-gate. Запасной маршрут, когда MCP ещё без инструментов.',
    summaryEn:
      'Supplements MCP: meta-architect and chat via planning-architect-cli and architect-subscription-gate. Fallback when MCP has no tools yet.',
    status: 'live',
    paths: ['app/lib/planning-architect-cli.mjs', 'app/lib/architect-subscription-gate.mjs', 'app/lib/monitor-chat-api.mjs'],
    reuse: 'gateArchitectSubscriptionRoute before spawn; inject executor in tests',
  },
]);

/**
 * @param {import('./stack-library-contrib.mjs').StackLibraryEntry[] | Record<string, unknown>[]} [custom]
 */
export function getStackLibraryCatalog(custom = []) {
  const merged = [...VABES_STACK_LIBRARY, ...custom].sort((a, b) => a.order - b.order);
  return {
    version: 1,
    taglineRu:
      'Отборные подборки, проверенные на вирусы и вредоносное ПО, постоянные обновления, авторские методики и другое.',
    taglineEn:
      'Curated selections, virus and malware checks, regular updates, proprietary methodologies, and more.',
    workflowRu:
      'Перед новым кодом — открой библиотеку, найди стек, адаптируй. Можно предложить репозиторий или загрузить свой стек (после проверки).',
    workflowEn:
      'Before new code — open the library, pick a stack, adapt. You can suggest a repo or upload your own stack (after review).',
    entries: merged,
  };
}

export function getStackLibraryEntry(id) {
  return VABES_STACK_LIBRARY.find((e) => e.id === id) || null;
}
