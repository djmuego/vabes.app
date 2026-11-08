/* Vabes site v2 — home page. Copy keeps the product canon: honest availability, the person decides. */
import { tx, url, guide, icon, esc, macUrl } from './shell.mjs';
import { atelier } from './atelier.mjs';

/* Tools on the hero orbit. Neutral monogram tiles; drop official SVGs into /assets/tools/<id>.svg to replace them. */
const TOOLS = [
  { id: 'claude', name: 'Claude Code', mono: 'C', hue: 'amber', en: 'Architecture', ru: 'Архитектура' },
  { id: 'codex', name: 'Codex', mono: 'X', hue: 'cyan', en: 'Building', ru: 'Пишет код' },
  { id: 'cursor', name: 'Cursor', mono: 'Cu', hue: 'lilac', en: 'Review', ru: 'Ревью' },
  { id: 'gemini', name: 'Gemini CLI', mono: 'G', hue: 'blue', en: 'Research', ru: 'Анализ' },
  { id: 'hermes', name: 'Hermes Agent', mono: 'H', hue: 'rose', en: 'Operations', ru: 'Операции' },
  { id: 'cli', name: 'Your CLI', ru_name: 'Ваш CLI', mono: '>_', hue: 'green', en: 'Any loop', ru: 'Любой цикл' }
];

/* Second orbit: models people hear about, connected through compatible agents (OpenCode, Hermes, Claude Code-compatible APIs). */
const MODELS = [
  { id: 'deepseek', name: 'DeepSeek', hue: 'blue' }, { id: 'qwen', name: 'Qwen', hue: 'lilac' }, { id: 'kimi', name: 'Kimi', hue: 'cyan' },
  { id: 'glm', name: 'GLM', hue: 'green' }, { id: 'minimax', name: 'MiniMax', hue: 'rose' }, { id: 'grok', name: 'Grok', hue: 'amber' },
  { id: 'mistral', name: 'Mistral', hue: 'amber' }, { id: 'llama', name: 'Llama', hue: 'blue' }
];

export function homeMain(lang, { logos = new Set() } = {}) {
  const t = (en, ru) => tx(lang, en, ru);
  const tools = TOOLS.map((tool, i) => `<div class="orbit-chip orbit-chip--${tool.hue}" data-chip="${i}" data-tool="${tool.id}">
   <span class="chip-mono${logos.has(tool.id) ? ' chip-mono--logo' : ''}" aria-hidden="true">${logos.has(tool.id) ? `<img src="/assets/tools/${tool.id}.svg" width="22" height="22" alt="">` : esc(tool.mono)}</span>
   <span class="chip-text"><b>${esc(lang === 'ru' && tool.ru_name ? tool.ru_name : tool.name)}</b><small data-chip-status>${t(tool.en, tool.ru)}</small></span>
   <i class="chip-dot" aria-hidden="true"></i>
  </div>`).join('');

  const models = MODELS.map((m, i) => `<span class="model-chip orbit-chip--${m.hue}" data-mchip="${i}"><i aria-hidden="true"></i>${logos.has(m.id) ? `<img src="/assets/tools/${m.id}.svg" width="14" height="14" alt="">` : ''}${esc(m.name)}</span>`).join('');

  const features = [
    ['architecture', t('One view instead of ten consoles', 'Один экран вместо десяти консолей'), t('Projects, loops and AI agents with honest states: working, waiting, stuck, paused. Consoles stay for debugging.', 'Проекты, циклы и AI-исполнители с честными состояниями: работает, ждёт, завис, на паузе. Консоли остаются для отладки.'), 'wide'],
    ['owner-decision', t('Decisions in one tap', 'Решения в один клик'), t('A question arrives with context and ready answers. Money, access, production and data wait for your call.', 'Вопрос приходит с контекстом и готовыми вариантами. Деньги, доступы, прод и данные ждут именно вас.'), ''],
    ['debugging', t('No running in circles', 'Без хождения по кругу'), t('A loop that repeats itself stops after the current iteration. A second time — HOLD until you decide.', 'Цикл, который повторяется, останавливается после текущей итерации. Повтор — HOLD до вашего решения.'), ''],
    ['waiting', t('Limits under control', 'Лимиты под контролем'), t('Daily caps per loop, project or vendor. Provider limits shown as recorded evidence — unknown stays unknown.', 'Дневной потолок на цикл, проект или вендора. Сигналы лимитов провайдера — как есть: неизвестное не выдумываем.'), ''],
    ['documentation', t('A report by morning', 'Отчёт к утру'), t('What was done, by day and by model. PDF export and a Telegram digest at the time you choose.', 'Что сделано — по дням и по моделям. Выгрузка в PDF и сводка в Telegram к нужному часу.'), ''],
    ['testing', t('Local and private', 'Локально и приватно'), t('Runs on your computer with your own subscriptions. Keys and tokens never appear in reports.', 'Работает на вашем компьютере с вашими подписками. Ключи и токены не попадают в отчёты.'), 'full']
  ].map(([ic, h, p, cls]) => `<article class="bento-card ${cls ? 'bento-card--' + cls : ''} reveal" data-glow>
   <img src="/assets/activity/${ic}-192.webp" width="96" height="96" alt="" loading="lazy" decoding="async">
   <h3>${esc(h)}</h3><p>${esc(p)}</p>
  </article>`).join('');

  const night = [
    ['23:00', t('You set the direction', 'Вы задали направление'), t('Agreed tasks go into the queues. You close the laptop lid — not the project.', 'Согласованные задачи — в очередях. Вы закрываете ноутбук, а не проект.'), 'calm'],
    ['01:40', t('A task is done', 'Задача готова'), t('Codex finished an iteration. The result and its branch are recorded, not just “activity”.', 'Codex закончил итерацию. Записан результат и ветка, а не просто «активность».'), 'ok'],
    ['03:15', t('A loop starts circling', 'Цикл пошёл по кругу'), t('Same result four times in a row. Cybra stops it after the current iteration — quota saved.', 'Четыре одинаковых результата подряд. Кибра останавливает цикл после текущей итерации — квота цела.'), 'warn'],
    ['04:20', t('A question for you', 'Вопрос к вам'), t('A money decision appears. It waits with context and options; other loops keep going.', 'Появилось решение про деньги. Оно ждёт вас с контекстом и вариантами — остальные циклы работают.'), 'ask'],
    ['06:00', t('Morning digest', 'Утренняя сводка'), t('Telegram: what’s done, what stopped and why, what needs your answer.', 'Telegram: что сделано, что остановлено и почему, что ждёт ответа.'), 'ok']
  ].map(([time, h, p, kind], i) => `<li class="night-step night-step--${kind} reveal"><time>${time}</time><div><h3>${esc(h)}</h3><p>${esc(p)}</p></div></li>`).join('');

  return `<main id="main" class="home">

<section class="hero" data-hero>
 <div class="wrap hero-grid">
  <div class="hero-copy">
   <p class="eyebrow reveal"><span class="pulse" aria-hidden="true"></span>${t('Mission control for AI development', 'Пульт для AI-разработки')}</p>
   <h1 class="hero-title reveal"><span class="ln">${t('Agents build.', 'Агенты строят.')}</span> <span class="ln">${t('The owl keeps watch.', 'Сова следит.')}</span> <span class="ln grad">${t('You decide.', 'Решаете вы.')}</span></h1>
   <p class="lead reveal">${t('Tell Sofa what you want to create. Claude Code, Codex and Cursor work through agreed tasks — and you are called only where your judgement matters.', 'Расскажите Софе, что хотите создать. Claude Code, Codex и Cursor работают по согласованным задачам — а вас зовут только туда, где важно ваше решение.')}</p>
   <div class="hero-ctas reveal">
    <a class="btn btn-primary btn-lg" href="${url(lang, 'start/')}#download">${icon('windows')}<span>${t('Download for Windows', 'Скачать для Windows')}</span></a>
    <a class="btn btn-ghost btn-lg" href="${macUrl(lang)}">${icon('mac')}<span>${t('Download for macOS', 'Скачать для macOS')}</span></a>
   </div>
   <p class="hero-note reveal">${t('macOS build is delivered through your WebMoon account', 'Версия для macOS выдаётся через кабинет WebMoon')} · <a href="#how">${t('See how it works', 'Как это работает')} ↓</a></p>
   <ul class="hero-proof reveal">
    <li>${t('Runs locally', 'Работает локально')}</li>
    <li>${t('Your own subscriptions', 'Ваши подписки')}</li>
    <li>${t('No API keys required', 'Без API-ключей')}</li>
   </ul>
  </div>

  <div class="hero-stage reveal" data-orbit>
   <div class="orbit-halo" aria-hidden="true"></div>
   <div class="orbit-rings" aria-hidden="true"><i></i><i></i><i></i></div>
   <svg class="orbit-beams" viewBox="0 0 600 600" aria-hidden="true" data-beams></svg>
   <div class="orbit-models" aria-hidden="true">${models}</div>
   <div class="orbit-chips">${tools}</div>
   <div class="hero-owl-wrap">
    <div class="speech" data-speech hidden><p data-speech-text></p></div>
    <button class="hero-owl" type="button" data-owl="natural" data-owl-id="sofa" data-hello aria-label="${t('Sofa — tap to say hello', 'Софа — нажмите, чтобы поздороваться')}"></button>
    <span class="perch" aria-hidden="true"></span>
    <p class="hero-owl-hint" data-hello-hint><span class="tap-ring" aria-hidden="true"></span>${t('Tap Sofa — she’ll say hi', 'Нажмите на Софу — она поздоровается')}</p>
   </div>
  </div>
 </div>
 <div class="wrap hero-tools reveal" aria-label="${t('Works with', 'Работает с')}">
  <span>${t('Works with your loops in', 'Работает с вашими циклами в')}</span>
  <b>Claude Code</b><b>Codex</b><b>Cursor</b><b>Gemini CLI</b><b>Hermes Agent</b><b>${t('any CLI', 'любом CLI')}</b>
 </div>
 <div class="wrap hero-tools hero-models reveal" aria-label="${t('Models', 'Модели')}">
  <span>${t('Models through your agents', 'Модели — через ваших агентов')}</span>
  ${MODELS.map(m => `<b>${esc(m.name)}</b>`).join('')}
 </div>
</section>

<section class="section" id="how">
 <div class="wrap split">
  <div class="split-visual reveal">
   <div class="steps-art" data-steps-art>
    <img src="/assets/illustrations/idea-to-product-v1.webp" width="1536" height="1024" alt="${t('From a spark of an idea through a layered plan to a finished product.', 'От искры идеи через слои плана к готовому продукту.')}" loading="lazy" decoding="async">
   </div>
  </div>
  <div class="split-copy">
   <div class="section-head reveal">
    <p class="eyebrow">01 · ${t('From idea to outcome', 'От замысла к результату')}</p>
    <h2>${t('Say it. Agree on it.<br>Get a result you can check.', 'Скажите. Согласуйте.<br>Получите результат, который можно проверить.')}</h2>
   </div>
   ${guide('sofa', lang, { en: 'Start with an idea — I’ll keep it in order.', ru: 'Начните с идеи — порядок беру на себя.', side: 'left', size: 'sm', look: -0.8 })}
   <ol class="steps" data-steps>
    <li class="is-active" data-step="0"><span class="step-n">01</span><div><h3>${t('Describe the idea', 'Расскажите идею')}</h3><p>${t('The goal, the audience and the result you want — in your own words.', 'Цель, аудитория и желаемый результат — своими словами.')}</p></div></li>
    <li data-step="1"><span class="step-n">02</span><div><h3>${t('Agree on the plan', 'Согласуйте план')}</h3><p>${t('Features, screens and priorities — agreed before the work begins.', 'Функции, экраны и порядок работы — до начала исполнения.')}</p></div></li>
    <li data-step="2"><span class="step-n">03</span><div><h3>${t('See what is ready', 'Смотрите, что готово')}</h3><p>${t('Results to review and decisions with their context intact.', 'Результаты для проверки и решения, за которыми стоит контекст.')}</p></div></li>
   </ol>
   <a class="link-arrow" href="${url(lang, 'method/')}">${t('The method, step by step', 'Методика по шагам')} ${icon('arrow')}</a>
  </div>
 </div>
</section>

<section class="section section--product" id="product">
 <div class="wrap split split--reverse">
  <div class="split-copy">
   <div class="section-head reveal">
    <p class="eyebrow">02 · ${t('The product', 'Продукт')}</p>
    <h2>${t('Everything connected.<br>Everything in view.', 'Всё связано.<br>Всё под контролем.')}</h2>
    <p class="lead">${t('Projects on the left, AI agents on the right, the owl in the middle. One calm window that shows what moves, what waits and what needs a person.', 'Проекты слева, AI-исполнители справа, сова в центре. Одно спокойное окно: что движется, что ждёт и где нужен человек.')}</p>
   </div>
   ${guide('perla', lang, { en: 'Day or night — one screen.', ru: 'Днём и ночью — один экран.', side: 'left', size: 'sm', look: 0.8 })}
   <ul class="ticks reveal">
    <li>${t('Start and stop loops in batches — softly, after the current iteration', 'Запуск и остановка пачками — мягко, после текущей итерации')}</li>
    <li>${t('A second launch of the same loop is impossible', 'Повторный запуск того же цикла невозможен')}</li>
    <li>${t('Russian and English interface', 'Интерфейс на русском и английском')}</li>
   </ul>
  </div>
  <div class="split-visual reveal">
   <figure class="device" data-tilt>
    <div class="device-bar" aria-hidden="true"><i></i><i></i><i></i><span>vabes · ${t('control center', 'центр управления')}</span></div>
    <img src="/assets/interface/home-${lang}.webp" width="1440" height="960" alt="${t('The actual Vabes control center with demo projects.', 'Настоящий центр управления Vabes с демонстрационными проектами.')}" loading="lazy" decoding="async">
    <span class="callout callout--a"><i class="dot dot--amber"></i>${t('1 decision waiting', '1 решение ждёт')}</span>
    <span class="callout callout--b"><i class="dot dot--green"></i>${t('3 loops working', '3 цикла в работе')}</span>
    <span class="callout callout--c"><i class="dot dot--cyan"></i>${t('Owl on duty', 'Сова на дежурстве')}</span>
   </figure>
   <p class="fineprint">${t('Real interface · fictional demo projects', 'Настоящий интерфейс · вымышленные проекты')}</p>
  </div>
 </div>
</section>

<section class="section">
 <div class="wrap">
  <div class="section-head section-head--row">
   <div class="reveal">
    <p class="eyebrow">03 · ${t('What it does', 'Что умеет')}</p>
    <h2>${t('Built for loops that run<br>while you live your life.', 'Для циклов, которые работают,<br>пока вы живёте своей жизнью.')}</h2>
   </div>
   ${guide('cybra', lang, { en: 'I watch the limits and stop loops that go in circles.', ru: 'Слежу за лимитами и не даю агентам ходить по кругу.', side: 'left', size: 'sm', look: 0.6 })}
  </div>
  <div class="bento">${features}</div>
  <div class="center reveal"><a class="btn btn-ghost" href="${url(lang, 'features/')}">${t('All features and their status', 'Все возможности и их статус')} ${icon('arrow')}</a></div>
 </div>
</section>

<section class="section section--night">
 <div class="wrap split split--night">
  <div class="split-copy">
   <div class="section-head reveal">
    <p class="eyebrow">04 · ${t('The night shift', 'Ночная смена')}</p>
    <h2>${t('While you sleep,<br>the work keeps its shape.', 'Пока вы спите,<br>работа не теряет форму.')}</h2>
    <p class="lead">${t('Vabes does not invent progress. It records results, stops waste and saves the questions for you.', 'Vabes не выдумывает прогресс. Он записывает результат, останавливает перерасход и бережёт вопросы до вас.')}</p>
   </div>
   ${guide('cybra', lang, { en: 'The night shift is mine. Sleep — I’ll stop what goes in circles.', ru: 'Ночная смена — моя. Спите, а что пойдёт по кругу — я остановлю.', side: 'left', size: 'lg', look: 0.7 })}
  </div>
  <ol class="night">${night}</ol>
 </div>
</section>

<section class="section">
 <div class="wrap split">
  <div class="split-visual reveal">
   <div class="art-card"><img src="/assets/illustrations/clear-decision-v1.webp" width="1536" height="1024" alt="${t('A clear decision point with its context.', 'Понятная точка решения с контекстом.')}" loading="lazy" decoding="async"></div>
  </div>
  <div class="split-copy">
   <div class="section-head reveal">
    <p class="eyebrow">05 · ${t('Your call', 'Ваше решение')}</p>
    <h2>${t('A busy agent is not<br>a finished task.', 'Занятый агент —<br>ещё не готовая задача.')}</h2>
    <p class="lead">${t('Activity is a signal. Acceptance is a decision. Vabes keeps them apart — so you accept results, not noise.', 'Активность — это сигнал. Приёмка — это решение. Vabes их не смешивает: вы принимаете результат, а не шум.')}</p>
   </div>
   ${guide('perla', lang, { en: 'In the morning I’ll show what’s done and what waits for you.', ru: 'Утром покажу, что сделано и что ждёт вашего решения.', side: 'left', size: 'sm', look: -0.6 })}
   <div class="pillars reveal">
    <div><b>${t('Context', 'Контекст')}</b><span>${t('Goals, tasks and states together', 'Цели, задачи и состояния рядом')}</span></div>
    <div><b>${t('Decision', 'Решение')}</b><span>${t('Questions arrive with options', 'Вопрос приходит с вариантами')}</span></div>
    <div><b>${t('Result', 'Результат')}</b><span>${t('Evidence, not just activity', 'Доказательства, а не активность')}</span></div>
   </div>
  </div>
 </div>
</section>

${atelier(lang, { number: '06' })}

<section class="section section--cta">
 <div class="wrap cta">
  <div class="cta-owl reveal">${guide('sofa', lang, { size: 'xl', look: 0, gesture: 'wave' })}</div>
  <div class="cta-copy reveal">
   <p class="eyebrow">${t('Your idea. Sofa by your side.', 'Ваша идея. Софа рядом.')}</p>
   <h2>${t('More building.<br>Less babysitting.', 'Больше создавать.<br>Меньше отвлекаться.')}</h2>
   <p class="lead">${t('Begin with one clear loop and one result you can check. Grow from there — the context stays.', 'Начните с одного понятного цикла и одного проверяемого результата. Дальше — растите, контекст сохранится.')}</p>
   <div class="hero-ctas">
    <a class="btn btn-primary btn-lg" href="${url(lang, 'start/')}#download">${icon('windows')}<span>${t('Windows', 'Для Windows')}</span></a>
    <a class="btn btn-ghost btn-lg" href="${macUrl(lang)}">${icon('mac')}<span>${t('macOS', 'Для macOS')}</span></a>
    <a class="link-arrow" href="${url(lang, 'assistant/')}">${t('Meet Sofa', 'Познакомиться с Софой')} ${icon('arrow')}</a>
   </div>
  </div>
 </div>
</section>

</main>`;
}
