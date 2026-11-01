// TODO(S1-07): move through @luna/i18n once it carries UI strings; RU-only for now.
import type { AssistantState, TaskStatus } from '@luna/contracts';

// Captions from the Luna UI v1 reference (design/luna-ui-v1/Main.dc.html, feat/ui-moon).
export const STATE_LABELS: Record<AssistantState, { title: string; hint: string }> = {
  idle: { title: 'Покой', hint: 'Готова к диалогу' },
  listening: { title: 'Слушаю', hint: 'Говорите — я внимательно слушаю' },
  thinking: { title: 'Думаю', hint: 'Ищу в ваших документах' },
  speaking: { title: 'Говорю', hint: 'Отвечаю с опорой на источник' },
  working: { title: 'Работаю', hint: 'Агент выполняет задачу в фоне' },
  awaiting_confirmation: { title: 'Жду вашего «да»', hint: 'Подтвердите действие — 60 секунд' },
  offline: { title: 'Не на связи', hint: 'Ядро недоступно — проверьте запуск' },
  limit_reached: { title: 'Лимит на сегодня', hint: 'Дневной лимит расходов достигнут' },
};

/** The mono line under the HUD (same reference). */
export const STATE_CODES: Record<AssistantState, string> = {
  idle: 'ОЖИДАНИЕ',
  listening: 'ПРИЁМ ГОЛОСА',
  thinking: 'ПОИСК ПО ЗНАНИЯМ',
  speaking: 'ОТВЕТ · ИСТОЧНИК НАЙДЕН',
  working: 'АГЕНТ В РАБОТЕ',
  awaiting_confirmation: 'НУЖНО ПОДТВЕРЖДЕНИЕ',
  offline: 'НЕТ СВЯЗИ С ЯДРОМ',
  limit_reached: 'ЛИМИТ ИСЧЕРПАН',
};

/**
 * «Покой» right after «Луна-старт», before the client has connected even once (Ч1-007: the owner
 * saw the alarming offline copy — "Не на связи, ядро недоступно, проверьте запуск" — during a
 * completely normal cold start and read it as broken). `ConnectionStatus` already distinguishes
 * this from a connection that was made and then lost ('connecting' vs 'offline',
 * core/client.ts) — STATE_LABELS.offline stays reserved for the real thing.
 */
export const WAKING_LABEL = { title: 'Луна просыпается…', hint: 'Ядро запускается — экран сам перейдёт в «Покой», когда будет готово.' };
export const WAKING_CODE = 'ЗАПУСК';

/**
 * How the owner's own lines are signed. The assistant's side is never a constant —
 * it comes from assistantName() (CLAUDE.md rule 9).
 */
export const OWNER_LABEL = 'Вы';
export const CITATIONS_LABEL = 'Источники:';
/** A reply the session cut short (TranscriptLine.incomplete). */
export const INCOMPLETE_MARK = '[прервано]';

/** A broker task's status in words (contracts/broker.ts TaskStatus). */
export const TASK_STATUS: Record<TaskStatus, string> = {
  queued: 'В очереди',
  running: 'Идёт работа',
  awaiting_confirmation: 'Ждёт решения',
  done: 'Готово',
  failed: 'Не удалось',
  cancelled: 'Отменена',
};

/** The icon row under each of Luna's replies (Ч1-004): copy · like · dislike · listen. */
export const MESSAGE_ACTIONS_LABELS = {
  copy: 'Скопировать',
  copied: 'Скопировано',
  like: 'Нравится',
  dislike: 'Не нравится',
  /** Off until the ElevenLabs voice (after 30.09): the browser's own voice would sound cheap on the demo. */
  listen: 'Прослушать',
  listenSoon: 'Скоро',
} as const;

/** Headings of the Разговор screen (S2-07). */
export const CONVERSATION_LABELS = {
  transcriptTitle: 'Разговор',
  /** Длинный блок-2 п.1: same word TASKS_LABELS.moreDetails uses (HistoryRow's own fold) — a
   * second copy, not a cross-screen import (see useNowTick's own comment on this convention). */
  moreDetails: 'подробнее',
  /** The red chip of a cut reply on screen (Conversation.dc.html v2); the copied text keeps INCOMPLETE_MARK. */
  incompleteChip: 'прервано',
  /** Ч2-034: Luna said she did something and no tool did it. */
  unconfirmedActionChip: 'действие не выполнено',
  voiceCard: 'ЛУНА · ГОЛОС',
  sourcesTitle: 'ИСТОЧНИКИ В ЭТОМ РАЗГОВОРЕ',
  sourcesNote: 'Собирается из цитат ответов',
  copyAll: 'Копировать разговор',
  copied: 'Скопировано',
  interrupt: 'Перебить',
  send: 'Отправить',
  inputPlaceholder: 'Спросите по вашим документам…',
  /** Один текстовый ход за раз (решение владельца 23.09): поле занято, пока не пришёл ответ. */
  sendBusy: 'Луна отвечает — поле откроется, когда ответ придёт',
  emptyTranscript: 'Разговор начнётся с первой реплики',
  permissionTitle: 'Нужно решение',
  allow: 'Разрешить',
  reject: 'Отклонить',
  autoRejectIn: (seconds: number) => `Автоматический отказ через ${seconds} с`,
  taskTitle: 'Задача',
  taskCost: (usd: number) => `$${usd.toFixed(2)}`,
  taskWaitingUnseen: 'Запрос пришёл до открытия экрана — здесь его не решить; без ответа ядро откажет само',
  /** A voice line the recognizer clearly mis-transcribed into a script the owner never spoke (Ч1-013):
   * honest about something being said, not about what — see voice-transcript-mask.ts. */
  voiceMisheard: '🎙 сказано голосом',
  sensors: 'Датчики',
  usage: 'Расход за день',
  slots: 'Слоты агентов',
  slotsOf: (busy: number, total: number) => `${busy} из ${total}`,
  hotkeys: 'Хоткеи',
} as const;

/** «Задачи» (feat/ui-tasks): the list row never repeats what the banner above it already says. */
export const TASKS_LABELS = {
  title: 'Поручения',
  tagline: 'Что делает Луна и её исполнители. Опасное — только после вашего «да».',
  empty: 'Поручений ещё не было',
  /** The row's own subtitle for a task waiting on a decision — the action and its target are only
   * in the banner (CONVERSATION_LABELS.permissionTitle above), not duplicated here (GO 26.09). */
  awaitingDecision: 'Ждёт вашего решения',
  /** Ч1-018: Tasks.dc.html's four board columns. */
  columns: { new: 'Новые', working: 'В работе', deciding: 'Ждёт решения', done: 'Готово' } as const,
  newTask: '+ Новое поручение',
  formTitle: 'Новое поручение',
  formWhat: 'Что сделать',
  formProject: 'Проект',
  formProjectHint: 'псевдоним папки из config/projects.json — только там Луна может работать',
  /** Not a picker: the coding agent is the one executor the core has (Ч1-018 inventory). */
  formExecutor: 'Исполнитель: Claude · код в проекте',
  formWhatEmpty: 'Напишите, что сделать',
  formProjectEmpty: 'Укажите проект',
  formSubmit: 'Поручить Луне',
  formCancel: 'Отмена',
  submitting: 'Отправляю…',
  submitFailed: (reason: string) => `Не получилось: ${reason}`,
  cancelTask: 'Отменить',
  cancelling: 'отменяю…',
  cancelFailed: (reason: string) => `не отменилось: ${reason}`,
  /** Ч1-025: why a task did not finish, in words for the owner (tasks-view-model.ts `failureReason`);
   * the core's raw English sits under «подробнее». */
  failure: {
    unknown: 'Поручение не выполнено. Подробности — в журнале',
    dailyLimit: 'Дневной лимит расходов исчерпан — поручение не запускалось',
    budget: 'Поручение остановлено: превышен бюджет на одно поручение',
    noKey: 'Нет ключа Anthropic или он не принят — проверьте в «Настройки → Ключи»',
    denied: 'Вы отказали в разрешении — поручение остановлено',
    timeout: 'Не уложилось по времени — поручение остановлено',
    unknownProject: 'Такого проекта нет в списке — проверьте название',
    restarted: 'Ядро перезапускалось, и поручение прервалось — запустите его снова',
    cancelled: 'Вы отменили поручение',
  } as const,
  moreDetails: 'подробнее',
} as const;

/** «Поручения» v2 (Ч1-031, Tasks.dc.html): the board / templates / history switch, templates, the history
 * of runs with their price, and the one list of everything waiting for the owner's «да» (Ч2-026). The
 * calendar tab is not here: nothing in the core feeds it (CLAUDE.md rule 7). */
export const TASKS_V2_LABELS = {
  views: { board: 'Доска', templates: 'Шаблоны', history: 'История', todos: 'Дела' } as const,
  viewsAria: 'Вид',
  /** Длинный блок п.3: «Дела» — errands recorded in conversation (contracts TodoItem), separate
   * from the board's own Поручения above. */
  todoGroups: { today: 'Сегодня', tomorrow: 'Завтра', later: 'Позже', done: 'Сделано' } as const,
  todosEmpty: 'Дел пока нет — скажите Луне «запиши на завтра: …», и дело появится здесь.',
  todoMarking: 'Отмечаю…',
  todoMarkFailed: (reason: string) => `Не вышло отметить: ${reason}`,
  templatesEmpty: 'Шаблонов пока нет. Завершённое поручение можно сохранить как шаблон — кнопка «В шаблон» на его карточке.',
  templatesHint: 'Шаблон — поручение, которое можно запускать снова одним нажатием.',
  run: 'Поручить',
  running: 'Запускаю…',
  delete: 'Удалить',
  deleting: 'Удаляю…',
  deleteConfirm: 'Удалить шаблон? Прошлые запуски останутся в истории.',
  deleteYes: 'Да, удалить',
  deleteNo: 'Не удалять',
  history: 'История',
  disabled: 'выключен',
  neverRun: 'ещё не запускалось',
  usedTimes: (n: number, word: string) => `${n} ${word}`,
  priceUnknown: 'цена пока неизвестна',
  priceTypical: (usd: string) => `обычно ≈ ${usd}`,
  lastRun: (when: string) => `последний запуск: ${when}`,
  /** Only drawn when the core's scheduler has really armed the template (`nextRunAt`). */
  nextRun: (when: string) => `следующий запуск: ${when}`,
  placeholdersTitle: 'Что подставить',
  runFormTitle: (name: string) => `Поручить: ${name}`,
  runFormDefault: (value: string) => `по умолчанию: ${value}`,
  runFormRequired: 'обязательно',
  runFormMissing: (name: string) => `Заполните «${name}»`,
  /** P1-8 of the canvas pass: the template's own words and its placeholders, edited (`task.templates.update`). */
  edit: 'Изменить',
  editTitle: (name: string) => `Шаблон: ${name}`,
  editName: 'Название',
  editTitleTemplate: 'Заголовок поручения',
  editInputField: (key: string) => (key === 'instructions' ? 'Что сделать' : key === 'project' ? 'Проект' : key),
  editPlaceholdersTitle: 'ПОДСТАНОВКИ',
  editPlaceholdersHint: 'В тексте выше пишите {{имя}} — при запуске Луна спросит, что подставить.',
  editPlaceholderName: 'имя',
  editPlaceholderDescription: 'что спросить',
  editPlaceholderDefault: 'по умолчанию (можно пусто)',
  editPlaceholderAdd: '+ Подстановка',
  editPlaceholderRemove: 'Убрать',
  editPlaceholderUnused: (name: string) => `{{${name}}} нигде в тексте не встречается`,
  editSave: 'Сохранить',
  editSaving: 'Сохраняю…',
  editSaveFailed: (reason: string) => `Не сохранилось: ${reason}`,
  editProblem: {
    name: 'Название — от 1 до 80 символов',
    title: 'Заголовок поручения не может быть пустым',
    placeholderName: 'Имя подстановки — буквы, цифры, _ и -, до 40 символов',
    duplicate: (name: string) => `Подстановка «${name}» объявлена дважды`,
    undeclared: (name: string) => `В тексте есть {{${name}}}, но такой подстановки нет — добавьте её ниже`,
    scheduleDefault: (names: string) => `У шаблона есть расписание — нужны значения по умолчанию: ${names}`,
  },
  historyEmpty: 'Запусков пока не было',
  historyOfTemplate: (name: string) => `История: ${name}`,
  historyAll: 'Показать всю историю',
  historyMore: 'Показать ещё',
  historyTotal: (shown: number, total: number) => `${shown} из ${total}`,
  loadFailed: (reason: string) => `Не получилось загрузить: ${reason}`,
  saveAsTemplate: 'В шаблон',
  savingTemplate: 'сохраняю…',
  templateSaved: 'сохранено в «Шаблоны»',
  templateSaveFailed: (reason: string) => `не сохранилось: ${reason}`,
  origin: { voice: 'голосом', text: 'текстом', screen: 'с экрана', schedule: 'по расписанию' } as const,
  runNo: (n: number) => `запуск №${n}`,
  pendingTitle: 'ЖДУТ ВАШЕГО «ДА»',
  pendingCount: (n: number) => `Ждут вашего «да»: ${n}`,
  pendingOf: (taskTitle: string) => `Поручение «${taskTitle}»`,
  pendingRemaining: (seconds: number) => `молчание ${seconds} с = отказ`,
  pendingDecideFailed: (reason: string) => `не получилось: ${reason}`,
  allow: 'Разрешить',
  deny: 'Отклонить',
  deciding: '…',
  kindCoding: 'КОД',

} as const;

/**
 * «Настройки» v2, этап 1 (Ч1-016, канон 60 Wiki/Эталон интерфейса v2/Settings.dc.html): структура —
 * разделы слева, как в холсте, но только три реальных раздела из пяти канона плюс место под
 * «Ключи». «Правила поведения» не рисуется вовсе — ядро не отдаёт правила как данные ни для чтения,
 * ни для записи (разбор в отчёте Ч1-016).
 */
export const SETTINGS_LABELS = {
  title: 'Настройки',
  tagline: 'Какая Луна, что ей можно и на чьих ключах она работает',
  tabIdentity: 'Личность',
  tabIdentityHint: 'обращение',
  tabPrivacy: 'Приватность и доступы',
  tabPrivacyHint: 'приватность и опасные действия',
  tabVoiceSystem: 'Голос и система',
  tabVoiceSystemHint: 'язык, статус, лимит',
  tabRules: 'Правила поведения',
  tabRulesHint: 'свои и зашитые',
  sectionPermissions: 'ОПАСНЫЕ ДЕЙСТВИЯ',
  permissionsHint: 'Для удаления, отправки, git push и оплаты — только «спросить» или «запрещено»: разрешить без вопроса для них нельзя, даже в обход экрана.',
  permissionAllow: 'Разрешить',
  permissionAsk: 'Спросить',
  permissionDeny: 'Запретить',
  permissionFloorNote: 'Минимум — «Спросить»',
  /** Ч1-029: the row used to show the bare key «shell» — a word nobody but a developer reads. */
  actionShell: 'Команды в терминале',
  actionGitPush: 'git push',
  actionDelete: 'Удаление',
  actionDeploy: 'Публикация (deploy)',
  actionPayment: 'Оплата',
  actionSendMessage: 'Отправка сообщений',
  actionCall: 'Звонок',
  actionFoldersList: 'Список файлов в Загрузках, на Рабочем столе, в Документах',
  actionCloseApp: 'Закрыть приложение или окно',
  actionMailDraft: 'Черновик письма (без отправки)',
  sectionMyRules: 'МОИ ПРАВИЛА · ОБЫЧНЫМИ СЛОВАМИ',
  sectionLockedRules: 'ЗАШИТО НАВСЕГДА · НЕ ОТКЛЮЧАЕТСЯ',
  ruleEmpty: 'Правило не может быть пустым',
  ruleTooLong: 'Не длиннее 160 символов',
  rulesTooMany: 'Больше 20 правил нельзя — удалите одно, чтобы добавить новое',
  rulesTooLongTotal: 'Правила суммарно достигли предела в 2000 символов',
  ruleAddPlaceholder: 'Новое правило, обычными словами',
  ruleAdd: 'Добавить',
  ruleDelete: 'Удалить',
  rulesCount: (count: number, total: number) => `${count} из 20 правил · ${total} из 2000 символов`,
  rulesEmpty: 'Правил пока нет — добавьте первое ниже.',
  lockedRulesHint: 'Эти правила действуют всегда — их нельзя выключить ни настройкой, ни просьбой в разговоре.',
  tabKeys: 'Ключи и исполнители',
  tabKeysHint: 'провайдеры',
  keysExecutorsNote: 'Исполнители (агенты) — отдельная часть этого раздела, не в этом этапе.',
  keysLoading: 'Читаю ключи…',
  keysUnreadable: 'Ответ ядра не распознан',
  keysStoreUnavailable: (reason: string) => `Хранилище ключей недоступно: ${reason} — ключ можно только проверить, не заменить и не удалить.`,
  keyTest: 'Проверить',
  keyTesting: 'Проверяю…',
  keyReplace: 'Заменить',
  keyReplacing: 'Сохраняю…',
  keyReplaceSave: 'Сохранить ключ',
  keyReplaceCancel: 'Отмена',
  keyReplacePlaceholder: 'Новый ключ',
  keyDelete: 'Удалить',
  keyDeleting: 'Удаляю…',
  keyDeleteConfirm: 'Точно удалить?',
  keyDeleteYes: 'Да, удалить',
  keyDeleteCancel: 'Отмена',
  keyMigrate: 'Перенести из .env',
  keyMigrating: 'Переношу…',
  keyNeverLeaves: 'Ключ целиком никогда не показывается — только последние 4 символа.',
  sectionIdentity: 'ЛИЧНОСТЬ',
  sectionVoice: 'ГОЛОС И ЯЗЫК',
  /** M-018/Ч2-038 `VoiceLayer0Status` (`packages/contracts/src/voice.ts`): слой 0 (локальное
   * распознавание команд и честный транскрипт — см. Ч2-036) выключен — причина по-русски мягче,
   * чем core's `LAYER0_OFF_RU` (та называет файлы и скрипты; тут — что это значит и что делать).
   * Бейдж на «Покое» — короче, `title`; в Настройках — `title` + `detail` целиком. */
  voiceLayer0Title: 'Голосовой слой 0 выключен',
  voiceLayer0Detail: (reason: string) => `Голосовой слой 0 выключен: ${reason}.`,
  /** `state: 'off'` без `reason` — ещё не проверялся, либо не собран (битый `commands.yaml`). */
  voiceLayer0Generic: 'причина пока не ясна',
  voiceLayer0UnknownWhat: 'Обычно это проходит само в первую минуту после запуска. Если нет — перезапустите Луну, не поможет — сообщите в поддержку.',
  /** Ч1-040 п.4 / ЧАТ 2 (07.10): `ping.knowledge.searchReady` — `false` пока модели поиска ещё
   * греются (значение из `/health` воркера, `warmed`), после фикса `fix/mac-warmup` (цель rc17).
   * Бейдж на «Покое» — только пока `false`; `true`/отсутствие поля — ничего (правило 7). */
  knowledgePrepTitle: 'Знания готовятся',
  knowledgePrepDetail: 'Модели поиска по документам ещё прогреваются — первые ответы по знаниям могут быть медленнее обычного.',
  /** no_token / bad_token: воркер отказал слою 0 в доступе. */
  voiceLayer0AuthReason: 'воркер не подтвердил доступ слою 0',
  voiceLayer0AuthWhat: 'Обычно помогает перезапуск Луны. Если не прошло — сообщите в поддержку.',
  /** protocol_mismatch: ядро и воркер разных версий. */
  voiceLayer0ProtocolReason: 'ядро и слой 0 разных версий',
  voiceLayer0ProtocolWhat: 'Нужно обновление — сообщите в поддержку.',
  /** no_model: нет модели Vosk. */
  voiceLayer0ModelReason: 'не нашлась модель распознавания речи',
  voiceLayer0ModelWhat: 'Сообщите в поддержку — модель нужно установить.',
  /** no_worker: воркер не отвечает. */
  voiceLayer0WorkerReason: 'слой 0 не достучался до воркера знаний',
  voiceLayer0WorkerWhat: 'Голос работает через облачную модель как обычно, но без локального распознавания ваших слов — если модель вас не поймёт на вашем языке, в разговоре может появиться чужой текст вместо «сказано голосом».',
  sectionSensors: 'ДАТЧИКИ · ЖИВЫЕ',
  address: 'Обращение',
  addressHint: 'Как Луна зовёт вас. Со следующего разговора или реплики.',
  addressRu: 'по-русски',
  addressEn: 'in English',
  addressEmpty: 'Обращение не может быть пустым',
  addressTooLong: 'Не длиннее 40 символов',
  nameEmpty: 'Имя не может быть пустым',
  nameTooLong: 'Не длиннее 40 символов',
  sectionPersonality: 'ЛИЧНОСТЬ · ГОЛОС И ХАРАКТЕР',
  assistantNameLabel: 'Имя ассистента',
  assistantNameHint: 'Как Луна называет себя. Со следующего разговора или реплики.',
  ownerNameLabel: 'Ваше имя',
  ownerNameHint: 'Как Луна упоминает вас в третьем лице (не форма обращения — та отдельно, ниже).',
  ownerAddressLabel: 'Как Луна обращается к вам (по-русски)',
  ownerAddressTy: 'ты',
  ownerAddressVy: 'вы',
  roleLabel: 'Роль',
  roleUniversal: 'Универсальный',
  roleSecretary: 'Секретарь',
  roleAnalyst: 'Аналитик',
  roleEngineer: 'Инженер',
  toneLabel: 'Тон',
  toneLow: 'формальный',
  toneHigh: 'тёплый',
  lengthLabel: 'Длина ответов',
  lengthLow: 'короче',
  lengthHigh: 'длиннее',
  humorLabel: 'Юмор',
  humorLow: 'без юмора',
  humorHigh: 'больше юмора',
  initiativeLabel: 'Инициатива',
  initiativeLow: 'только по просьбе',
  initiativeHigh: 'может предложить сама',
  /** P1-1 of the canvas pass, screen part: the form gets the fresh-install values; saving is still «Сохранить». */
  personalityReset: 'Сбросить к стандарту',
  personalityNextTurn: 'Личность меняется со следующего текстового вопроса сразу; для голоса — со следующего разговора.',
  /** P1-1 карты v2.9 (ЧАТ 2, `persona.preview`): a real sample, not the static `PersonalityExample`
   * illustration above — a button, never auto-fired on a slider move (costs a few cents each time). */
  previewButton: 'Показать образец',
  previewBusy: 'Спрашиваю…',
  previewTitle: 'Ответ Луны на эти настройки',
  previewAgain: 'Ещё раз',
  /** `feat/persona-preview-guard` (ЧАТ 2): the real cost of that one sample, from the response. */
  previewCost: (usd: string) => `≈ ${usd} за образец`,
  voiceActiveBanner: 'Разговор сейчас идёт — изменения здесь войдут в силу со следующего голосового разговора.',
  restartConversation: 'Перезапустить разговор',
  save: 'Сохранить',
  saving: 'Сохраняю…',
  saved: 'Сохранено',
  /** P1-2 of the canvas pass: the canon's «Изменения сохраняются сразу» is true only for switches here. */
  saveRule: 'Переключатели сохраняются сразу. Поля, правила и ползунки — кнопкой «Сохранить».',
  unsaved: 'не сохранено',
  /** Открытый пункт Ч1-034 («осталось»): длинный путь Tab до первого поля вкладки — пять-шесть
   * кнопок рейки, потом столько же вкладок. Тот же приём, что у ScreenShell's «Перейти к
   * содержимому» (P1-6), но локально для этого экрана — к открытой вкладке, а не ко всему `main`. */
  skipTabs: 'Перейти к содержимому вкладки',
  lang: 'Язык',
  langHint: 'Язык разговора, если его не выбрали явно. Со следующего разговора.',
  langRu: 'RU',
  langEn: 'EN',
  loading: 'Читаю настройки…',
  offline: 'Ядро не в сети — настройки недоступны',
  unreadable: 'Ответ ядра не распознан',
  sensorCore: 'Ядро',
  sensorWorker: 'Воркер знаний',
  sensorWarmup: 'Модели знаний',
  sensorUsage: 'Расход сегодня',
  coreOnline: (state: string) => `в сети · ${state}`,
  coreConnecting: 'подключаюсь…',
  coreOffline: 'не в сети',
  coreHint: (version: string, uptime: string) => `версия ${version} · работает ${uptime}`,
  noData: 'нет данных',
  workerNotConfigured: 'не настроен',
  workerUp: 'отвечает',
  workerDown: 'не отвечает',
  warmupPending: 'ещё не прогреты',
  warmupDone: 'прогреты',
  warmupReduced: 'упрощённый режим поиска',
  warmupFailed: 'прогрев не удался',
  warmupAt: (time: string) => `в ${time}`,
  warmupNoPacks: 'не нужны — паков нет',
  warmupNoPacksHint: 'загрузятся на первом вопросе после первого пака',
  warmupWorkerDown: 'воркер не ответил',
  usagePercent: (percent: number) => `${percent}% дневного лимита`,
  usageOver: 'дневной лимит исчерпан',
  limit: 'Дневной лимит, $',
  limitHint: 'При исчерпании голос и текст отказывают до полуночи. Меняется сразу.',
  limitNotANumber: 'Нужно число, например 5 или 2,5',
  limitOutOfRange: 'От 0,5 до 100 долларов',
  sectionPrivacy: 'ПРИВАТНОСТЬ',
  privacyTitle: 'Приватный режим',
  privacyHint: 'Микрофон и облако выключены; текст отвечает только локальным поиском по документам, без модели.',
  privacyOn: 'Вкл',
  privacyOff: 'Выкл',
  /** Длинный блок-2 п.3 (ядро ЧАТ 2, `feat/deepseek`): off by default, disabled with a reason when
   * there is no key — same discipline as PrivacySegment, never a toggle that silently does nothing. */
  sectionDeepseek: 'DEEPSEEK',
  deepseekTitle: 'DeepSeek для общих вопросов',
  deepseekOn: 'Вкл',
  deepseekOff: 'Выкл',
  deepseekNoKey: 'нет ключа',
  deepseekHint: 'Только вопросы без ваших документов, памяти и файлов; приватный режим — никогда; при сбое отвечает Claude Haiku.',
} as const;

/** «Расходы» (Ч1-009): only a display — the limit itself is changed in «Настройки» (ЧАТ 2). */
export const USAGE_LABELS = {
  title: 'Расходы',
  tagline: 'Расход сегодня по счётчику ядра',
  sectionTitle: 'СЕГОДНЯ',
  offline: 'Ядро не в сети — расходы недоступны',
  loading: 'Читаю расходы…',
  absent: 'Счётчик расходов недоступен на этой сборке ядра',
  ofLimit: (limit: string) => `из ${limit} лимита`,
  /** Ч1-022: the reference's «ПО ПРОВАЙДЕРАМ И МОДЕЛЯМ» card, on what the meter really keeps — a
   * dollar amount per module, no units and no provider (UsageMeter.today().byModule). */
  modulesTitle: 'ПО МОДУЛЯМ · СЕГОДНЯ',
  /** Ч1-032 (Usage.dc.html v2). The history is what the core has not kept yet (Ч2-028: usage.history) —
   * until it arrives the cards say so instead of drawing a demo month. */
  tagline2: 'Куда ушёл каждый доллар — по модулям и поручениям',
  monthTitle: 'МЕСЯЦ',
  forecastTitle: 'ПРОГНОЗ НА МЕСЯЦ',
  historyPending: 'история копится с сегодняшнего дня',
  monthSince: (from: string) => `записано с ${from}`,
  monthWhole: 'с начала месяца',
  providersTitle: 'ПО ПРОВАЙДЕРАМ · СЕГОДНЯ',
  forecastBasis: (days: number) => `по темпу последних ${days} дн.`,
  forecastNeedsDays: 'нужно хотя бы 3 дня истории',
  chartTitle: 'ПО ДНЯМ',
  chartEmpty: 'График появится, когда в истории будет хотя бы два дня',
  chartAria: 'Расход по дням',
  /** Длинный блок п.5: a softer warning than `STATE_LABELS.limit_reached` (voice/text do not
   * refuse yet at 80% — only at 100%, limit_reached) — a heads-up, not a refusal notice. */
  approachingLimitTitle: 'Близко к дневному лимиту',
  approachingLimitHint: (percent: number) => `Использовано ${percent}% дневного лимита — голос и текст пока отвечают как обычно.`,
  topTasksTitle: 'ДОРОЖЕ ВСЕГО · ПОРУЧЕНИЯ',
  topTasksEmpty: 'Платных поручений пока не было',
  limitsTitle: 'ЛИМИТЫ',
  limitDay: 'В день',
  limitChange: 'Изменить — в Настройках',
  ringAria: (percent: number) => `Сегодня ${Math.round(percent)}% дневного лимита`,
  /** P1-9 карты v2.9 (ЧАТ 2, `usage.local`): count of answers, never a dollar figure — there is no
   * honest price for a local answer and ЧАТ 2 did not invent one. */
  localSavingsTitle: 'СЭКОНОМЛЕНО ЛОКАЛЬНО',
  localSavingsCount: (n: number) => `${n} ${plural3(n, 'ответ', 'ответа', 'ответов')} без облака — за этот месяц`,
  /** P1-9 карты v2.9 (ЧАТ 2, `usage.csv`). */
  exportCsv: 'Скачать CSV',
  exportBusy: 'Готовлю…',
  exportDone: (path: string) => `Готово: ${path}`,
} as const;

/** `UsageEvent.module` → a human name; an unknown key is shown as itself, never dropped. */
export const USAGE_MODULE_LABELS: Record<string, string> = {
  voice: 'Голос',
  tts: 'Озвучка',
  llm: 'Ответы',
  call: 'Звонки',
  ingest: 'Обучение',
  intent: 'Распознавание команд',
  search: 'Поиск в интернете',
  presearch: 'Предпоиск по документам',
  deepseek: 'DeepSeek',
  persona_preview: 'Образец личности',
};

/**
 * «Знания» v2, этап 1 (Ч1-015, канон 60 Wiki/Эталон интерфейса v2/Knowledge.dc.html): библиотека —
 * древо/таблица по всем пакам сразу, карточка документа. Тексты — из эталона, где только даёт ядро;
 * где не даёт — честная подпись вместо выдуманной (CLAUDE.md правило 7). Даты документа, «обновлено
 * сегодня», счётчик ссылок, здоровье базы, папки-наблюдатели и действия (обучить/переместить/
 * корзина/открыть файл) — этап 2, ядро пока не отдаёт нужных данных (разбор — в отчёте Ч1-015).
 */
export const KNOWLEDGE_LABELS = {
  title: 'Знания',
  tagline: 'Библиотека Луны: всё, по чему она отвечает — с файлом и страницей',
  loading: 'Читаю паки…',
  offline: 'Ядро не в сети — знания недоступны',
  empty: 'Знаний пока нет',
  workerDown: 'Воркер знаний не отвечает',
  workerFailed: 'Воркер знаний вернул ошибку',
  notImplemented: 'Ядро пока не умеет отвечать на этот запрос',
  unreadable: 'Ответ ядра не распознан',
  searchPlaceholder: 'Найти документ по названию',
  statDocs: 'ДОКУМЕНТОВ',
  statChunks: 'ФРАГМЕНТОВ',
  /** Описывает механизм (поиск правда локальный, без сети), не измеренное время — в эталоне тут
   * «поиск ≈ 1 с, локально», но конкретную цифру латентности никто не замерял (отклонение, см. отчёт). */
  statChunksNote: 'поиск локально, без интернета',
  coverageNone: '—',
  coveragePage: (page: number) => `с. ${page}`,
  coveragePages: (from: number, to: number) => `с. ${from}–${to}`,
  coverageAtLeast: (clock: string) => `не короче ${clock}`,
  viewTree: 'Древо',
  viewTable: 'Таблица',
  viewTopicMap: 'Карта тем · этап 3',
  sortName: 'А–Я',
  sortChunks: 'Фрагменты',
  sortDate: 'По дате',
  filterPackAll: 'Пак: все',
  filterTypeAll: 'Тип: все',
  filterStatusAll: 'Статус: все',
  treeTitle: 'ДРЕВО ЗНАНИЙ',
  tableDoc: 'ДОКУМЕНТ',
  tablePack: 'ПАК',
  tableType: 'ТИП',
  tableLang: 'ЯЗЫК',
  tablePages: 'СТР.',
  tableFrag: 'ФРАГМ.',
  /** Ч1-021: «изменён», не «обновлён» из эталона — это mtime файла на момент индексации (Ч2-018),
   * а не момент, когда Луна что-то перечитала. */
  tableModified: 'ИЗМЕНЁН',
  tableStatus: 'СОСТОЯНИЕ',
  cardAdded: (date: string) => `добавлен ${date}`,
  cardModified: (date: string) => `изменён ${date}`,
  cardFragmentsTitle: 'ФРАГМЕНТЫ',
  /** Ч1-021: настоящий список фрагментов документа (knowledge.sourceFragments), не поиск по названию. */
  fragmentsCount: (shown: number, total: number) => (shown < total ? `показаны первые ${shown} из ${total} · по порядку чтения` : `${total} · по порядку чтения`),
  fragmentsNone: 'у документа пока нет фрагментов',
  fragmentsLoading: 'Читаю фрагменты…',
  openFile: 'Открыть файл',
  opening: 'открываю…',
  opened: 'открыт в программе по умолчанию',
  openFailed: (reason: string) => `не открылся: ${reason}`,
  treeEmpty: 'Нет документов по текущим фильтрам',
  tableEmpty: 'Нет документов по текущим фильтрам',
  noDocSelected: 'Выберите документ слева',
  footNote: 'КАРТА ТЕМ И ЭКЗАМЕН — ЭТАП 3',

  // ── Ч1-030: «Знания» этап 2, продолжение (ядро Ч2-027) ──────────────────────────────────────
  /** A PDF's real page count when the strip knows only some pages had text (a scan, blank pages). */
  pagesWithText: (total: string, withText: number) => `${total} · текст есть на ${withText}`,
  /** The same file already in the pack (sha256): listed and marked, not read again, not counted. */
  duplicateStatus: 'дубль — повторно не читался',
  duplicateTag: 'дубль',
  duplicateOfUnknown: 'другой документ пака',
  duplicateNote: (title: string) => `Тот же файл уже есть в паке: «${title}». Этот экземпляр показан, но не индексируется и в счёт документов не входит.`,
  /** «Где ссылалась» — the citation journal (knowledge.citations, 90 days). */
  tableCited: 'ССЫЛОК',
  citedTitle: 'ГДЕ ССЫЛАЛАСЬ',
  citedCount: (n: number, word: string) => `${n} ${word} за 90 дней`,
  citedNone: 'За 90 дней ни один ответ не ссылался на этот документ',
  citedLoading: 'Читаю журнал ссылок…',
  citedAnswers: ['ответ', 'ответа', 'ответов'] as const,
  citedRecentOf: (shown: number, total: number) => `последние ${shown} из ${total}`,
  /** «Спросить только этот документ»: the core's scoped search (knowledge.search {sourceIds}) — it returns
   * the passages found, not a composed answer; the caption says so rather than dress it up as one. */
  askTitle: 'ПОИСК ТОЛЬКО В ЭТОМ ДОКУМЕНТЕ',
  askPlaceholder: 'Что найти в этом документе?',
  askButton: 'Найти',
  askBusy: 'ищу…',
  askNote: 'Показываю найденные места, без пересказа. Правки владельца в этом поиске не участвуют.',
  askNone: 'В этом документе ничего подходящего не нашлось',
  askFailed: (reason: string) => `поиск не удался: ${reason}`,
  askHits: (n: number) => `найдено мест: ${n}`,
  /** An upload is a task of kind «ingest» (Ч2-027): its progress and stage, on the screen it belongs to. */
  ingestTitle: 'ЗАГРУЗКА',
  ingestDone: 'готово',
  ingestFailed: 'не удалась',
  ingestQueued: 'в очереди',
  ingestPercent: (p: number) => `${p}%`,
} as const;

export const MEMORY_CATEGORY_LABELS: Record<string, string> = {
  preference: 'Предпочтения',
  person: 'Люди',
  agreement: 'Договорённости',
  project: 'Проекты',
  other: 'Другое',
};

export const MEMORY_ORIGIN_LABELS: Record<string, string> = {
  voice: 'сказано голосом',
  text: 'набрано в разговоре',
  screen: 'добавлено на экране',
};

export const JOURNAL_KIND_LABELS: Record<string, string> = {
  action: 'Действие',
  refusal: 'Отказ',
  memory: 'Память',
  privacy: 'Приват',
  /** Длинный блок п.4 / contracts (ЧАТ 2, `feat/mail-wishes`): record_wish — «Пока не умею X». */
  wish: 'Пожелание',
};

export const MEMORY_LABELS = {
  title: 'Память и журнал',
  tagline: 'Что Луна помнит о вас — и что она сделала. Всё видно, всё можно поправить.',
  loading: 'Читаю память…',
  offline: 'Ядро не в сети — память недоступна',
  unreadable: 'Ответ ядра не распознан',
  memoryToggle: 'Память',
  askFirstToggle: 'Спрашивать, прежде чем запомнить',
  memoryCountTitle: (count: number) => `ЧТО ЛУНА ПОМНИТ О ВАС · ${count}`,
  categoryAll: 'Всё',
  empty: 'Записей пока нет',
  /** Длинный блок-2 п.5: записи есть, но ни одна не подошла под поиск/фильтр — не то же самое, что «пусто». */
  noMatches: 'По запросу ничего не нашлось',
  searchPlaceholder: 'Найти в памяти',
  pendingBadge: 'ждёт подтверждения',
  confirmYes: 'Да, запомнить',
  confirmNo: 'Нет',
  edit: 'Изменить',
  save: 'Сохранить',
  cancel: 'Отмена',
  forget: 'Забыть',
  /** Длинный блок-2 п.5: удаление одной записи получает тот же шаг подтверждения, что уже был у «Забыть всё». */
  forgetConfirmTitle: 'Забыть эту запись?',
  forgetConfirmBody: 'Запись будет удалена. Это нельзя отменить.',
  forgetConfirmYes: 'Да, забыть',
  forgetConfirmCancel: 'Отмена',
  storedNote: 'Память хранится на этом компьютере. Сказали «забудь» — Луна удаляет запись и больше её не использует.',
  forgetAll: 'Забыть всё',
  forgetAllConfirmTitle: 'Забыть всё?',
  forgetAllConfirmBody: 'Будут удалены все записи памяти и весь журнал. Это нельзя отменить.',
  forgetAllConfirmYes: 'Да, забыть всё',
  forgetAllConfirmCancel: 'Отмена',
  journalTitle: (day: string) => `ЖУРНАЛ · ${day}`,
  journalLoading: 'Читаю журнал…',
  journalEmpty: 'За этот день записей нет',
  journalFilterAll: 'Всё',
  journalPrevDay: 'Прошлый день',
  journalNextDay: 'Следующий день',
  journalNoOlderDays: 'Журналов до этого дня нет',
  actionError: (message: string) => `Не получилось: ${message}`,
} as const;

/**
 * Ч2-023: knowledge search in reduced mode — a model did not fit in memory and the worker runs it on
 * the CPU or without it (worker/luna_worker/index/degrade.py). The same words Луна uses
 * (packages/core/src/search-mode.ts), shown on «Знания» and in the «Настройки» sensors.
 */
export const SEARCH_REDUCED_LABELS = {
  line: 'Поиск работает в упрощённом режиме',
  why: 'не хватило памяти',
  bgeOff: 'смысловой поиск выключен — ищу только по словам',
  bgeCpu: 'смысловой поиск на процессоре — медленнее',
  rerankerOff: 'без уточняющей сортировки — порядок найденного менее точный',
  rerankerCpu: 'уточняющая сортировка на процессоре — медленнее',
} as const;

/** Russian plural: 1 дубль, 2 дубля, 5 дублей (11–14 are «many»). Seen live: «2 дублей». */
function plural3(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

/** «Знания» → «Добавить документы» (Ч1-035, ядро Ч2-032): a folder the owner drops files into, and one
 * button that teaches Luna what is in it. The path is shown as the core gave it; the result is counters,
 * never file names (the core does not send them). */
export const KNOWLEDGE_INBOX_LABELS = {
  barTitle: 'ПАПКА ДЛЯ ДОКУМЕНТОВ',
  open: 'Открыть папку для документов',
  opening: 'открываю…',
  opened: 'папка открыта',
  teach: 'Обучить Луну',
  teaching: 'запускаю…',
  packLabel: 'В пак',
  emptyTitle: 'Положите файлы в папку и нажмите «Обучить»',
  emptyHint: 'Луна прочитает документы, найдёт в них ответы и будет называть файл и страницу.',
  pathLabel: 'Папка',
  newPackName: 'Мои документы',
  creatingPack: 'создаю пак «Мои документы»…',
  noNewFiles: 'Новых файлов нет — положите их в папку и нажмите «Обучить» ещё раз',
  found: (n: number) => `Найдено новых файлов: ${n}`,
  skipped: (parts: string) => `Пропущено: ${parts}`,
  skippedDuplicate: (n: number) => `${n} ${plural3(n, 'дубль', 'дубля', 'дублей')}`,
  skippedUnsupported: (n: number) => `${n} ${plural3(n, 'файл', 'файла', 'файлов')} неподдерживаемого типа`,
  skippedUnreadable: (n: number) => `${n} ${plural3(n, 'нечитаемый файл', 'нечитаемых файла', 'нечитаемых файлов')}`,
  openFailed: (reason: string) => `Не получилось открыть папку: ${reason}`,
  teachFailed: (reason: string) => `Не получилось запустить обучение: ${reason}`,
} as const;


/** «Голос и система» → «Микрофон» (Ч1-033): which input Luna listens to. The choice is the browser profile's
 * (localStorage `luna.mic.preferred`, audio/micInput.ts) — a machine has its own devices — and applies
 * from the next conversation. Classes are guessed from the device NAME (the web gives nothing else), so a
 * label is a hint, never a promise. */
export const MIC_SETTINGS_LABELS = {
  caption: 'МИКРОФОН',
  hint: 'Какой микрофон слушает Луна. Выбор запоминается на этом компьютере и применяется со следующего разговора.',
  auto: 'Выбирать автоматически',
  autoNote: (pick: string | null) => (pick ? `Сейчас — встроенный: ${pick}` : 'Встроенного микрофона не нашла — выберет браузер'),
  unnamed: 'Микрофон без названия',
  classBuiltIn: 'встроенный',
  classContinuity: 'iPhone/iPad рядом',
  classVirtual: 'виртуальный',
  warnContinuity: 'Это микрофон телефона или планшета неподалёку: он часто далеко от вас или молчит.',
  warnVirtual: 'Виртуальный вход: он молчит, пока им не управляет другая программа.',
  none: 'Микрофонов не найдено',
  unsupported: 'Этот браузер не показывает список микрофонов',
  labelsHidden: 'Браузер скрывает названия, пока не разрешён доступ к микрофону.',
  showNames: 'Показать названия',
  showing: 'Спрашиваю разрешение…',
  chosenMissing: 'Выбранный микрофон сейчас не подключён — Луна возьмёт встроенный.',
  detectedByName: 'Тип определён по названию устройства — это подсказка, не гарантия.',
  loading: 'Ищу микрофоны…',
  saved: 'Запомнила — со следующего разговора',
} as const;
