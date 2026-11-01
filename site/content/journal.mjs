/* Bilingual editorial content. Publication and the shared page shell belong to the site builder. */
const localized = (en, ru) => Object.freeze({ en, ru });
const author = localized('Vabes team', 'Команда Vabes');
const entry = (route, category, title, description) => Object.freeze({ route, category, title, description, published: '2026-11-01', updated: '2026-11-01', author });

export const journalEntries = Object.freeze([
  entry('journal/one-clear-loop/', 'workflow',
    localized('Before a second agent, make one loop legible.', 'Прежде чем добавлять второго агента, сделайте понятным один цикл.'),
    localized('A practical guide to one clear coding-agent loop: define the goal, bound the task, keep a queue, review evidence and agree permission boundaries.', 'Как организовать один понятный цикл AI-разработки: определить цель, ограничить задачу, вести очередь, проверять результат и согласовать границы полномочий.')),
  entry('journal/owner-decisions/', 'control',
    localized('An approval that survives the next handoff', 'Согласие, которое сохраняет смысл после передачи задачи'),
    localized('Turn an owner question into a concrete, recorded decision: define the action, review its evidence, preserve its scope and verify the result.', 'Как превратить вопрос владельцу в конкретное решение: определить действие, проверить результат, сохранить границы согласия и подтвердить выполнение.')),
  entry('journal/honest-agent-status/', 'workflow',
    localized('A status you can check', 'Статус, который можно проверить'),
    localized('Separate current work, waiting, checks and acceptance. Use fresh evidence and quiet notifications to understand what an agent actually needs.', 'Разделяйте текущую работу, ожидание, проверки и приёмку. Свежие данные и спокойные уведомления помогают понять, что действительно нужно агенту.'))
]);

function ownerDecisions(lang, link) {
  if (lang === 'ru') return {
    eyebrow: 'ЖУРНАЛ / КОНТРОЛЬ',
    heading: 'Согласие, которое сохраняет смысл после передачи задачи',
    lead: 'Полезное подтверждение точно определяет следующий шаг. Его смысл должен оставаться понятным после паузы, повторной попытки или передачи работы другому исполнителю.',
    body: `<div class="content-stack">
<section class="content-card"><h2>Сначала определите границы самостоятельности</h2>
<p>До начала работы запишите, какой результат нужен и какие действия уже разрешены. Обычные обратимые изменения в согласованных границах могут продолжаться самостоятельно. Если владелец прямо поручил публикацию определённого результата, это поручение уже входит в контекст; ещё один вопрос о том же согласии не добавляет контроля.</p>
<p>Отдельно обозначьте решения о расходах, доступе, рабочей среде и пользовательских данных. Передача вопроса архитектору помогает подготовить варианты, но сама по себе не передаёт ему полномочия владельца. Истечение таймера тоже не становится ответом человека.</p></section>
<section class="content-card"><h2>Принесите на решение конкретный результат</h2>
<p>Перед вопросом выполните подготовку, которая уже разрешена. Покажите изменение, результаты проверки и существенные ограничения. Владелец должен понимать, что именно произойдёт после ответа, с каким объектом и в какой среде.</p>
<ol class="step-list"><li>Назовите действие и его цель: например, опубликовать проверенное изменение на тестовом сайте.</li><li>Дайте ссылку на результат и проверку той версии, которую предлагаете применить.</li><li>Перечислите последствия и предложите понятный выбор: выполнить этот шаг или вернуть результат на доработку.</li></ol>
<p>Вопрос «можно продолжать?» скрывает предмет решения. Короткое «опубликовать проверенное изменение на тестовом сайте; рабочий сайт не менять» задаёт границы, к которым можно вернуться позже.</p></section>
<aside class="content-note"><h2>Минимальная запись решения</h2>
<p>Сохраните идентификатор вопроса, действие и его объект, ссылку на проверяемую версию, ответ владельца, время и состояние выполнения. «Согласовано» и «выполнено» — разные состояния. Для чувствительного действия повторная попытка должна сначала проверить, не выполнено ли оно уже.</p></aside>
<section class="content-card"><h2>Сохраните смысл согласия при изменениях</h2>
<p>Согласие относится к описанному действию и его границам. Если поменялись версия, адрес назначения, расходы или состав данных, сопоставьте изменение с исходным решением. Существенное расширение требует нового вопроса; исправление опечатки в пояснении не должно обнулять действующее согласие.</p>
<p>Пока ответ не получен, сохраните подготовленный результат и контекст. Продолжайте независимую разрешённую работу, если она есть. Важный вопрос должен оставаться доступным, даже когда короткая визуальная подсказка уже исчезла. Повторять одно уведомление при каждом обновлении экрана незачем.</p></section>
<section class="content-card"><h2>После ответа проверьте само действие</h2>
<p>При выполнении проверьте, что вопрос всё ещё действующий, а версия и назначение совпадают с записью. Затем добавьте подтверждение результата: что применено, где это проверить и что осталось незавершённым. При ошибке сохраните уже сделанное и объясните конкретный следующий шаг. Согласие не превращает неудачную попытку в завершённую работу.</p>
<p>Эту запись можно вести в привычном трекере или текстовом файле. Начните с одного важного решения и проверьте, сможет ли другой участник восстановить его смысл без пересказа всей переписки.</p>
<a class="text-link" href="${link('journal/one-clear-loop/')}">Начните с одного понятного цикла →</a><br>
<a class="text-link" href="${link('journal/honest-agent-status/')}">Как читать состояние работы →</a></section>
</div>`
  };
  return {
    eyebrow: 'JOURNAL / CONTROL',
    heading: 'An approval that survives the next handoff',
    lead: 'A useful approval identifies the next action precisely. Its meaning should remain clear after a pause, a retry or a handoff to another agent.',
    body: `<div class="content-stack">
<section class="content-card"><h2>Agree the boundaries before work begins</h2>
<p>Record the intended result and the actions already authorized. Ordinary, reversible work can proceed within that scope. If the owner has explicitly requested publication of a particular result, that request is part of the authority already given. Asking for the same permission again adds little clarity.</p>
<p>Identify separate boundaries for spending, access, production changes and user data. An architect can investigate a question and prepare options. A handoff alone does not give that role the owner's authority, and an elapsed timer cannot supply the owner's answer.</p></section>
<section class="content-card"><h2>Bring a concrete result to the decision</h2>
<p>Complete the preparation that is already authorized before asking. Show the proposed change, relevant checks and material limitations. The owner should be able to tell exactly what will happen after approval, to which object and in which environment.</p>
<ol class="step-list"><li>Name the action and its target, such as publishing the reviewed change to a staging site.</li><li>Link to the result and evidence for the specific revision you propose to apply.</li><li>Explain the consequences and offer a clear choice: perform that step or return the result for changes.</li></ol>
<p>“May I continue?” leaves the decision undefined. “Publish the reviewed change to staging; keep production unchanged” establishes a boundary someone can check later.</p></section>
<aside class="content-note"><h2>A minimal decision record</h2>
<p>Keep a question identifier, the action and target, a reference to the reviewed revision, the owner's answer, its time and the execution state. Approved and executed are different states. Before retrying a sensitive action, check whether it has already happened.</p></aside>
<section class="content-card"><h2>Preserve the scope through changes</h2>
<p>Approval applies to the described action and its boundaries. If the revision, destination, cost or data changes, compare the new proposal with that record. A material expansion needs another decision; correcting a typo in the explanation should not erase valid approval.</p>
<p>While waiting, preserve the prepared result and context. Continue independent, authorized work where possible. Keep the important question accessible after a brief visual cue disappears. Repeating the same notification on every screen refresh does not make the decision easier.</p></section>
<section class="content-card"><h2>Verify execution after the answer</h2>
<p>Before execution, check that the question remains current and its revision and target still match. Then record what was applied, where it can be inspected and what remains incomplete. If the attempt fails, preserve what already happened and explain the next concrete step. Approval does not turn a failed attempt into completed work.</p>
<p>A familiar tracker or text file can hold this record. Start with one important decision and check whether another person can reconstruct it without retelling the entire conversation.</p>
<a class="text-link" href="${link('journal/one-clear-loop/')}">Start with one clear loop →</a><br>
<a class="text-link" href="${link('journal/honest-agent-status/')}">Read the state of the work →</a></section>
</div>`
  };
}

function honestStatus(lang, link) {
  if (lang === 'ru') return {
    eyebrow: 'ЖУРНАЛ / РАБОЧИЙ ПРОЦЕСС',
    heading: 'Статус, который можно проверить',
    lead: 'Полезный статус объясняет, что известно сейчас, насколько свежи данные и какое действие требуется. Бурная активность и принятый результат отвечают на разные вопросы.',
    body: `<div class="content-stack">
<section class="content-card"><h2>Начните с наблюдаемого факта</h2>
<p>Работающий процесс подтверждает наличие процесса. Чтобы назвать текущую задачу, нужна связь с её назначением или актуальным этапом. Прошлая успешная проверка не доказывает, что агент выполняет тесты прямо сейчас, а роль «ревьюер» сама по себе не описывает текущую операцию.</p>
<p>Если этап неизвестен, так и укажите: исполнитель работает, подробностей о текущем шаге нет. У записи полезно сохранять источник и время. При потере связи последнее состояние становится последним известным состоянием, а не уверенным описанием настоящего.</p></section>
<section class="content-card"><h2>Разделите работу и её подтверждение</h2>
<div class="data-table-wrap"><table class="data-table"><caption>Разные состояния требуют разных доказательств</caption><thead><tr><th scope="col">Состояние</th><th scope="col">Что оно означает</th><th scope="col">Что проверить</th></tr></thead><tbody>
<tr><th scope="row">В работе</th><td>Выполняется назначенная задача</td><td>Актуальная задача и текущий запуск</td></tr>
<tr><th scope="row">Ожидание</th><td>Следующий шаг сейчас недоступен</td><td>Причина и условие продолжения</td></tr>
<tr><th scope="row">Проверено</th><td>Конкретная проверка пройдена</td><td>Какая проверка и для какой версии</td></tr>
<tr><th scope="row">Опубликовано</th><td>Изменение применено в указанной среде</td><td>Подтверждение применения и адрес</td></tr>
<tr><th scope="row">Принято</th><td>Владелец сопоставил результат с критериями</td><td>Решение о приёмке и оставшиеся ограничения</td></tr>
</tbody></table></div>
<p>Один общий зелёный индикатор легко смешивает эти состояния. Сохраняйте разницу в карточке задачи, отчёте и передаче работы. Запись «тесты пройдены» полезнее, если рядом названы сценарий и проверенная версия.</p></section>
<section class="content-card"><h2>Покажите причину ожидания без догадок</h2>
<p>Пустая очередь, вопрос человеку, недоступный ресурс и лимит провайдера требуют разных действий. Для лимита используйте подтверждённое сообщение провайдера. Время возобновления имеет смысл показывать, когда оно известно из источника; неизвестный остаток не стоит превращать в красивый процент.</p>
<p>Вопрос владельцу должен объяснять, какое решение разблокирует работу. Сохраните ответ отдельно от технической ошибки. Бесконечные повторные попытки без новой информации не заменяют ни исправление причины, ни решение человека.</p></section>
<section class="content-card"><h2>Уведомляйте о перемене, сохраняйте контекст</h2>
<p>Обновление экрана ещё не означает новое событие. Свяжите короткую подсказку с устойчивым идентификатором задачи или вопроса. Повторный опрос того же состояния не должен продлевать уведомление; повторное открытие панели не должно объявлять старую работу новым успехом.</p>
<p>После исчезновения значка текст важной ошибки или вопроса остаётся доступным до обработки. Звук и движение подчиняются выбранным настройкам. Сама анимация показывает характер спутника, а сведения о работе опираются на подтверждённое состояние.</p></section>
<aside class="content-note"><h2>Проверка одной карточки</h2>
<p>Попробуйте за минуту ответить: что происходит, откуда это известно, когда данные обновились и что нужно сделать дальше? Если одного ответа нет, отметьте пробел прямо. Честное «нет данных» помогает выбрать следующий шаг.</p></aside>
<section class="content-card"><h2>Завершайте передачу доказательством</h2>
<p>Короткая передача содержит изменение, место просмотра, выполненные проверки, ограничения и следующий шаг. Очередь, текущий запуск и результат должны ссылаться на одну задачу. Количество итераций помогает разбирать ход работы, но не заменяет приёмку полезного результата.</p>
<a class="text-link" href="${link('journal/owner-decisions/')}">Как сохранить смысл решения владельца →</a><br>
<a class="text-link" href="${link('journal/one-clear-loop/')}">Построить первый понятный цикл →</a></section>
</div>`
  };
  return {
    eyebrow: 'JOURNAL / WORKFLOW',
    heading: 'A status you can check',
    lead: 'A useful status explains what is known now, how fresh the evidence is and what action is needed. Busy activity and accepted work answer different questions.',
    body: `<div class="content-stack">
<section class="content-card"><h2>Start with an observed fact</h2>
<p>A running process establishes that a process exists. Naming its current task needs a connection to the assignment or observed phase. A past successful check does not establish that tests are running now, and the role “reviewer” does not describe the current operation by itself.</p>
<p>When the phase is unknown, say so: the agent is running, but its current step is unavailable. Preserve the source and time of the observation. After a connection is lost, the last state becomes the last known state, rather than a confident description of the present.</p></section>
<section class="content-card"><h2>Separate work from its evidence</h2>
<div class="data-table-wrap"><table class="data-table"><caption>Different states need different evidence</caption><thead><tr><th scope="col">State</th><th scope="col">Meaning</th><th scope="col">Evidence to inspect</th></tr></thead><tbody>
<tr><th scope="row">Working</th><td>An assigned task is being performed</td><td>The current assignment and run</td></tr>
<tr><th scope="row">Waiting</th><td>The next step is unavailable</td><td>The reason and condition for resuming</td></tr>
<tr><th scope="row">Checked</th><td>A specific check passed</td><td>The check and revision it covered</td></tr>
<tr><th scope="row">Published</th><td>A change reached a named environment</td><td>The deployment confirmation and address</td></tr>
<tr><th scope="row">Accepted</th><td>The owner reviewed the result against its criteria</td><td>The acceptance decision and remaining limitations</td></tr>
</tbody></table></div>
<p>A single green indicator can blur these states. Keep the distinction in the task card, report and handoff. “Tests passed” becomes more useful when it names the scenario and revision actually checked.</p></section>
<section class="content-card"><h2>Explain waiting without guessing</h2>
<p>An empty queue, an owner question, an unavailable resource and a provider limit need different responses. Use confirmed provider evidence for a limit. Show a resume time when the source provides one; an unknown remaining allowance should not become an attractive percentage.</p>
<p>An owner question should identify the decision that would unblock the task. Keep that answer distinct from a technical failure. Repeating attempts without new information cannot replace either fixing the cause or obtaining a decision.</p></section>
<section class="content-card"><h2>Notify on change and preserve context</h2>
<p>A screen refresh is not a new event. Tie a brief cue to a stable task or question identity. Polling the same state must not extend the notification, and reopening a panel must not celebrate old work as a new success.</p>
<p>After an icon disappears, the important error or question remains accessible until handled. Sound and motion follow the chosen preferences. Animation gives the companion character; claims about work need confirmed state.</p></section>
<aside class="content-note"><h2>A one-card check</h2>
<p>Can you answer what is happening, where that information came from, when it was refreshed and what should happen next? If an answer is missing, mark the gap explicitly. An honest “no data” helps identify the next useful action.</p></aside>
<section class="content-card"><h2>Close the handoff with evidence</h2>
<p>A short handoff names the change, where to inspect it, checks performed, limitations and the next step. The queue entry, current run and result should refer to the same task. Iteration counts help investigate a run; they do not replace acceptance of a useful result.</p>
<a class="text-link" href="${link('journal/owner-decisions/')}">Keep owner decisions understandable →</a><br>
<a class="text-link" href="${link('journal/one-clear-loop/')}">Build the first clear loop →</a></section>
</div>`
  };
}

export function renderJournalArticle(route, lang = 'en') {
  const item = journalEntries.find(item => item.route === route);
  if (!item || route === 'journal/one-clear-loop/') return null;
  const locale = lang === 'ru' ? 'ru' : 'en';
  const link = target => '/' + (locale === 'ru' ? 'ru/' : '') + target;
  const content = route === 'journal/owner-decisions/' ? ownerDecisions(locale, link) : honestStatus(locale, link);
  return { title: item.title[locale], description: item.description[locale], ...content };
}
