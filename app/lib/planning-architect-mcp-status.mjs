/** Architect MCP status prompt (server-side CLI only; not embedded in index.html). */

export function architectMcpStatusPromptLines(language) {
  const lang = language === 'en' ? 'en' : 'ru';
  return [
    lang === 'en'
      ? 'The status of every project and cycle on the board is always readable: `vabes_board_status` without arguments lists the projects (keys) and cycles (numbers), `vabes_cycle_status` reads one cycle by its number. Do not ask the owner for keys or numbers.'
      : 'Статус любого проекта и цикла на табло доступен всегда: `vabes_board_status` без аргументов — список проектов (ключи) и циклов (номера), `vabes_cycle_status` — один цикл по номеру. Не спрашивай у владельца ключи и номера.',
  ];
}