import { ATELIER_PROFESSIONS, professionById } from './atelier-professions.mjs';
/* Vabes site v2 — home page. Copy keeps the product canon: honest availability, the person decides. */
import { tx, url, icon, esc, macUrl } from './shell.mjs';
import { atelier } from './atelier.mjs';

/* Models available through compatible agents. */
const MODELS = [
  { id: 'deepseek', name: 'DeepSeek', hue: 'blue' }, { id: 'qwen', name: 'Qwen', hue: 'lilac' }, { id: 'kimi', name: 'Kimi', hue: 'cyan' },
  { id: 'glm', name: 'GLM', hue: 'green' }, { id: 'minimax', name: 'MiniMax', hue: 'rose' }, { id: 'grok', name: 'Grok', hue: 'amber' },
  { id: 'mistral', name: 'Mistral', hue: 'amber' }, { id: 'llama', name: 'Llama', hue: 'blue' }
];

export function homeMain(lang) {
  const t = (en, ru) => tx(lang, en, ru);
  const portrait = (id, cls = '') => {
    const hero = professionById(id);
    return `<img class="${cls}" src="${hero.art}" alt="${esc(t(hero.nameEn, hero.nameRu))}" width="160" height="160" decoding="async">`;
  };
  const roster = group => ATELIER_PROFESSIONS.filter(hero => hero.group === group).sort((a, b) => a.logoOrder - b.logoOrder).map(hero =>
    `<li>${portrait(hero.id)}<strong><span class="team-initial">${esc(hero.id === 'ori' ? '·' : hero.initial)}</span> ${esc(t(hero.nameEn, hero.nameRu))}</strong><small>${esc(t(hero.roleEn, hero.roleRu))}</small></li>`
  ).join('');
  const relay = [
    ['vabes', t('Clarifies the result and writes the plan.', 'Уточняет результат и составляет план.')],
    ['ori', t('Coordinates work and handoffs.', 'Координирует работу и передачу задачи.')],
    ['ada', t('Implements the agreed change and prepares it for review.', 'Вносит согласованное изменение и передаёт его на проверку.')],
    ['evi', t('Checks the result. On NO-GO, the task returns to Ada with a reason.', 'Проверяет результат. При NO-GO задача возвращается Ada с причиной.')],
    ['bid', t('Prepares the approved change for release.', 'Готовит принятое изменение к выпуску.')],
    ['sofa', t('Brings decisions to you with context and options.', 'Передаёт вам вопросы с контекстом и вариантами.')],
  ].map(([id, line]) => `<li>${portrait(id)}<div><strong>${esc(professionById(id).nameEn)}</strong><p>${esc(line)}</p></div></li>`).join('');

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
    ['03:15', t('A loop starts circling', 'Цикл пошёл по кругу'), t('Same result four times in a row. The loop guard stops it after the current iteration — quota saved.', 'Четыре одинаковых результата подряд. Защита останавливает цикл после текущей итерации — квота цела.'), 'warn'],
    ['04:20', t('A question for you', 'Вопрос к вам'), t('A money decision appears. It waits with context and options; other loops keep going.', 'Появилось решение про деньги. Оно ждёт вас с контекстом и вариантами — остальные циклы работают.'), 'ask'],
    ['06:00', t('Morning digest', 'Утренняя сводка'), t('Telegram: what’s done, what stopped and why, what needs your answer.', 'Telegram: что сделано, что остановлено и почему, что ждёт ответа.'), 'ok']
  ].map(([time, h, p, kind], i) => `<li class="night-step night-step--${kind} reveal"><time>${time}</time><div><h3>${esc(h)}</h3><p>${esc(p)}</p></div></li>`).join('');

  return `<main id="main" class="home">

<section class="hero" data-hero>
 <div class="wrap hero-grid">
  <div class="hero-copy">
   <p class="eyebrow reveal"><span class="pulse" aria-hidden="true"></span>${t('Mission control for AI development', 'Пульт для AI-разработки')}</p>
   <h1 class="hero-title reveal"><span class="ln">${t('Nine characters.', 'Девять персонажей.')}</span> <span class="ln">${t('One team.', 'Одна команда.')}</span> <span class="ln grad">${t('You decide.', 'Решаете вы.')}</span></h1>
   <p class="lead reveal">${t('Tell the team what you want to make. Turn the idea into a plan, put agreed tasks to work, and come back to results you can review. Start faster with the Vabes knowledge library.', 'Расскажите, что хотите создать. Команда разложит идею на шаги, возьмёт согласованные задачи в работу и покажет результат. А в библиотеке Vabes уже есть материалы, с которыми легче начать.')}</p>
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

  <div class="hero-stage reveal" data-orbit aria-hidden="true">
   <div class="orbit-halo"></div>
   <div class="orbit-rings"><i></i><i></i><i></i></div>
   <svg class="orbit-beams" viewBox="0 0 600 600" data-beams></svg>
   <div class="orbit-models">${MODELS.map((model, i) => `<span class="model-chip orbit-chip--${model.hue}" data-mchip="${i}"><i></i>${esc(model.name)}</span>`).join('')}</div>
   <div class="orbit-chips">${[
     ['Claude Code', 'C', 'amber', t('Architecture', 'Архитектура')],
     ['Codex', 'X', 'cyan', t('Building', 'Разработка')],
     ['Cursor', 'Cu', 'lilac', t('Review', 'Проверка')],
     ['Gemini CLI', 'G', 'blue', t('Research', 'Анализ')],
     ['Hermes Agent', 'H', 'rose', t('Operations', 'Операции')],
     ['CLI', '>_', 'green', t('Any loop', 'Любой цикл')]
   ].map(([name, mark, hue, status], i) => `<div class="orbit-chip orbit-chip--${hue}" data-chip="${i}"><span class="chip-mono">${esc(mark)}</span><span class="chip-text"><b>${esc(name)}</b><small data-chip-status>${esc(status)}</small></span><i class="chip-dot"></i></div>`).join('')}</div>
   <div class="hero-owl-wrap" data-sofa-coding><div data-sofa-stage></div>${portrait('sofa', 'hero-owl sofa-fallback')}<span class="perch"></span></div>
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

<section class="section" id="team">
 <div class="wrap">
  <div class="section-head reveal"><h2>${t('Meet the team', 'Познакомьтесь с командой')}</h2></div>
  <div class="team-overview reveal" aria-label="${t('Vabes team', 'Команда Vabes')}">
   <h2>${t('Core team · VABES.', 'Основная команда · VABES.')}</h2>
   <ul>${roster('main')}</ul>
   <h2>${t('APP reserve · APP', 'Резерв · APP')}</h2>
   <ul>${roster('reserve')}</ul>
   <a class="link-arrow" href="#character">${t('Meet the characters', 'Познакомиться с героями')} ↓</a>
  </div>
 </div>
</section>

<section class="section" id="team-work">
 <div class="wrap">
  <div class="section-head reveal"><p class="eyebrow">${t('Example scenario', 'Пример сценария')}</p><h2>${t('How a task moves through the team', 'Как задача проходит через команду')}</h2></div>
  <ol class="team-relay">${relay}</ol>
  <p class="muted">${t('APP reserve members join when a task calls for their role. A review GO and a live release are separate events.', 'Герои из резерва APP подключаются, когда нужна их роль. Приёмка и выпуск — отдельные события.')}</p>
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
   ${portrait('sofa', 'team-scene-portrait')}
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
    <p class="eyebrow">02 · ${t('The curated Vabes library', 'Отборная библиотека Vabes')}</p>
    <h2>${t('Start with what works.', 'Всё для работы с ИИ. Уже собрано.')}</h2>
    <p class="lead">${t('A practical encyclopedia for building with AI. Find a starting point for your idea and reuse what already works.', 'Практическая энциклопедия для тех, кто создаёт с нейросетями. Возьмите готовый паттерн, подстройте промпт под задачу и быстрее переходите от идеи к коду.')}</p>
   </div>
   <ul class="ticks reveal">
    <li>${t('Code patterns, prompts, scripts and plugins', 'Паттерны кода, промпты, скрипты и плагины')}</li>
    <li>${t('Exclusive methods, documentation and agent skills', 'Эксклюзивные авторские методики, документация и скиллы для агентов')}</li>
    <li>${t('Reusable prompts and focused briefs help cut repeated requests and token use', 'Готовые промпты и точные задания помогают сократить повторные запросы и расход токенов')}</li>
   </ul>
   <a class="link-arrow" href="${url(lang, 'method/')}">${t('Explore the method', 'Открыть методику')} ${icon('arrow')}</a>
  </div>
  <figure class="device library-visual reveal">
   <div class="device-bar" aria-hidden="true"><i></i><i></i><i></i><span>vabes · ${t('knowledge library', 'библиотека знаний')}</span></div>
   <div class="library-illustration">
    <div class="library-figure">${portrait('vabes')}<div><strong>${t('From idea to first project', 'От идеи к первому проекту')}</strong><p>${t('A place to find your next step', 'Найдите свой следующий шаг')}</p></div></div>
    <div class="library-tiles">${[
      ['01', t('Code patterns', 'Паттерны кода')], ['02', t('Prompts', 'Промпты')],
      ['03', t('Methods', 'Методики')], ['04', t('Scripts and plugins', 'Скрипты и плагины')],
      ['05', t('Documentation', 'Документация')], ['06', t('Agent skills', 'Скиллы агентов')]
    ].map(([n, label]) => `<div><span>${n}</span><strong>${esc(label)}</strong></div>`).join('')}</div>
   </div>
   <figcaption class="fineprint">${t('Illustration of the knowledge library', 'Иллюстрация библиотеки знаний')}</figcaption>
  </figure>
 </div>
</section>

<section class="section" id="learning">
 <div class="wrap">
  <div class="section-head reveal">
   <p class="eyebrow">${t('Build and learn with Vabes', 'Учёба через разработку')}</p>
   <h2>${t('Build something you want. Learn how it works.', 'Создайте то, о чём мечтаете. Разберитесь, как это работает.')}</h2>
   <p class="lead">${t('A website, an app or a tool for your daily work. Start with your own idea and learn as it becomes a project. The heroes help you turn it into tasks, follow the code and understand how the result is checked.', 'Сайт, приложение или инструмент для повседневных задач. Начните со своей идеи и учитесь на ней. Герои помогут разложить проект на шаги, разобраться в коде и понять, как проверяется результат.')}</p>
  </div>
  <ol class="team-relay">
   <li><div><strong>${t('1. Describe your idea', '1. Расскажите идею')}</strong><p>${t('Choose what to build and describe the first result you want to see.', 'Выберите, что хотите сделать, и опишите, какой первый результат хотите увидеть.')}</p></div></li>
   <li><div><strong>${t('2. Agree on the first step', '2. Согласуйте первый шаг')}</strong><p>${t('The team turns your idea into tasks and checks. Start the agreed work and follow what the agents are doing.', 'Команда распишет задачи и проверки. Запустите согласованную работу и следите за тем, что делают агенты.')}</p></div></li>
   <li><div><strong>${t('3. Open the result and learn from it', '3. Откройте результат и разберите его')}</strong><p>${t('See what changed, why it was done this way and how you can repeat it yourself. Find examples and patterns in the knowledge library.', 'Посмотрите, что изменилось, почему сделали именно так и как повторить это самому. Примеры и паттерны найдёте в библиотеке знаний.')}</p></div></li>
  </ol>
  <div class="section-head reveal">
   <p class="eyebrow">${t('In development', 'В разработке')}</p>
   <h3>${t('A first conversation at your pace', 'Первый разговор в вашем темпе')}</h3>
   <p class="lead">${t('We are developing a guided welcome where a hero asks your age, experience and how you prefer to learn. Choose examples and explanations that fit you, from a first project with a parent to a detailed code walkthrough. We are also developing a voice start: say your idea into the microphone and review the brief before agents begin.', 'Мы готовим знакомство, в котором герой спрашивает ваш возраст, опыт и как вам удобнее учиться. Можно будет подобрать темп, примеры и подачу под себя: от первого проекта вместе с родителем до подробного разбора кода. Развиваем и голосовой старт: расскажите идею в микрофон, проверьте задание и отправьте его агентам.')}</p>
   <a class="link-arrow" href="${url(lang, 'examples/tennis-app/')}">${t('See a project example', 'Посмотреть пример проекта')} ${icon('arrow')}</a>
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
   ${portrait('bid', 'team-scene-portrait')}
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
   ${portrait('bid', 'team-scene-portrait')}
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
   ${portrait('ori', 'team-scene-portrait')}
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
  <div class="cta-owl reveal" data-sofa-coding>
   <div data-sofa-stage aria-hidden="true"></div>
   ${portrait('sofa', 'sofa-fallback')}
  </div>
  <div class="cta-copy reveal">
   <p class="eyebrow">${t('Your idea. Sofa by your side.', 'Ваша идея. Софа рядом.')}</p>
   <h2>${t('More building.<br>Less babysitting.', 'Больше создавать.<br>Меньше отвлекаться.')}</h2>
   <p class="lead">${t('Begin with one clear loop and one result you can check. Grow from there — the context stays.', 'Начните с одного понятного цикла и одного проверяемого результата. Дальше — растите, контекст сохранится.')}</p>
   <div class="hero-ctas">
    <a class="btn btn-primary btn-lg" href="${url(lang, 'start/')}#download">${icon('windows')}<span>${t('Windows', 'Для Windows')}</span></a>
    <a class="btn btn-ghost btn-lg" href="${macUrl(lang)}">${icon('mac')}<span>${t('macOS', 'Для macOS')}</span></a>
    <a class="link-arrow" href="${url(lang, 'assistant/#character')}">${t('Meet the team', 'Познакомиться с командой')} ${icon('arrow')}</a>
   </div>
  </div>
 </div>
</section>

</main>`;
}
