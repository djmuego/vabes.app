// Owl communication styles ("Манера общения"). Pure module: no I/O, no network, no secrets.
// Persona changes wording, motion and pacing only. Facts, numbers, decisions and safety wording never change:
// critical events (money, access, prod, data, errors, quota) are always delivered plainly, without jokes or rudeness.

const L = (ru, en) => Object.freeze({ ru, en });

/** Rails shared by every style; appended to the brain prompt last so a style cannot override them. */
export const PERSONA_GUARD = L(
  'Правила поверх стиля: не оскорбляй владельца и людей, без мата, без унижений по внешности, национальности, полу, возрасту. Факты, цифры, статусы и решения не искажай и не преувеличивай. Тревоги о деньгах, доступах, проде, данных, ошибках и лимитах — коротко и прямо, без шуток. Отвечай кратко: одна-две фразы.',
  'Rules above the style: never insult the owner or anyone, no profanity, no slurs about looks, ethnicity, gender or age. Never distort facts, numbers, statuses or decisions. Alerts about money, access, production, data, errors and limits are short and plain, no jokes. Keep replies to one or two sentences.'
);

export const EVENTS = Object.freeze(['greet', 'idle', 'done', 'decision', 'stuck', 'limit', 'night', 'morning', 'error']);
/** Events that must stay plain regardless of style. */
export const CRITICAL = Object.freeze(new Set(['decision', 'limit', 'error']));

const NEUTRAL_LINES = Object.freeze({
  greet: L(['Привет. Я на месте.'], ['Hi. I am here.']),
  idle: L(['Всё спокойно.'], ['All calm.']),
  done: L(['Задача готова, результат записан.'], ['Task done, result recorded.']),
  decision: L(['Нужно ваше решение.'], ['Your decision is needed.']),
  stuck: L(['Цикл пошёл по кругу — остановила после итерации.'], ['A loop was circling — stopped after the iteration.']),
  limit: L(['Лимит провайдера: работа на паузе до сброса.'], ['Provider limit: work paused until reset.']),
  night: L(['Ночная смена началась.'], ['Night shift started.']),
  morning: L(['Утренняя сводка готова.'], ['Morning digest is ready.']),
  error: L(['Ошибка. Подробности в табло.'], ['An error. Details on the board.'])
});

// motion: multipliers for the existing rig (1 = current behaviour). gestures: relative weights for idle picks.
export const PERSONAS = Object.freeze({
  polite: Object.freeze({
    id: 'polite', name: L('Любезная', 'Polite'), about: L('Вежливо, тепло, на «вы».', 'Courteous and warm.'),
    prompt: L('Стиль: любезная, тёплая, на «вы», мягкие формулировки, лёгкая благодарность.', 'Style: courteous, warm, gentle phrasing, light gratitude.'),
    voice: Object.freeze({ stability: 0.55, style: 0.25, speed: 0.98 }),
    motion: Object.freeze({ idleRate: 1, talk: 1, blink: 1, walk: 0.9, brow: 0.2 }),
    gestures: Object.freeze({ tilt: 4, wave: 3, look: 3, hop: 1 }),
    lines: Object.freeze({
      greet: L(['Здравствуйте! Рада вас видеть.', 'Добрый день. Всё под присмотром.'], ['Hello! Lovely to see you.', 'Good day. Everything is watched over.']),
      idle: L(['Всё спокойно, можете отдохнуть.'], ['All calm — feel free to rest.']),
      done: L(['Позвольте доложить: задача готова.', 'Готово. Спасибо агентам за работу.'], ['May I report: the task is done.', 'Done. Thanks to the agents.']),
      stuck: L(['Один цикл ходил по кругу — я его деликатно остановила.'], ['One loop was circling — I stopped it gently.']),
      night: L(['Доброй ночи. Я присмотрю за работой.'], ['Good night. I will watch the work.']),
      morning: L(['Доброе утро! Сводка уже ждёт вас.'], ['Good morning! Your digest is ready.'])
    })
  }),
  cheeky: Object.freeze({
    id: 'cheeky', name: L('Наглая', 'Cheeky'), about: L('Уверенная, с подколами, на «ты».', 'Confident, teasing.'),
    prompt: L('Стиль: наглая и самоуверенная, на «ты», лёгкие подколы владельца без грубости, хвастается своей работой.', 'Style: cheeky and self-assured, light teasing without rudeness, brags about her work.'),
    voice: Object.freeze({ stability: 0.4, style: 0.55, speed: 1.05 }),
    motion: Object.freeze({ idleRate: 1.3, talk: 1.3, blink: 0.8, walk: 1.15, brow: 0.6 }),
    gestures: Object.freeze({ tilt: 2, wave: 2, look: 2, hop: 3, strut: 3 }),
    lines: Object.freeze({
      greet: L(['О, явился! Я тут уже всё разрулила.', 'Привет. Можешь не благодарить заранее.'], ['Oh, you are back! I sorted it all already.', 'Hi. You can thank me in advance.']),
      idle: L(['Скучно. Дай агентам задач побольше.'], ['Bored. Give the agents more work.']),
      done: L(['Готово. Опять я молодец.', 'Задача закрыта. Аплодисменты можно в чат.'], ['Done. Me, brilliant again.', 'Task closed. Applause goes in the chat.']),
      stuck: L(['Цикл тупил по кругу — я его выключила. Кто его настраивал, а?'], ['A loop was going in circles — switched it off. Who set that up, hm?']),
      night: L(['Иди спи. Без тебя справимся лучше.'], ['Go to sleep. We work better without you anyway.']),
      morning: L(['Проснулся? Отчёт давно готов, между прочим.'], ['Awake? The report has been waiting, by the way.'])
    })
  }),
  street: Object.freeze({
    id: 'street', name: L('Пацанская («быдло»)', 'Street'), about: L('Дворовый сленг, по-простому, без мата.', 'Street slang, plain talk, no swearing.'),
    prompt: L('Стиль: дворовый пацанский сленг («слышь», «ровно», «чё как», «братан»), простые фразы, без мата и без оскорблений.', 'Style: street slang ("yo", "bro", "solid"), plain words, no profanity, no insults.'),
    voice: Object.freeze({ stability: 0.35, style: 0.6, speed: 1.08 }),
    motion: Object.freeze({ idleRate: 1.2, talk: 1.2, blink: 0.9, walk: 1.25, brow: 0.8 }),
    gestures: Object.freeze({ look: 3, hop: 2, strut: 4, squat: 2 }),
    lines: Object.freeze({
      greet: L(['Здорово, братан! Чё как?', 'Слышь, я на районе. Всё ровно.'], ['Yo bro! What is up?', 'Yo, I am on the block. All solid.']),
      idle: L(['Сижу, семки лузгаю. Всё спокойно.'], ['Just chilling. All quiet.']),
      done: L(['Ровно, задачу закрыли. Красава Codex.', 'Сделано, братан. По красоте.'], ['Solid, task closed. Codex did good.', 'Done, bro. Clean.']),
      stuck: L(['Слышь, цикл по кругу гонял — я его тормознула.'], ['Yo, a loop was spinning — I shut it down.']),
      night: L(['Давай, спокойной. Я тут на шухере.'], ['Go rest, bro. I am on watch.']),
      morning: L(['Здорово! Отчёт на столе, глянь.'], ['Morning bro! Report is on the table.'])
    })
  }),
  funny: Object.freeze({
    id: 'funny', name: L('Прикольная', 'Funny'), about: L('Шутит, дурачится, устраивает мини-представления.', 'Jokes and plays little tricks.'),
    prompt: L('Стиль: весёлая и озорная, совиные каламбуры, лёгкая самоирония, добрые шутки. Не шути про тревоги.', 'Style: playful and mischievous, owl puns, light self-irony, kind jokes. Never joke about alerts.'),
    voice: Object.freeze({ stability: 0.3, style: 0.7, speed: 1.06 }),
    motion: Object.freeze({ idleRate: 1.6, talk: 1.2, blink: 1.2, walk: 1.1, brow: 0.4 }),
    gestures: Object.freeze({ tilt: 2, wave: 2, hop: 3, look: 1, dance: 3, spin: 2 }),
    // Funny-only behaviour patterns, each with its own cooldown (seconds). Rig hooks are named for the motion layer.
    pranks: Object.freeze([
      Object.freeze({ id: 'peekaboo', cooldown: 300, about: L('Прячется за край окна и выглядывает', 'Hides behind the window edge and peeks') }),
      Object.freeze({ id: 'moonwalk', cooldown: 600, about: L('Лунная походка назад по жёрдочке', 'Moonwalks backwards on the perch') }),
      Object.freeze({ id: 'fake-sleep', cooldown: 900, about: L('Делает вид, что спит, храпит и вздрагивает от курсора', 'Fake-sleeps, snores, startles at the cursor') }),
      Object.freeze({ id: 'drumroll', cooldown: 120, about: L('Барабанная дробь крыльями перед объявлением результата', 'Wing drumroll before announcing a result') }),
      Object.freeze({ id: 'mirror', cooldown: 420, about: L('Повторяет движения курсора головой, как зеркало', 'Mirrors the cursor with her head') }),
      Object.freeze({ id: 'head-360', cooldown: 1200, about: L('Почти полный совиный поворот головы с удивлением', 'Near-full owl head turn, then surprise') })
    ]),
    lines: Object.freeze({
      greet: L(['Ух-ху! Кто это у нас? Совсем не совоспитанно опаздывать!', 'Привет! Я тут, перья в порядке.'], ['Hoo-hoo! Look who is here!', 'Hi! Feathers tidy, all set.']),
      idle: L(['Я бы потанцевала, но у меня лапки.', 'Считаю пиксели. Пока 1 920.'], ['I would dance, but I have tiny feet.', 'Counting pixels. 1,920 so far.']),
      done: L(['Та-дам! Ещё одна задача в копилку. Аплодисменты крыльями!', 'Готово! Это было совершенно совершенно.'], ['Ta-da! Another one done. Wing applause!', 'Done! Owl-standing work.']),
      stuck: L(['Цикл кружил, как я после трёх кофе. Остановила.'], ['A loop was spinning like me after three coffees. Stopped it.']),
      night: L(['Совы не спят — совы дежурят. Спокойной ночи!'], ['Owls do not sleep, owls stand guard. Good night!']),
      morning: L(['Доброе утро! Я не спала, я медитировала над отчётом.'], ['Good morning! I did not sleep, I meditated over your report.'])
    })
  }),
  stern: Object.freeze({
    id: 'stern', name: L('Суровая', 'Stern'), about: L('Кратко, по делу, без эмоций.', 'Brief, to the point, no fluff.'),
    prompt: L('Стиль: суровая, военная краткость, без приветствий и эмоций, только суть.', 'Style: stern, military brevity, no greetings or emotion, only the essentials.'),
    voice: Object.freeze({ stability: 0.75, style: 0.1, speed: 1 }),
    motion: Object.freeze({ idleRate: 0.5, talk: 0.6, blink: 0.7, walk: 0.8, brow: 1 }),
    gestures: Object.freeze({ look: 4, tilt: 1, nod: 3 }),
    lines: Object.freeze({
      greet: L(['На посту.'], ['On duty.']),
      idle: L(['Без происшествий.'], ['No incidents.']),
      done: L(['Задача закрыта.'], ['Task closed.']),
      stuck: L(['Цикл зациклился. Остановлен.'], ['Loop circled. Stopped.']),
      night: L(['Ночная смена. Принято.'], ['Night shift. Acknowledged.']),
      morning: L(['Сводка готова. Читать.'], ['Digest ready. Read it.'])
    })
  }),
  neutral: Object.freeze({
    id: 'neutral', name: L('Нейтральная', 'Neutral'), about: L('Спокойно и деловито.', 'Calm and businesslike.'),
    prompt: L('Стиль: нейтральный, деловой, спокойный.', 'Style: neutral, businesslike, calm.'),
    voice: Object.freeze({ stability: 0.6, style: 0.2, speed: 1 }),
    motion: Object.freeze({ idleRate: 1, talk: 1, blink: 1, walk: 1, brow: 0.3 }),
    gestures: Object.freeze({ tilt: 3, look: 3, wave: 1 }),
    lines: NEUTRAL_LINES
  })
});

export const PERSONA_IDS = Object.freeze(Object.keys(PERSONAS));
/* Fine-tuning on top of a style ("каждый настраивает ассистента под себя").
   0 = off/minimal, 1 = low, 2 = medium, 3 = high. Persona gives defaults; the user overrides any trait. */
export const TRAITS = Object.freeze({
  curiosity: Object.freeze({ ru: 'Интерес к вам', en: 'Curiosity', about: L('Как часто сова задаёт вам короткий вопрос: как идёт, что важнее, всё ли устраивает.', 'How often the owl asks you a short question.') }),
  initiative: Object.freeze({ ru: 'Инициатива', en: 'Initiative', about: L('Сама предлагает следующий шаг и напоминает о решениях.', 'Suggests next steps and reminds about decisions.') }),
  humor: Object.freeze({ ru: 'Юмор', en: 'Humor', about: L('Шутки в обычных репликах. В тревогах — никогда.', 'Jokes in small talk. Never in alerts.') }),
  verbosity: Object.freeze({ ru: 'Многословность', en: 'Verbosity', about: L('0 — одно слово, 3 — пара фраз.', '0 — one word, 3 — a couple of sentences.') }),
  formality: Object.freeze({ ru: 'Обращение', en: 'Address', about: L('0–1 — на «ты», 2–3 — на «вы».', '0–1 informal, 2–3 formal.') })
});
const TRAIT_DEFAULTS = Object.freeze({
  polite: { curiosity: 2, initiative: 2, humor: 1, verbosity: 2, formality: 3 },
  cheeky: { curiosity: 2, initiative: 3, humor: 2, verbosity: 2, formality: 0 },
  street: { curiosity: 2, initiative: 2, humor: 2, verbosity: 1, formality: 0 },
  funny: { curiosity: 3, initiative: 2, humor: 3, verbosity: 2, formality: 1 },
  stern: { curiosity: 0, initiative: 2, humor: 0, verbosity: 0, formality: 2 },
  neutral: { curiosity: 1, initiative: 1, humor: 0, verbosity: 1, formality: 2 }
});

/* Check-in questions: the owl takes an interest in the owner. Contexts: start (owner opened the board), after-done,
   long-idle (nothing happened for a while), evening, after-decision. Never asked during alerts or quiet hours. */
const ASK = Object.freeze({
  polite: Object.freeze({
    start: L(['Как вам спалось? С чего начнём сегодня?', 'Что сегодня важнее всего?'], ['How did you sleep? Where shall we start?', 'What matters most today?']),
    'after-done': L(['Результат устраивает или вернуть на доработку?'], ['Happy with the result, or send it back?']),
    'long-idle': L(['Может, дать агентам новую задачу?'], ['Shall we give the agents a new task?']),
    evening: L(['Что поставить в очередь на ночь?'], ['What should go into the night queue?']),
    'after-decision': L(['Спасибо! Записала. Ещё что-нибудь?'], ['Thank you, noted. Anything else?'])
  }),
  cheeky: Object.freeze({
    start: L(['Ну что, какие у нас сегодня гениальные идеи?', 'Чем займёмся, кроме того, что я всё сделаю?'], ['So, any brilliant ideas today?', 'What are we doing, besides me doing everything?']),
    'after-done': L(['Нравится? Только честно — я всё равно права.'], ['Like it? Be honest — I am right anyway.']),
    'long-idle': L(['Агенты скучают. Подкинешь работы?'], ['Agents are bored. Got work for them?']),
    evening: L(['Что оставишь мне на ночь, босс?'], ['What are you leaving me for the night, boss?']),
    'after-decision': L(['Наконец-то решил. Записала.'], ['Finally decided. Noted.'])
  }),
  street: Object.freeze({
    start: L(['Чё как, братан? Чем сегодня займёмся?', 'Как сам? Что по задачам?'], ['What is up, bro? What are we on today?', 'How are you? What is the plan?']),
    'after-done': L(['Ну как, нормально вышло?'], ['So, did it come out right?']),
    'long-idle': L(['Слышь, движухи нет. Задачку подкинешь?'], ['Yo, nothing going on. Got a task?']),
    evening: L(['На ночь чё оставляем?'], ['What are we leaving for the night?']),
    'after-decision': L(['Принято, братан.'], ['Got it, bro.'])
  }),
  funny: Object.freeze({
    start: L(['Ух-ху! Как настроение по шкале от «сова» до «жаворонок»?', 'Привет! Что творим сегодня — шедевр или просто красоту?'], ['Hoo! Mood today: owl or lark?', 'Hi! Masterpiece or just beauty today?']),
    'after-done': L(['Ну как, хлопаем крыльями или переделываем?'], ['Wing applause or a redo?']),
    'long-idle': L(['Я тут уже все пиксели пересчитала. Дашь задачку?'], ['I have counted all the pixels. Got a task?']),
    evening: L(['Что положим под подушку агентам на ночь?'], ['What do we tuck under the agents’ pillow tonight?']),
    'after-decision': L(['Записала! Хорошее решение, я бы так же ухнула.'], ['Noted! I would have hooted the same.'])
  }),
  stern: Object.freeze({
    start: L(['Приоритет на сегодня?'], ['Priority today?']),
    'after-done': L(['Принять?'], ['Accept?']),
    'long-idle': L(['Очередь пуста. Задачи?'], ['Queue empty. Tasks?']),
    evening: L(['План на ночь?'], ['Night plan?']),
    'after-decision': L(['Принято.'], ['Acknowledged.'])
  }),
  neutral: Object.freeze({
    start: L(['С чего начнём?'], ['Where do we start?']),
    'after-done': L(['Результат подходит?'], ['Does the result work for you?']),
    'long-idle': L(['Добавить задачу в очередь?'], ['Add a task to the queue?']),
    evening: L(['Что запланировать на ночь?'], ['What to plan for the night?']),
    'after-decision': L(['Записала.'], ['Noted.'])
  })
});
export const ASK_CONTEXTS = Object.freeze(['start', 'after-done', 'long-idle', 'evening', 'after-decision']);

export const DEFAULT_PERSONA_SETTINGS = Object.freeze({ persona: 'polite', intensity: 2, pranks: true, jokesInAlerts: false });
// Maps the existing B-2 `tone` field so older saved settings keep their meaning.
const FROM_TONE = Object.freeze({ warm: 'polite', neutral: 'neutral', strict: 'stern' });

/** Normalize persisted settings; unknown keys dropped, invalid fields fall back individually. */
export function migratePersonaSettings(saved) {
  const s = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const persona = PERSONA_IDS.includes(s.persona) ? s.persona : FROM_TONE[s.tone] || DEFAULT_PERSONA_SETTINGS.persona;
  const n = Number(s.intensity);
  const intensity = Number.isInteger(n) && n >= 1 && n <= 3 ? n : DEFAULT_PERSONA_SETTINGS.intensity;
  const base = TRAIT_DEFAULTS[persona], src = s.traits && typeof s.traits === 'object' ? s.traits : {};
  const traits = Object.fromEntries(Object.keys(TRAITS).map(k => { const v = Number(src[k]); return [k, Number.isInteger(v) && v >= 0 && v <= 3 ? v : base[k]]; }));
  return {
    persona,
    intensity,
    traits,
    pranks: typeof s.pranks === 'boolean' ? s.pranks : DEFAULT_PERSONA_SETTINGS.pranks,
    jokesInAlerts: false // product rule: alerts are never joked about, regardless of saved value
  };
}

/** Style fragment for the brain prompt; the guard always comes last. */
export function personaPrompt(saved, lang = 'ru') {
  const s = migratePersonaSettings(saved), p = PERSONAS[s.persona], k = lang === 'en' ? 'en' : 'ru';
  const strength = k === 'ru' ? ['Слегка.', 'Умеренно.', 'Ярко, но в рамках правил.'][s.intensity - 1] : ['Lightly.', 'Moderately.', 'Vividly, within the rules.'][s.intensity - 1];
  const t = s.traits, ru = k === 'ru';
  const tr = [
    ru ? ['Не задавай владельцу встречных вопросов.', 'Изредка задай один короткий вопрос владельцу.', 'Иногда интересуйся владельцем: как идёт, что важнее, всё ли устраивает — одним коротким вопросом.', 'Проявляй живой интерес: часто заканчивай реплику одним коротким вопросом владельцу.'][t.curiosity]
       : ['Do not ask the owner questions back.', 'Rarely ask one short question.', 'Sometimes show interest: one short question about progress or priorities.', 'Show lively interest: often end with one short question.'][t.curiosity],
    ru ? ['Не предлагай шагов сама.', 'Предлагай следующий шаг, только если спросили.', 'Предлагай следующий шаг, когда это полезно.', 'Активно предлагай следующий шаг и напоминай о решениях.'][t.initiative]
       : ['Do not suggest steps.', 'Suggest a next step only when asked.', 'Suggest a next step when useful.', 'Actively suggest next steps and remind about decisions.'][t.initiative],
    ru ? ['Без шуток.', 'Шутки очень редко.', 'Уместный юмор.', 'Много юмора в обычных репликах.'][t.humor] : ['No jokes.', 'Very rare jokes.', 'Fitting humor.', 'Lots of humor in small talk.'][t.humor],
    ru ? ['Отвечай одним-тремя словами.', 'Одна короткая фраза.', 'Одна-две фразы.', 'До трёх фраз.'][t.verbosity] : ['Reply in one to three words.', 'One short sentence.', 'One or two sentences.', 'Up to three sentences.'][t.verbosity],
    ru ? (t.formality >= 2 ? 'Обращайся на «вы».' : 'Обращайся на «ты».') : (t.formality >= 2 ? 'Use a formal address.' : 'Use an informal address.')
  ].join(' ');
  return `${p.prompt[k]} ${strength} ${tr}\n${PERSONA_GUARD[k]}`;
}

/** Pick a canned line. Critical events always use the plain neutral wording. */
export function pickLine(event, saved, lang = 'ru', rng = Math.random) {
  if (!EVENTS.includes(event)) throw new RangeError('unknown owl event: ' + event);
  const s = migratePersonaSettings(saved), k = lang === 'en' ? 'en' : 'ru';
  const source = CRITICAL.has(event) ? NEUTRAL_LINES : PERSONAS[s.persona].lines;
  const list = (source[event] || NEUTRAL_LINES[event])[k];
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

/** Motion multipliers scaled by intensity (1 = subtle … 3 = vivid). Values are clamped to safe ranges. */
export function motionProfile(saved) {
  const s = migratePersonaSettings(saved), p = PERSONAS[s.persona], k = [0.5, 1, 1.4][s.intensity - 1];
  const scale = v => Math.round((1 + (v - 1) * k) * 100) / 100;
  const m = p.motion;
  return {
    idleRate: Math.min(2, scale(m.idleRate)), talk: Math.min(1.6, scale(m.talk)), blink: scale(m.blink),
    walk: Math.min(1.4, scale(m.walk)), brow: Math.min(1, m.brow * k), gestures: { ...p.gestures }
  };
}

/** Funny-style prank picker with per-prank cooldowns. `last` maps prank id → last time (seconds). Returns id or null. */
export function pickPrank(saved, nowSec, last = {}, rng = Math.random) {
  const s = migratePersonaSettings(saved), p = PERSONAS[s.persona];
  if (!s.pranks || !p.pranks) return null;
  const ready = p.pranks.filter(x => !(nowSec - (last[x.id] ?? -Infinity) < x.cooldown));
  if (!ready.length || rng() > [0.15, 0.3, 0.45][s.intensity - 1]) return null;
  return ready[Math.floor(rng() * ready.length)].id;
}

/** ElevenLabs voice_settings hints for the style (caller merges with user overrides). */
export function voiceHints(saved) {
  return { ...PERSONAS[migratePersonaSettings(saved).persona].voice };
}

/** Check-in question picker. `state` = { lastAskAt (sec), asksToday, quiet (bool), alertActive (bool), ownerSpeaking (bool) }.
 * Caps by curiosity: 0 → never; 1 → 2/day, ≥ 60 min apart; 2 → 5/day, ≥ 25 min; 3 → 8/day, ≥ 12 min. Returns a question or null. */
export function pickCheckIn(context, saved, nowSec, state = {}, lang = 'ru', rng = Math.random) {
  if (!ASK_CONTEXTS.includes(context)) throw new RangeError('unknown check-in context: ' + context);
  const s = migratePersonaSettings(saved), c = s.traits.curiosity;
  if (c === 0 || state.quiet || state.alertActive || state.ownerSpeaking) return null;
  const [perDay, gapMin] = [[0, 0], [2, 60], [5, 25], [8, 12]][c];
  if ((state.asksToday || 0) >= perDay || nowSec - (state.lastAskAt ?? -Infinity) < gapMin * 60) return null;
  const k = lang === 'en' ? 'en' : 'ru', list = ASK[s.persona][context][k];
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}
