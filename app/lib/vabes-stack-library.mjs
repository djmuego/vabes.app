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
    titleRu: 'MCP-хост Vabes (stdio, SDK 1.30.0)',
    titleEn: 'Vabes MCP host (stdio, SDK 1.30.0)',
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
  {
    id: 'vabes-business-obsidian-method',
    order: 4,
    titleRu: 'Методика Vibe: .business + Obsidian',
    titleEn: 'Vibe method: .business + Obsidian',
    summaryRu:
      'Версионированная методика: идея, бизнес-план, модули, проверка и приёмка. Пакет содержит шаблоны и аудит; текущий расчёт готовности требует отдельных исправлений.',
    summaryEn:
      'Versioned method: idea, business brief, modules, verification and acceptance. Includes templates and an audit; current readiness calculation needs separate corrections.',
    status: 'live',
    paths: [
      '.business/Методика Vibe — полный пакет для базы знаний.md',
      '.business/Методика Vibe — аудит и развитие 10.11.md',
      'library/method/vibe/README.md',
      '.business/Методика Vibe — для архитектора проекта.md',
      'Obsidian/20 Архитектура/Методика business+Obsidian — адаптация Vabes (карта проекта).md',
      'Obsidian/40 Работа/План проекта — модули, готовность и рост плана (W143).md',
    ],
    reuse: 'Start with the versioned portable package and owner handbook; preserve the original source, define project-specific modules and evidence, and distinguish implemented features from plans.',
  },
  {
    id: 'vabes-mcp-server',
    order: 5,
    titleRu: 'MCP-сервер Vabes 1.2.0',
    titleEn: 'Vabes MCP server 1.2.0',
    summaryRu:
      'Локальный MCP-сервер: 9 инструментов, 8 для чтения и проверки и одна идемпотентная запись заметки; команд управления циклами нет. Не путать с MCP-хостом приложения.',
    summaryEn:
      'Local MCP server: 9 tools, 8 read/check tools and one idempotent note writer; no cycle commands. Distinct from the app MCP host.',
    status: 'live',
    paths: ['MCP/README.md', '.business/MCP Vabes — база знаний и совместимость с Луной.md'],
    reuse: 'Read server capabilities and client-specific configuration; the local package is not a registry publication or clean-machine installation proof.',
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
      'Отборные материалы, авторские методики и готовые решения с источником, версией и понятным статусом проверки.',
    taglineEn:
      'Curated materials, original methodologies, and reusable solutions with sources, versions, and explicit review status.',
    workflowRu:
      'Перед новым кодом — открой библиотеку, найди стек, адаптируй. Любой участник может предложить ссылку на репозиторий или ресурс; команда проверяет заявку до публикации в каталоге.',
    workflowEn:
      'Before new code — open the library, pick a stack, adapt. Anyone can propose a repo or resource link; the team reviews each request before it appears in the catalog.',
    entries: merged,
  };
}

export function getStackLibraryEntry(id) {
  return VABES_STACK_LIBRARY.find((e) => e.id === id) || null;
}
