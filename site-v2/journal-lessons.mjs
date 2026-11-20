/* Original bilingual tutorials. Public examples use fictional project data. */
import { esc, tx, url } from './shell.mjs';

const lessons = [
  {
    "id": "vabes-in-practice",
    "category": "workflow",
    "title": {
      "ru": "Как устроен Vabes: от идеи до проверенного результата",
      "en": "How Vabes takes an idea to a reviewable result"
    },
    "paragraphs": {
      "ru": [
        "Представьте, что вы делаете бронирование корта. В Vabes проект связывает очередь задач, исполнителей и решения владельца. Цикл берёт один шаг, например запрет пересекающихся броней, и оставляет изменения и результаты проверок. Вопрос о платеже или публикации можно вынести отдельно.",
        "Начните с одного репозитория и одной задачи. Запишите два примера: свободный слот принимается, пересечение отклоняется. Попросите агента назвать изменённые файлы и показать проверку обоих случаев. В панели смотрите, ждёт ли задача ответа или уже готова к ревью.",
        "Команда героев показывает роли и помогает знакомиться с процессом. Доступность исполнителей зависит от настройки и сборки. Голосовой старт и персональные уроки развиваются отдельно."
      ],
      "en": [
        "Imagine building a court booking app. Vabes connects the task queue, agents and owner decisions. A loop takes one step, such as rejecting overlapping bookings, and leaves changes and check results. Payment and release decisions can wait separately.",
        "Start with one repository and one task. Write two examples: accept an available slot and reject an overlap. Ask for the changed files and a check for each case. In the dashboard, see whether work needs an answer or is ready for review.",
        "The character team introduces the roles and the workflow. Agent availability depends on configuration and release. Voice onboarding and personalized lessons are separate areas of development."
      ]
    }
  },
  {
    "id": "save-ai-tokens",
    "category": "control",
    "title": {
      "ru": "Как экономить токены при работе с ИИ-агентами",
      "en": "How to save tokens when coding with AI agents"
    },
    "paragraphs": {
      "ru": [
        "Запрос «посмотри весь проект» заставляет агента заново искать вход. Дайте путь к модулю, одну ошибку, команду воспроизведения и ожидаемый результат. Для лога сначала сохраните полную копию, а в запрос отправьте первый сбой и несколько строк вокруг него.",
        "Сравните два прогона одной задачи: с широким запросом и с точным. Запишите входные и выходные токены, число повторов и итог проверки. В Vabes свяжите эти цифры с одним циклом, если исполнитель их предоставляет.",
        "Если провайдер считает расход иначе или показывает только лимит подписки, сравнивайте время, число попыток и качество результата. Разные способы учёта нельзя складывать в одну цифру."
      ],
      "en": [
        "“Look at the entire project” makes the agent rediscover the entry point. Give it the module path, one error, a reproduction command and the expected result. Keep the complete log and share the first failure with a few surrounding lines.",
        "Compare two runs of one task: a broad prompt and a focused brief. Record input and output tokens, retries and acceptance results. In Vabes, associate those figures with one loop if the executor reports them.",
        "If the provider reports only a plan limit or counts usage differently, compare time, retries and result quality. Keep unlike accounting measures separate."
      ]
    }
  },
  {
    "id": "obsidian-business-docs",
    "category": "workflow",
    "title": {
      "ru": "Obsidian и .business: документация, которую понимает агент",
      "en": "Obsidian and .business: documentation your agent can use"
    },
    "paragraphs": {
      "ru": [
        "В Vabes Obsidian хранит связанный контекст и историю решений, а папка .business собирает продуктовые правила и планы. В новом проекте заведите три коротких документа: цель продукта, решения с датами и инструкция по запуску.",
        "На задачу о скидках передайте правило расчёта, пару примеров и ссылку на решение. Если запись устарела, добавьте ссылку на новую версию. Агенту проще найти одно действующее правило, чем сравнивать пять противоречивых заметок.",
        "Проверьте документацию экспериментом: дайте новому агенту одну стартовую страницу и попросите назвать цель, ограничения и команду тестов. Впишите пропущенное в источник, на который он действительно должен опираться."
      ],
      "en": [
        "In Vabes, Obsidian holds connected context and decision history, while .business collects product rules and plans. Start a project with three short documents: product goal, dated decisions and setup instructions.",
        "For a discount task, hand over the calculation rule, examples and a decision link. Point obsolete notes to their replacements. One active rule is easier to use than five conflicting notes.",
        "Test the docs: give a fresh agent one starting page and ask for the goal, constraints and test command. Add missing information to the source it should rely on."
      ]
    }
  },
  {
    "id": "choose-coding-model",
    "category": "control",
    "title": {
      "ru": "Как выбрать модель для кода и ревью",
      "en": "How to choose a model for coding and review"
    },
    "paragraphs": {
      "ru": [
        "Для переименования поля и разбора гонки нужны разные проверки. Начните с двух типичных задач из своего проекта: простой локальной правки и ошибки, затрагивающей несколько модулей.",
        "Дайте моделям одинаковый набор файлов и одинаковые критерии. Засеките время до принятой правки, посчитайте повторные попытки и проверьте дифф. Дешёвый первый ответ бывает дороже, если потом приходится переделывать код.",
        "В Vabes фиксируйте модель вместе с задачей и результатом. Пересматривайте выбор на своих примерах при смене инструмента или версии."
      ],
      "en": [
        "Renaming a field and debugging a race require different checks. Start with two representative tasks: a small local change and a bug that crosses module boundaries.",
        "Give each model the same files and acceptance criteria. Measure time to an accepted patch, count retries and inspect the diff. A cheap first response can cost more if it creates rework.",
        "In Vabes, record the model alongside the task and result. Recheck your choice on your own examples when tools or versions change."
      ]
    }
  },
  {
    "id": "coding-agent-tools",
    "category": "workflow",
    "title": {
      "ru": "Vabes, Codex, Claude Code и открытые инструменты: как выбрать",
      "en": "Vabes, Codex, Claude Code and open tools: choosing a workflow"
    },
    "paragraphs": {
      "ru": [
        "Codex и Claude Code можно использовать для изменений в репозитории и проверки кода. Vabes организует работу вокруг проекта: связывает задачи, циклы, результаты и вопросы владельцу. Aider работает в терминале и даёт выбрать модель. У OpenHands есть открытый Agent Canvas и управляемое облако. GitHub Actions полезен для воспроизводимых проверок после изменения.",
        "Попробуйте одно и то же небольшое исправление тремя способами: агент в отдельной сессии, цикл с зафиксированной задачей, автоматический тест после коммита. Сравните, где вы видите исходное задание, дифф и итог тестов.",
        "Смотрите на весь процесс: где запускаются команды, какие права нужны и кто принимает результат. Стоимость и лимиты сверяйте у поставщика перед выбором."
      ],
      "en": [
        "Codex and Claude Code can work on repository changes and checks. Vabes organizes tasks, loops, results and owner questions around a project. Aider runs in the terminal and lets you choose a model. OpenHands offers the open Agent Canvas and a managed cloud service. GitHub Actions is useful for repeatable checks after a change.",
        "Try the same small fix three ways: a standalone agent session, a loop with a recorded task and an automatic test after a commit. Compare how easily you find the brief, diff and check results.",
        "Evaluate the full workflow: where commands run, what permissions are needed and who accepts the result. Verify costs and limits with the provider before choosing."
      ]
    }
  },
  {
    "id": "write-agent-brief",
    "category": "workflow",
    "title": {
      "ru": "Техническое задание для ИИ: четыре строки вместо длинного промпта",
      "en": "A four-line coding brief for an AI agent"
    },
    "paragraphs": {
      "ru": [
        "Для формы записи укажите цель, границу, пример и проверку. Цель — показать ошибку при пустом имени. Граница — форма и её тесты. Пример — пробелы тоже считаются пустым именем. Проверка — отправка формы с пустым и валидным значением.",
        "В начале попросите агента пересказать ограничение и назвать первую проверку. Если он собирается менять сервер или добавлять зависимость, вы увидите это до реализации.",
        "Сохраните задание в карточке Vabes, а успешный образец — в библиотеке. При повторном запуске приложите изменения, появившиеся после первого прогона."
      ],
      "en": [
        "For a booking form, write the goal, scope, example and check. Goal: show an error for a blank name. Scope: the form and its tests. Example: whitespace counts as blank. Check: submit both blank and valid values.",
        "Ask the agent to restate the scope and name its first check. If it plans to change the server or add a dependency, you can catch that before implementation.",
        "Save the brief on the Vabes task card and keep the successful example in your library. On a retry, include what changed after the first run."
      ]
    }
  },
  {
    "id": "first-ai-project",
    "category": "workflow",
    "title": {
      "ru": "Первый проект с ИИ: бронирование корта за три шага",
      "en": "A first AI project: court booking in three steps"
    },
    "paragraphs": {
      "ru": [
        "Начните с таблицы из четырёх слотов и кнопки брони. Пусть агент сделает экран на учебных данных. Следующий шаг — запретить вторую запись на уже занятое время. Третий — показать пользователю понятную причину отказа.",
        "После каждого шага откройте приложение и проверьте один сценарий руками. Попросите агента показать функцию проверки занятости. Поменяйте её тестовый пример сами, чтобы закрепить связь между условием и результатом.",
        "Сохраните каждый шаг отдельной задачей в Vabes. Авторизация, платежи и реальные персональные данные составят следующие этапы, когда учебный маршрут будет пройден."
      ],
      "en": [
        "Start with four time slots and a booking button. Ask the agent to build a screen with sample data. Next, prevent a second booking for an occupied slot. Then show a clear rejection reason.",
        "Open the app after each step and check one scenario yourself. Ask the agent to show the availability function. Change its test case to connect the condition to the result.",
        "Save each step as a separate Vabes task. Authentication, payments and real personal data belong to later stages after the learning exercise."
      ]
    }
  },
  {
    "id": "review-ai-code",
    "category": "control",
    "title": {
      "ru": "Как проверять код, написанный нейросетью",
      "en": "How to review code written by AI"
    },
    "paragraphs": {
      "ru": [
        "Начните с диффа и требований. При изменении расчёта скидки проверьте ноль, верхнюю границу и округление. Если агент исправил только пример из задания, соседние случаи могут сломаться.",
        "Запустите тест с контрпримером. Попросите независимого проверяющего сначала найти несоответствие и указать строку или сценарий. Затем верните автору конкретное наблюдение и способ воспроизведения.",
        "В Vabes держите результаты тестов рядом с вердиктом. Проверку удобно повторить, если видны версия кода, команда и ожидаемое поведение."
      ],
      "en": [
        "Start with the diff and the requirements. For a discount calculation, check zero, the upper bound and rounding. A patch that fixes only the provided example can break adjacent cases.",
        "Run a test with a counterexample. Ask a reviewer to find a mismatch and cite a line or scenario first. Send the author a concrete observation and a reproduction.",
        "Keep check results with the verdict in Vabes. A review is easier to repeat when the revision, command and expected behavior are visible."
      ]
    }
  },
  {
    "id": "stop-retry-loops",
    "category": "control",
    "title": {
      "ru": "Как остановить зациклившегося агента",
      "en": "How to stop an AI agent from retrying in circles"
    },
    "paragraphs": {
      "ru": [
        "Задача трижды падает с одним сообщением, а дифф пустой. Зафиксируйте команду, первую ошибку и число одинаковых попыток. Для следующего шага нужна новая гипотеза, например другая версия зависимости или неверное окружение.",
        "Задайте предел попыток и явный критерий остановки. После паузы проверьте, изменился ли вход. Если требуется ключ, право или решение владельца, заведите вопрос с конкретным действием.",
        "В Vabes свяжите причину паузы с задачей и следующим шагом. Отдельно отмечайте сбой, лимит провайдера и ожидание ответа."
      ],
      "en": [
        "A task fails three times with the same message and an empty diff. Record the command, first error and retry count. The next attempt needs a fresh hypothesis, such as a dependency version or environment mismatch.",
        "Set a retry limit and a clear stop condition. After pausing, check whether an input changed. If a key, permission or owner decision is needed, record a question about the specific action.",
        "In Vabes, connect the pause reason to the task and next step. Track failures, provider limits and pending decisions separately."
      ]
    }
  },
  {
    "id": "context-packets",
    "category": "workflow",
    "title": {
      "ru": "Как дать нейросети контекст большого проекта",
      "en": "How to give an AI agent context for a large project"
    },
    "paragraphs": {
      "ru": [
        "Для правки маршрута нужны контракт, реализация и тест. Остальные документы оставьте доступными по ссылке. Добавьте краткое описание того, где искать модели данных, конфигурацию и правила релиза.",
        "Соберите пакет из пяти строк: результат, входные файлы, ограничения, проверка и ссылки. Если агенту нужен новый файл, попросите указать, какой вопрос он решает. Так пакет растёт по задаче.",
        "В Vabes можно повторно использовать проверенную заготовку, меняя путь и критерий. Через несколько задач удалите сведения, которые никто не использует."
      ],
      "en": [
        "A route change needs the contract, implementation and test. Keep other documents available by link. Add a short map to data models, configuration and release rules.",
        "Build a five-line packet: outcome, input files, constraints, check and links. If the agent needs another file, ask which question it answers. Let the task guide the context.",
        "Reuse a successful Vabes brief and change the path and check. After several tasks, remove information nobody uses."
      ]
    }
  },
  {
    "id": "agent-library",
    "category": "workflow",
    "title": {
      "ru": "Библиотека Vabes: промпты, паттерны и навыки для агентов",
      "en": "The Vabes library: prompts, patterns and agent skills"
    },
    "paragraphs": {
      "ru": [
        "Промпт объясняет, что сделать сейчас. Паттерн показывает повторяемую структуру решения. Навык добавляет порядок действий и проверку, которую можно применять в нескольких проектах.",
        "Возьмите проверку форм: храните пример задания, тест пустого ввода и правило отображения ошибки. Укажите, на какой версии это проверили. Новому агенту достаточно открыть одну карточку библиотеки.",
        "Пополняйте библиотеку после принятой работы. Храните рядом автора, условия применения и способ проверки. Это особенно полезно для скриптов, которые могут менять файлы."
      ],
      "en": [
        "A prompt explains what to do now. A pattern shows a repeatable solution shape. A skill adds a procedure and verification that can carry across projects.",
        "For form validation, keep the brief, an empty-input test and the error-display rule. Record the version used to verify it. A new agent can start from one library entry.",
        "Add to the library after work is accepted. Keep the author, use conditions and verification together. This matters especially for scripts that can modify files."
      ]
    }
  },
  {
    "id": "agent-parallel-work",
    "category": "workflow",
    "title": {
      "ru": "Как запускать несколько ИИ-агентов без конфликтов",
      "en": "How to run multiple coding agents without conflicts"
    },
    "paragraphs": {
      "ru": [
        "Два агента могут независимо изучить ошибку и придумать тест, но одновременная правка одного файла создаёт конфликт. Разделяйте задачи по результату и области изменений. Для независимой работы выделяйте ветки или рабочие копии.",
        "Договоритесь, кто собирает итог. Перед объединением проверьте общий контракт, например формат ответа API. Запустите интеграционный тест на собранной версии, даже если отдельные ветки уже зелёные.",
        "В Vabes отметьте зависимости и владельца каждого цикла. Когда второй агент ждёт результата первого, задача должна показывать это ожидание."
      ],
      "en": [
        "Two agents can investigate a bug and design a test independently, but editing the same file invites conflict. Split work by outcome and change area. Use separate branches or worktrees for independent changes.",
        "Agree who integrates the work. Before merging, check the shared contract, such as an API response shape. Run an integration check on the combined revision even when both branches pass alone.",
        "In Vabes, record dependencies and each loop owner. When one agent depends on another result, show that wait on the task."
      ]
    }
  },
  {
    "id": "ai-learning-project",
    "category": "workflow",
    "title": {
      "ru": "Как учиться программированию на проекте с ИИ",
      "en": "How to learn programming through an AI-assisted project"
    },
    "paragraphs": {
      "ru": [
        "Выберите маленькую функцию, которую можно объяснить вслух. Например, калькулятор стоимости доставки. Сначала напишите два входа и ожидаемые суммы. Затем попросите агента сделать функцию и объяснить одну развилку.",
        "Измените порог бесплатной доставки своими руками. Предскажите, какие тесты упадут, и запустите их. Когда предсказание совпало с результатом, сформулируйте правило своими словами.",
        "Разбейте обучение на этапы Vabes: пример, правка, проверка, объяснение. Следующую задачу выбирайте по тому, что можете повторить самостоятельно."
      ],
      "en": [
        "Choose a function small enough to explain aloud, such as a shipping calculator. Write two inputs and expected totals first. Then ask the agent to implement it and explain one branch.",
        "Change the free-shipping threshold yourself. Predict which tests will fail and run them. When your prediction matches, write the rule in your own words.",
        "Split the exercise into Vabes steps: example, edit, check and explanation. Choose the next task based on what you can repeat on your own."
      ]
    }
  },
  {
    "id": "ci-with-agents",
    "category": "workflow",
    "title": {
      "ru": "GitHub Actions и ИИ: какие проверки автоматизировать первыми",
      "en": "GitHub Actions and AI: which checks to automate first"
    },
    "paragraphs": {
      "ru": [
        "Начните с команды, которую уже запускаете локально. Для сайта это может быть сборка и проверка внутренних ссылок. GitHub Actions запускает такие шаги по событию репозитория и сохраняет вывод.",
        "Сделайте намеренно сломанную ссылку в тестовой ветке. Убедитесь, что проверка падает и называет адрес. Затем исправьте ссылку и сравните два прогона.",
        "В Vabes прикрепите результат CI к задаче и добавьте проверку страницы глазами, если меняли интерфейс. У сборки и визуальной приёмки разные критерии."
      ],
      "en": [
        "Start with a command you already run locally. For a site, that could be a build and internal link check. GitHub Actions runs those steps on repository events and keeps their output.",
        "Break a link deliberately on a test branch. Confirm the check fails and names the address. Fix the link and compare the two runs.",
        "Attach the CI result to the Vabes task and add visual inspection for interface changes. Build success and visual acceptance answer different questions."
      ]
    }
  },
  {
    "id": "ai-cost-tracking",
    "category": "control",
    "title": {
      "ru": "Как считать расходы на ИИ по задачам",
      "en": "How to track AI spending by task"
    },
    "paragraphs": {
      "ru": [
        "Учёт расходов начинается с идентификатора задачи. Для API запишите модель, входные и выходные токены и версию тарифа. Для подписки запишите доступные счётчики или время работы, если точной цены за запрос нет.",
        "Сравнивайте расход на принятый результат. Два запроса и одно ревью могут дать более дешёвую правку, чем пять попыток с пересборкой контекста. Отдельно учитывайте отклонённые прогоны.",
        "Свяжите цифры с циклом Vabes и укажите источник. Если тариф или счётчик неизвестен, оставьте поле пустым до подтверждения."
      ],
      "en": [
        "Cost tracking starts with a task ID. For an API, record the model, input and output tokens, and applicable rate. For a subscription, record available meters or elapsed time when per-request pricing is unavailable.",
        "Compare cost per accepted result. Two requests and a review may be cheaper than five attempts that rebuild context. Track rejected runs separately.",
        "Link figures to the Vabes loop and name the source. Leave an unknown rate or meter blank until confirmed."
      ]
    }
  },
  {
    "id": "agent-security",
    "category": "control",
    "title": {
      "ru": "Права ИИ-агента: как настроить безопасный первый запуск",
      "en": "AI agent permissions: setting up a safe first run"
    },
    "paragraphs": {
      "ru": [
        "Для первой задачи дайте агенту учебный репозиторий и локальные тесты. Опишите, где он может писать, какие команды допустимы и какие действия требуют отдельного решения. Секреты передавайте через предусмотренные настройки окружения.",
        "Проверьте границу на упражнении: попросите подготовить релиз на тестовом проекте. Результат должен содержать дифф, тесты и конкретный запрос на действие, если публикация ещё не согласована.",
        "В Vabes сохраняйте предмет согласования и его границы. Решение о тестовой среде не переносится на рабочую само собой."
      ],
      "en": [
        "For a first task, give the agent a sample repository and local tests. Define writable paths, allowed commands and actions that require a decision. Use the environment’s intended secret configuration.",
        "Exercise the boundary on a test project: ask the agent to prepare a release. Expect a diff, checks and a concrete action request if publishing is still unapproved.",
        "Record the scope and object of approval in Vabes. A decision for staging stays scoped to staging."
      ]
    }
  },
  {
    "id": "prompt-debugging",
    "category": "workflow",
    "title": {
      "ru": "Промпт для отладки: от ошибки до воспроизводимого теста",
      "en": "A debugging prompt that leads to a reproducible test"
    },
    "paragraphs": {
      "ru": [
        "Вместо «почини всё» дайте команду, вход и первую ошибку. Уточните ожидаемое поведение. Если форма падает на кириллице, приложите один пример строки и версию окружения.",
        "Попросите сначала воспроизвести сбой и описать вероятную причину, затем добавить минимальный тест. Запустите тест до и после исправления, чтобы увидеть, что он действительно ловит исходную ошибку.",
        "В Vabes сохраните команду и тест в результате цикла. Если сбой вернётся, новый агент начнёт с готового воспроизведения."
      ],
      "en": [
        "Give the command, input and first error. State the expected behavior. If a form fails on Cyrillic text, include one sample string and the environment version.",
        "Ask for reproduction and a likely cause first, then a minimal test. Run it before and after the fix so you can see that it catches the original bug.",
        "Keep the command and test with the Vabes loop result. If the bug returns, the next agent starts with a reproduction."
      ]
    }
  },
  {
    "id": "ai-workflow-projects",
    "category": "workflow",
    "title": {
      "ru": "Три проекта для практики автоматизации с ИИ",
      "en": "Three projects for practicing AI automation"
    },
    "paragraphs": {
      "ru": [
        "Начните с сайта: агент добавляет страницу, проверка ловит битые ссылки. Затем сделайте внутренний отчёт из CSV: скрипт обрабатывает пустые поля и выдаёт таблицу. Третий проект — бот напоминаний с сухим запуском на учебных данных.",
        "Для сайта критерий — адрес страницы открывается. Для отчёта заранее посчитайте одну строку руками. Для бота проверьте часовой пояс и два одинаковых запуска. Каждый проект учит своей проверке.",
        "В Vabes заведите три отдельные очереди. После практики сравните, где автоматизация экономила время, а где понадобились примеры и ручное решение."
      ],
      "en": [
        "Start with a website: the agent adds a page and checks for broken links. Next build a CSV report: a script handles empty fields and outputs a table. A third project is a reminder bot with a dry run on sample data.",
        "For the site, check that its address opens. For the report, calculate one row by hand. For the bot, check the time zone and two identical runs. Each project teaches a different check.",
        "Use three separate Vabes queues. After practice, compare where automation saved time and where examples or human decisions mattered."
      ]
    }
  },
  {
    "id": "agent-handoff",
    "category": "workflow",
    "title": {
      "ru": "Как передать задачу от одного ИИ-агента другому",
      "en": "How to hand a task from one AI agent to another"
    },
    "paragraphs": {
      "ru": [
        "Хорошая передача занимает несколько строк. Назовите задачу, текущую ветку, изменённые файлы и команду проверки. Отдельно укажите оставшийся риск и один следующий шаг.",
        "Пример: форма отклоняет пустое имя, но поведение при повторной отправке ещё не проверили. Следующему агенту нужен сценарий повторной отправки и ссылка на дифф, чтобы продолжить с того же места.",
        "В карточке Vabes привяжите передачу к версии результата. Если ветка изменилась после ревью, отметьте, какую проверку нужно повторить."
      ],
      "en": [
        "A useful handoff takes a few lines. Name the task, branch, changed files and verification command. Record the remaining risk and one next action separately.",
        "Example: the form rejects blank names, but repeat submission is unchecked. Give the next agent that scenario and the diff so it can resume from the same point.",
        "Tie the Vabes handoff to the result revision. If the branch changed after review, record which check needs repeating."
      ]
    }
  },
  {
    "id": "webinar",
    "category": "workflow",
    "title": {
      "ru": "Практикум Vabes: от идеи до первого проекта с ИИ",
      "en": "Vabes workshop: from an idea to a first AI project"
    },
    "paragraphs": {
      "ru": [
        "На практикуме планируем разобрать небольшой проект бронирования. Начнём с короткого задания, соберём прототип и проверим, что приложение различает свободное и занятое время.",
        "Возьмите свою идею или используйте учебный пример. Подготовьте два сценария, которые можно проверить глазами. Дату и ссылку на запись опубликуем на этой странице, когда они будут подтверждены.",
        "Попробуйте упражнение заранее: опишите пользователя, его действие и ожидаемый результат одной фразой. С этого начнётся работа команды Vabes."
      ],
      "en": [
        "The planned workshop uses a small booking project. We will start with a brief, build a prototype and check that it distinguishes available and occupied slots.",
        "Bring your own idea or use the sample. Prepare two scenarios you can check by hand. This page will carry the date and registration link once confirmed.",
        "Try the first exercise now: describe the user, their action and the expected result in one sentence. That is where the Vabes team starts."
      ]
    }
  }
];

const fieldGuides = {
  "save-ai-tokens": [
    [
      "Дайте агенту рабочий набор файлов",
      "Give the agent a working set",
      "Для ошибки бронирования начните с контракта API, обработчика и одного падающего теста. Длинный лог оставьте в файле и передайте первую ошибку с командой воспроизведения. Запросите итог в трёх строках: что изменилось, что проверено и какой вопрос остался.",
      "For a booking bug, start with the API contract, handler and one failing test. Keep the full log in a file and share the first error with the reproduction command. Ask for three lines covering the change, checks and open question."
    ],
    [
      "Разделяйте постоянный и новый контекст",
      "Separate stable and changing context",
      "При прямом вызове API с поддержкой кэша держите общие инструкции и примеры в начале, а текущий дифф и вопрос — в конце. У OpenAI попадание в кэш требует совпадения начала запроса. Смотрите счётчик кэшированных входных токенов. Кэш меняет цену или задержку повторного чтения, а длину контекста сокращают отбор и сводка.",
      "With a cache-capable API, keep shared instructions and examples first, then add the current diff and question. OpenAI cache hits require a matching prefix. Check the cached input counter. Caching changes repeat-read cost or latency, while selection and summaries shorten context."
    ],
    [
      "Сжимайте историю на границе этапа",
      "Summarize at a milestone",
      "После принятия правки сохраните цель, ограничения, версию кода, проверку и следующий шаг. Когда новый этап почти не зависит от переписки, начните с этой записи. Если отлаживаете ту же ошибку, сохраните воспроизведение и уже отвергнутые гипотезы.",
      "After accepting a change, save the goal, constraints, revision, check and next step. Start the next stage from that record when it barely depends on the chat. Keep the reproduction and rejected hypotheses if you are still debugging the same failure."
    ],
    [
      "Считайте расход до принятого результата",
      "Measure usage per accepted result",
      "Возьмите три однотипные задачи и сравните старый и новый шаблон на одинаковых моделях. Запишите вход, кэш, выход, время, повторы и прохождение тестов. Для подписки без точного счётчика сравните время и число попыток. Оставьте шаблон, если итоговая проверка проходит при меньшем расходе.",
      "Compare old and new briefs on three similar tasks with the same model. Record input, cache, output, time, retries and checks. On a subscription without exact usage, compare time and attempts. Keep the brief if it passes the same checks with less work."
    ]
  ],
  "choose-coding-model": [
    [
      "Быстрый режим для работы с ясной проверкой",
      "Fast mode for work with a clear check",
      "Правка подписи, сортировка списка, форматирование и простой тест обычно укладываются в небольшой контекст. Запустите линтер или целевой тест сразу после правки. Если инструмент умеет делать операцию детерминированно, используйте его для самой операции.",
      "Label edits, list sorting, formatting and simple tests often need little context. Run a linter or targeted test right after the patch. When a deterministic tool can perform the operation, use it for that operation."
    ],
    [
      "Средняя глубина для локальной реализации",
      "Medium effort for scoped implementation",
      "Исправление в нескольких файлах или новая форма требуют понять контракт и соседние сценарии. Дайте модели пример входа и выхода, затронутые файлы и границы. При провале проверки попросите воспроизвести сбой и предложить одну новую гипотезу.",
      "A multi-file fix or a new form needs the contract and adjacent scenarios. Give the model sample inputs and outputs, relevant files and boundaries. If a check fails, ask for a reproduction and one new hypothesis."
    ],
    [
      "Глубокий режим для неоднозначных задач",
      "Deep reasoning for ambiguous work",
      "Для гонки, миграции данных или изменения прав выделите отдельный разбор. Попросите сравнить варианты, назвать возможные потери и предложить проверку отката. Глубину рассуждения выбирайте отдельно от размера модели, если поставщик даёт такую настройку. Значения разных поставщиков напрямую не сравниваются.",
      "Give a race condition, data migration or permissions change a separate analysis step. Ask for alternatives, failure modes and a rollback check. Choose reasoning effort separately from model size when the provider exposes it. Settings are not directly comparable across providers."
    ],
    [
      "Повышайте мощность по сигналу",
      "Escalate when evidence calls for it",
      "Если тесты стабильно проходят и дифф укладывается в задачу, завершите цикл. Если два прогона упёрлись в одну причину, дайте более сильной модели короткий пакет: условия, дифф, первый сбой и проверенные гипотезы. Для рискованной правки подключите отдельное ревью и сохраните итог в карточке Vabes.",
      "When tests pass and the diff fits the task, close the loop. If two runs hit the same cause, give a stronger model a compact packet with constraints, diff, first failure and tried hypotheses. For risky changes, add independent review and record the verdict in Vabes."
    ]
  ]
};

const sources = {
  'save-ai-tokens': [['OpenAI Prompt Caching', 'https://developers.openai.com/api/docs/guides/prompt-caching'], ['Claude Code Costs', 'https://code.claude.com/docs/en/costs']],
  'choose-coding-model': [['OpenAI Reasoning Models', 'https://developers.openai.com/api/docs/guides/reasoning']],
  'obsidian-business-docs': [['Obsidian Help', 'https://obsidian.md/help/']],
  'coding-agent-tools': [['Codex', 'https://openai.com/codex/'], ['Claude Code', 'https://code.claude.com/docs/en/overview'], ['Aider', 'https://aider.chat/docs/'], ['OpenHands', 'https://docs.openhands.dev/overview/introduction'], ['GitHub Actions', 'https://docs.github.com/en/actions']],
  'ci-with-agents': [['GitHub Actions', 'https://docs.github.com/en/actions']],
};

export const lessonEntries = lessons.map(({ id, category, title, paragraphs }) => ({
  route: 'journal/' + id + '/',
  category, title,
  description: Object.fromEntries(Object.entries(paragraphs).map(([lang, items]) => {
    const words = items[0].slice(0, 155).split(' ');
    words.pop();
    return [lang, words.join(' ') + '…'];
  })),
  published: '2026-11-09', updated: '2026-11-09',
  author: { en: 'Vabes team', ru: 'Команда Vabes' }
}));

export function renderLesson(route, lang) {
  const lesson = lessons.find(item => 'journal/' + item.id + '/' === route);
  if (!lesson) return null;
  const t = (en, ru) => tx(lang, en, ru);
  const [intro, exercise, application] = lesson.paragraphs[lang];
  const screenshot = lesson.id === 'vabes-in-practice'
    ? `<figure class="device"><img src="/assets/interface/journal-vabes-${lang}.png" width="1440" height="960" loading="lazy" alt="${t('Vabes overview with fictional projects and their agent loops', 'Обзор Vabes с учебными проектами и их циклами')}"><figcaption>${t('Screenshot from a Vabes demo build. The projects are fictional.', 'Снимок демонстрационной сборки Vabes. Проекты вымышлены.')}</figcaption></figure>`
    : '';
  const walkthrough = lesson.id === 'vabes-in-practice' ? `<section class="content-card">
    <h2>${t('How the parts fit together', 'Как связаны части Vabes')}</h2>
    <dl>
      <dt>${t('Project and queue', 'Проект и очередь')}</dt><dd>${t('The project gives the loop a repository and a goal. The queue holds small steps with their own checks.', 'Проект связывает репозиторий с целью. В очереди лежат небольшие шаги, каждый со своей проверкой.')}</dd>
      <dt>${t('Loops and handoffs', 'Циклы и передача работы')}</dt><dd>${t('A loop carries out an agreed step. The next person or agent receives its change, check output and open questions.', 'Цикл выполняет согласованный шаг. Следующий человек или агент получает изменения, результаты проверки и открытые вопросы.')}</dd>
      <dt>${t('Owner decisions and limits', 'Решения владельца и лимиты')}</dt><dd>${t('When a step needs a decision, keep the question with its options and scope. Read recorded usage alongside the result when the provider reports it.', 'Если шаг требует решения, сохраните вопрос, варианты и границы согласия. Когда поставщик даёт данные о расходе, смотрите их рядом с результатом.')}</dd>
      <dt>${t('Knowledge and learning', 'Знания и обучение')}</dt><dd>${t('Reuse a brief, pattern or skill on the next project. Ask for an explanation of one decision in the diff and try the check yourself.', 'Возьмите задание, паттерн или навык в следующий проект. Попросите объяснить одно решение в коде и повторите проверку сами.')}</dd>
    </dl>
  </section>` : '';
  const fieldGuide = (fieldGuides[lesson.id] || []).map(([titleRu, titleEn, bodyRu, bodyEn]) =>
    `<section class="content-card"><h2>${esc(t(titleEn, titleRu))}</h2><p>${esc(t(bodyEn, bodyRu))}</p></section>`
  ).join('');
  const references = (sources[lesson.id] || []).map(([name, href]) => `<li><a href="${href}">${esc(name)}</a></li>`).join('');
  const related = lessons.filter(item => item.id !== lesson.id && item.id !== 'webinar' && item.category === lesson.category);
  const offset = lessons.indexOf(lesson) % related.length;
  const links = [related[offset], related[(offset + 1) % related.length]].map(item => `<li><a href="${url(lang, 'journal/' + item.id + '/')}">${esc(item.title[lang])}</a></li>`).join('');
  const workshop = lesson.id === 'webinar'
    ? `<a href="${url(lang, 'examples/tennis-app/')}">${t('Open the practice project', 'Открыть учебный проект')}</a>`
    : `<a href="${url(lang, 'journal/webinar/')}">${t('See the Vabes workshop plan', 'Посмотреть программу практикума Vabes')}</a>`;
  return {
    eyebrow: t('Vabes journal', 'Блог Vabes'),
    heading: lesson.title[lang],
    lead: intro,
    body: `<div class="content-stack">
      ${screenshot}
      ${walkthrough}
      ${lesson.id === 'vabes-in-practice' ? `<section class="content-card">
        <h2>${t('How Vabes learns from past runs', 'Как Vabes учится на опыте проектов')}</h2>
        <p>${t('Vabes brings together task events, check results and usage records from connected tools when those tools report them. That history helps you see where an agent got stuck, which prompt needed repeated attempts and which check caught an error.', 'Vabes собирает события циклов, результаты проверок и данные о расходе из подключённых инструментов, когда они их предоставляют. По этой истории видно, где агент застрял, какое задание пришлось повторить и какая проверка поймала ошибку.')}</p>
        <p>${t('We are developing a way to turn reviewed examples from cleaned logs and feedback into updated prompts, skills and lessons. A future run can then start with a better brief and a check that already caught a real problem. The improvement is in the workflow and knowledge library.', 'Мы развиваем процесс, который превращает проверенные примеры из очищенных логов и обратной связи в новые версии промптов, навыков и уроков. Тогда следующий цикл сможет начать с более точного задания и проверки, которая уже поймала реальную ошибку. Так улучшаются рабочий процесс и библиотека знаний.')}</p>
      </section>` : ''}
      <section class="content-card"><h2>${t('Try it on a project', 'Попробуйте на проекте')}</h2><p>${esc(exercise)}</p></section>
      <section class="content-card"><h2>${t('What to keep for the next step', 'Что сохранить для следующего шага')}</h2><p>${esc(application)}</p></section>
      ${fieldGuide}
      ${references ? `<section class="content-card"><h2>${t('Official documentation', 'Официальная документация')}</h2><ul>${references}</ul></section>` : ''}
      <aside class="content-card"><h2>${t('Continue practicing', 'Продолжить практику')}</h2><ul>${links}</ul>${workshop}</aside>
    </div>`
  };
}

