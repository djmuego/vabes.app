/* High-level observed workflow states. Never derives private reasoning or starts work. */
(() => {
  'use strict';
  const entries = Object.freeze([
    ['planning','Планирование','Planning','◇'],
    ['analysis','Анализ / поиск','Analysis / search','⌕'],
    ['coding','Работа с кодом','Coding','⌘'],
    ['architecture','Архитектура','Architecture','▦'],
    ['testing','Тестирование','Testing','✓'],
    ['debugging','Отладка / ошибка','Debugging / error','!'],
    ['review','Ревью','Review','◎'],
    ['documentation','Документация','Documentation','▤'],
    ['waiting','Ожидание / лимит','Waiting / limit','◷'],
    ['owner-decision','Нужен ответ владельца','Owner input needed','?']
  ].map(([id,ru,en,glyph]) => Object.freeze({id,ru,en,glyph})));
  const byId = new Map(entries.map(entry => [entry.id,entry]));
  const neutral = Object.freeze({id:null,ru:'Нет подтверждённой деятельности',en:'No confirmed activity',glyph:'·'});
  const roleIds = Object.freeze({planner:'planning',analyst:'analysis',coder:'coding',architect:'architecture',tester:'testing',debugger:'debugging',reviewer:'review',documenter:'documentation', 'планировщик':'planning','аналитик':'analysis','код':'coding','архитектор':'architecture','тестировщик':'testing','отладчик':'debugging','ревью':'review','документация':'documentation'});
  const unitIds = Object.freeze({PLAN:'planning',ANALYSIS:'analysis',SEARCH:'analysis',IMPLEMENT:'coding',IMPL:'coding',CODE:'coding',ARCHITECTURE:'architecture',ARCH:'architecture',TEST:'testing',TESTING:'testing',FIX:'debugging',DEBUG:'debugging',DEBUGGING:'debugging',REVIEW:'review',POSTREVIEW:'review',DOCUMENTATION:'documentation',DOCS:'documentation'});
  const ownerKinds = new Set(['MONEY','ACCESS','PROD','DATA']);
  const delegatedKinds = new Set(['SCOPE','GO','CONFLICT','ARCH','CHECK','ALERT','GUARD']);
  const list = value => Array.isArray(value) ? value.filter(value => value && typeof value === 'object' && !Array.isArray(value)) : [];
  const nonempty = value => typeof value === 'string' && value.trim().length > 0;
  const laneId = (lane,index) => String(lane.n ?? lane.id ?? index);
  const result = (id,reason,source,text) => Object.freeze({id,reason,source,...(text ? {text} : {})});
  function label(id,language='ru') { return (byId.get(id) || neutral)[language === 'en' ? 'en' : 'ru']; }
  function currentActivity(lane) {
    // Explicit current phase wins over a broad role. Unknown explicit metadata stays unknown.
    const explicit = [lane.activity,lane.phase].filter(nonempty);
    const mapped = explicit.map(value => byId.has(value) && !['waiting','owner-decision'].includes(value) ? value : unitIds[value.toUpperCase()] || null);
    if (explicit.length) return mapped.every(id => id && id === mapped[0]) ? {id:mapped[0],field:'phase'} : {id:null,field:'phase'};
    if (nonempty(lane.task?.unit)) return {id:unitIds[lane.task.unit.toUpperCase()] || null,field:'task.unit'};
    const role = typeof lane.role === 'string' ? lane.role.toLowerCase().trim() : '';
    return {id:Object.hasOwn(roleIds,role) ? roleIds[role] : null,field:'role'};
  }
  function needsOwner(decision,policy) {
    if (decision.answered || decision.resolved === true || decision.closed === true) return false;
    if (!nonempty(decision.id) || !nonempty(decision.what)) return false;
    if (ownerKinds.has(decision.kind)) return true;
    if (decision.requiresOwner === false || decision.target === 'architect') return false;
    if (decision.requiresOwner === true) return true;
    const mode = policy?.mode ?? (policy?.enabled ? 'after-delay' : 'manual');
    const delegationActive = mode !== 'manual' && policy?.enabled !== false && !policy?.lastErrorCode;
    return !(decision.escalated && delegationActive && delegatedKinds.has(decision.kind));
  }
  function derive(snapshot) {
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return result(null,'missing-snapshot',null);
    if (snapshot.connected === false || snapshot.offline === true || snapshot.stale === true) return result(null,'unavailable-snapshot',null);
    const lanes = list(snapshot.lanes),decisions = list(snapshot.decisions).filter(decision => needsOwner(decision,snapshot.attentionPolicy));
    if (decisions.length) {
      const decision = decisions[0];
      return result('owner-decision','unanswered-owner-question','decision:'+String(decision.key || decision.project || '')+'/'+decision.id,decision.what.trim().slice(0,500));
    }
    const failed = lanes.filter(lane => ['error','failed','stuck'].includes(lane.state) || lane.power === 'down' || Boolean(lane.guard));
    if (failed.length) return result('debugging','current-error','lanes:'+failed.map(laneId).join(','));
    const limited = lanes.filter(lane => lane.state === 'provider-limit' || lane.state === 'cap');
    if (limited.length) return result('waiting',limited.some(lane => lane.state === 'provider-limit') ? 'current-provider-limit' : 'current-iteration-cap','lanes:'+limited.map(laneId).join(','));
    const active = lanes.filter(lane => lane.state === 'working');
    if (active.length) {
      const states = active.map(currentActivity),id = states[0].id;
      if (!id || states.some(state => state.id !== id)) return result(null,'unknown-or-mixed-current-work','lanes:'+active.map(laneId).join(','));
      return result(id,'current-work','lanes:'+active.map((lane,index) => laneId(lane,index)+':'+states[index].field).join(','));
    }
    const waiting = lanes.filter(lane => ['idle','pause','waiting','hold'].includes(lane.state));
    if (waiting.length) return result('waiting','current-wait','lanes:'+waiting.map(laneId).join(','));
    return result(null,'no-confirmed-current-activity',null);
  }
  globalThis.VabesActivity = Object.freeze({entries,neutral,label,derive});
})();
