import { LOCAL_CITY_LINES } from './cityHumanLines.ts';

export const CITY_STYLES = {
  playful: 'С юмором',
  mischievous: 'Хулиганы',
  respectful: 'Уважительно',
  professional: 'По делу',
} as const;

export type CityStyle = keyof typeof CITY_STYLES;
export type CityCueKind = 'work' | 'peer' | 'alert' | 'decision' | 'progress' | 'complete' | 'handoff' | 'fixed' | 'deployed' | 'idle';

export interface CityCue {
  heroId: string;
  kind: CityCueKind;
  action?: string;
  /** Physical animation for scene audio; action remains the factual caption/voice intent. */
  sceneAction?: string;
  actionLabel?: string;
  partnerId?: string;
  projectName?: string;
  reply?: boolean;
  leadAudible?: boolean;
  manual?: boolean;
}

type HeroVoice = {
  name: string;
  playful: string;
  mischievous: string;
  respectful: string;
  professional: string;
  tip: string;
  pitch: number;
};

const HEROES: Record<string, HeroVoice> = {
  '01-vabes': {
    name: 'Vabes', playful: 'У нас был план. Потом план увидел стройку.',
    mischievous: 'На работе я архитектор. После сборки — подозреваемый в организации дискотеки.',
    respectful: 'Давайте сверим следующий шаг и договоримся, как его проверить.',
    professional: 'Уточняю границы задачи и критерий приёмки.',
    tip: 'Начните с результата, который можно проверить одним действием.', pitch: .92,
  },
  '02-bid': {
    name: 'Bik', playful: 'Молоток большой. Изменение должно быть маленьким.',
    mischievous: 'В клубе я вышибала. Выбиваю только крошки из клавиатуры.',
    respectful: 'Перед изменением проверю, как вернуться к рабочей версии.',
    professional: 'Проверяю сборку и путь отката.',
    tip: 'Проверьте путь отката до выкладки, пока рабочая версия доступна.', pitch: .86,
  },
  '03-ada': {
    name: 'Ada', playful: 'Я попросила ровно один тест. Он привёл семью.',
    mischievous: 'Пенная атака прошла тесты. Напарник просил прогнать ещё раз.',
    respectful: 'Сначала воспроизведу ошибку, чтобы у команды был общий пример.',
    professional: 'Воспроизвожу ошибку и проверяю исправление.',
    tip: 'Сначала напишите короткий тест, который воспроизводит ошибку.', pitch: 1.05,
  },
  '04-ori': {
    name: 'Ori', playful: 'Это обходной путь. Главный путь ещё в лифте.',
    mischievous: 'Я маленькая точка в большом заговоре против последней вафли.',
    respectful: 'Подскажу, с какого участка удобнее начать.',
    professional: 'Сверяю зависимости и порядок действий.',
    tip: 'Проверяйте зависимости до того, как раздавать задачи параллельно.', pitch: .97,
  },
  '05-evi': {
    name: 'Evi', playful: 'Я прикрою. А потом спрошу, где инструкция.',
    mischievous: 'Контроль на входе: скуку сдаём в гардероб, снежки оставляем.',
    respectful: 'Прикрою напарника и проверю, что мы не пропустили важное.',
    professional: 'Проверяю границы доступа и защиту данных.',
    tip: 'Выдавайте инструментам только те права, которые нужны для задачи.', pitch: 1.03,
  },
  '06-sofa': {
    name: 'Sofa', playful: 'Записала решение. Теперь оно официально переживёт кофе.',
    mischievous: 'В протоколе написано: все танцевали добровольно. Камера почему-то запотела.',
    respectful: 'Сохраню договорённость, чтобы к ней можно было вернуться.',
    professional: 'Фиксирую решение и следующий шаг.',
    tip: 'Записывайте, почему приняли решение и когда его пересмотреть.', pitch: 1.02,
  },
  '07-pip': {
    name: 'Pip', playful: 'Я нашёл угол. Ошибка нашла меня первой.',
    mischievous: 'Я ничего не трогал. Это пена сама нажала на курок.',
    respectful: 'Попробую крайний случай и покажу, что получится.',
    professional: 'Проверяю пустой и пограничный ввод.',
    tip: 'Проверьте пустой ввод, самое большое значение и повторное действие.', pitch: 1.15,
  },
  '08-patch': {
    name: 'Patch', playful: 'У меня есть заплатка. Сначала познакомлю её с тестами.',
    mischievous: 'Pip всё начал. Я всего лишь улучшил дальность доставки.',
    respectful: 'Сверю, как изменение ведёт себя в соседних частях проекта.',
    professional: 'Проверяю совместимость и обработку ошибок.',
    tip: 'После исправления проверьте обычный сценарий и тот, который сломался.', pitch: 1.09,
  },
  '09-adam': {
    name: 'Adam', playful: 'Держите инструмент двумя руками. Шутку можно одной.',
    mischievous: 'Братья под присмотром. Присмотр только что убежал за братьями.',
    respectful: 'Разложу работу на части, чтобы каждый знал свою задачу.',
    professional: 'Сверяю план проверки и распределение работ.',
    tip: 'Для каждого совместного шага назовите исполнителя и результат.', pitch: .94,
  },
};

const COMEDY: Record<string, string> = {
  chessBreak: 'Я не проиграл. Я просто сдаю площадку королю в аренду.',
  heatBreak: 'По прогнозу жарко. По факту мой веер просит свой веер.',
  benchNap: 'Закрыл глаза, чтобы лучше видеть план. План всё понял.',
  waterBreak: 'Кулер сказал «бульк». Наконец-то понятная документация.',
  canteenToast: 'За тех, кто допил чай до того, как чай ушёл в следующий спринт.',
  kioskSnack: 'Автомат выдал вафлю. Заявку на конфету, видимо, вернули в работу.',
  kioskJam: 'Вафля застряла на деплое. Позовите второго специалиста.',
  tableBlueprint: 'Чертёж вверх ногами. Зато крыша сразу на рабочем столе.',
  lunchThief: 'Это не кража обеда. Я просто тестировал перенос ланч-бокса.',
  portableQueue: 'Я занял очередь в начале смены. Просто очень медленно шёл.',
  helmetMixup: 'Моя каска думала быстрее. Можно вернуть её вместе с мыслями?',
  tapeTangle: 'Рулетка теперь измеряет глубину наших отношений.',
  coinFumble: 'Жетон выполнил аварийное приземление. Я почти поймал!',
  soapSurprise: 'У мыла отличный план выхода. Даже у меня такого нет.',
  bottleFlip: 'Бутылка встала. Запишите это как единственную успешную поставку до обеда.',
  excavate: 'Ковш поднял всё. Кроме вопроса о том, кто будет засыпать яму.',
  mixConcrete: 'Мешалка опять принесла круговое решение.',
  paintStencil: 'Трафарет ровный. Рука творческая.',
  compactRoad: 'Каток решил спор. Все аргументы стали одинаково плоскими.',
  rollAsphalt: 'Разгладил дорогу. Теперь бы так же разгладить расписание.',
  loadAggregate: 'Погрузчик просил подержать один камешек. Вон ту гору.',
  hoistGirder: 'Балка на высоте. Моё спокойствие осталось внизу.',
  pourFoundation: 'Фундамент залили. Договорились не оставлять в нём подписи.',
  surveyTripod: 'Штатив видит ровно. Дайте ему посмотреть на наш график.',
  cutTile: 'Плитку отрезали. Перерыв резать никто не договаривался.',
  checkLevel: 'Пузырёк по центру. Единственный сегодня сошёлся с планом.',
  sprayWash: 'Пыль ушла. Напарник тоже, но ненадолго.',

  prefab: 'Префабрикатор закончил первый модуль. Кнопку «ещё один» он нашёл сам.',
  teamSaw: 'Считаем вместе. Раз, два, пила, кофе. Кто сбился?',
  teamBeam: 'Балку держим по краям. Шутки — строго посередине.',
  pairCode: 'Пишу одну строку. Напарник уже открыл к ней три комментария.',
  repairAssist: 'Держи ключ. Если не подойдёт, у нас ещё два и запасной план.',
  siteShield: 'Щит на месте. Почему он пропускает замечания по коду?',
  liftModule: 'Поднимаем на три. Кто снова начал со слова «четыре»?',
  syncWiring: 'Синий к синему. Прекрасно. Почему их теперь пять?',
  reprimand: 'Даю рабочее замечание. Пункт первый — верните мне рулетку.',
  playBump: 'Это был дружеский толчок. Гравитация приняла его слишком всерьёз.',
  shieldBuddy: 'Я тебя прикрою. Но за последнюю печеньку отвечаешь сам.',
  whoops: 'Каска упала. Отлично, теперь проверим и защиту каски.',
  bananaSlip: 'Это не падение. Это внеплановая проверка покрытия.',
  rubberDuck: 'Объяснил ошибку утке. Утка попросила минимальный пример.',
  tapeTrap: 'Лента на месте. Напарник тоже. Неожиданно крепкая интеграция.',
  secretHandshake: 'Секретное рукопожатие. Не запишите его в открытую документацию.',
  hammer: 'Если не входит, сначала проверь размер. Молоток это тоже понял.',
  saw: 'Отмерил семь раз. На восьмой позвал напарника.',
  drill: 'Тихо. Дрель пытается сосредоточиться.',
  paint: 'Цвет называется «почти высохло». Не трогать!',
  crate: 'Это коробка с инструментами. Кто упаковал сюда кота?',
  weld: 'Искры по плану. Объятия после того, как остынет.',
  blueprint: 'Чертёж вверх ногами. Значит, начинаем с крыши?',
  test: 'Кнопка есть. Сначала выясню, что она считает нажатием.',
  sweep: 'Пыль вынесла замечание. Теперь выношу пыль.',
  spar: 'Раунд до первого замечания по технике безопасности!',
  feint: 'Внимание, финт! Эй, кто предупредил второй раз?',
  airkick: 'Удар по воздуху. Воздух попросил реванш.',
  mimic: 'Я не передразниваю. Я делаю обзор походки.',
  snowball: 'Снежок прошёл проверку. Напарник пока нет.',
  prankBox: 'На коробке написано «не открывать». Вот же удобная ручка!',
  rockPaper: 'Камень, ножницы, бумага. Кто снова достал скотч?',
  raceFlag: 'На старт. Первый до чертежа моет кисти!',
  shoulderTap: 'Стучу по плечу. Звонок у этой модели не предусмотрен.',
  fistbump: 'Есть контакт! Вот бы интеграции так же быстро.',
  handoff: 'Подхвати коробку. Самооценка у неё тяжелее содержимого.',
  dance: 'Так выглядит успешная сборка, если у неё есть ноги.',
};

const WORK_TIPS: Record<string, string> = {
  excavate: 'Сверьте контуры площадки с чертежом перед началом этапа.',
  hoistGirder: 'Назначьте одного героя подавать общий сигнал бригаде.',
  surveyTripod: 'Сверьте замеры по двум независимым ориентирам.',
  cutTile: 'Проверьте размер на пробной детали перед серией.',
  checkLevel: 'Отметьте исходную точку, чтобы сравнивать измерения.',
  prefab: 'Проверьте один готовый модуль на месте установки, прежде чем выпускать остальные.',
  teamSaw: 'Назначьте одного человека подавать сигнал перед каждым общим движением.',
  teamBeam: 'Разделите перенос на три шага — поднять, пройти и опустить по сигналу.',
  pairCode: 'Один пишет, второй проверяет результат. Через короткий интервал поменяйтесь.',
  repairAssist: 'Повторите исходный сценарий после ремонта, чтобы сравнить результат.',
  siteShield: 'Отметьте границу безопасной зоны до начала работы.',
  liftModule: 'Проверьте опоры и путь переноса до того, как поднимать модуль.',
  syncWiring: 'Подпишите оба конца соединения и отдельно проверьте каждый канал.',
  scan: 'Проверьте предположение на одном коротком примере.',
  inspect: 'Запишите, что вы проверили и какой результат увидели.',
  test: 'Начните с одного сценария, где результат точно известен.',
  blueprint: 'Сначала согласуйте границы задачи и критерий готовности.',
  cable: 'Проверьте, что произойдёт при обрыве связи или повторе запроса.',
  weld: 'Проверяйте место соединения отдельно от каждой детали.',
  measure: 'Зафиксируйте исходное измерение, чтобы потом увидеть разницу.',
  repair: 'Повторите проверку после ремонта в тех же условиях.',
};

const EVENTS: Partial<Record<CityCueKind, { playful: string; respectful: string; professional: string }>> = {
  alert: {
    playful: 'Табло подняло бровь. Заглянем, пока не подняло вторую.',
    respectful: 'Табло сообщает о проблеме. Посмотрите детали, когда сможете.',
    professional: 'Табло сообщает о проблеме. Откройте детали события.',
  },
  decision: {
    playful: 'Мяч у владельца. Мы его даже подписали.',
    respectful: 'Команде нужен ваш ответ, чтобы продолжить.',
    professional: 'На табло есть вопрос, ожидающий решения владельца.',
  },
  progress: {
    playful: 'Табло обновилось. Даже чертёж приосанился.',
    respectful: 'На табло есть обновление по проекту.',
    professional: 'Получено обновление по проекту.',
  },
  complete: {
    playful: 'Готово! Кто теперь будет хранить пустую коробку от болтов?',
    respectful: 'Поздравляю команду. Проект достиг ста процентов готовности.',
    professional: 'Готовность проекта на табло достигла ста процентов.',
  },
  handoff: {
    playful: 'Передача принята. Чертёж просит обращаться с ним бережно.',
    respectful: 'Команда передала эстафету. Сверим следующий шаг.',
    professional: 'Передача отмечена. Следующий шаг можно сверить в табло.',
  },
};

const BREAK_CAPTIONS: Record<string, string> = {
  chessBreak: 'Сыграем короткую партию на перерыве.',
  heatBreak: 'У кулера можно немного остыть.',
  benchNap: 'Отдохну на скамейке перед следующей сменой.',
  waterBreak: 'Сделаю короткую паузу у воды.',
  canteenToast: 'Небольшой перерыв вместе с напарником.',
  kioskSnack: 'Забираю перекус в зоне отдыха.',
  kioskJam: 'Перекус застрял. Проверим выдачу вдвоём.',
  tableBlueprint: 'Сверим разметку за столом, прежде чем возвращаться.',
  lunchThief: 'Проверим, чей это обед.',
  portableQueue: 'Пропускаю напарника вперёд.',
  helmetMixup: 'Сверяю маркировку каски.',
  tapeTangle: 'Складываем рулетку вместе.',
  coinFumble: 'Жетон выпал. Подниму его.',
  soapSurprise: 'Поймаю мыло, пока оно не укатилось.',
  bottleFlip: 'Возвращаю бутылку на место.',
};

const PEER_REPLIES: Record<string, string> = {
  chessBreak: 'Король согласен. Но с вас шахматный налог печеньем.',
  canteenToast: 'За ту кружку, которую ещё никто не потерял.',
  kioskJam: 'Я нажал «выдать». Автомат услышал «выдать комментарий».',
  tableBlueprint: 'Отлично. Теперь дом можно строить и снизу, и сверху.',
  lunchThief: 'Перенос отменён владельцем обеда.',
  portableQueue: 'Тогда я занял за вами ещё вчера.',
  helmetMixup: 'Твоя каска теперь знает, где мои ключи.',
  tapeTangle: 'Предлагаю развязать узел и больше не мерить дружбу в метрах.',

  handoff: 'Коробку принял. Самооценку поставлю отдельно.',
  snowball: 'Отметил попадание. Снег уже приложен к отчёту.',
  whoops: 'Поймал каску. Каска требует отдельную благодарность.',
  tapeTrap: 'Рулетка захватила мой рукав. Считайте это общим измерением.',
  dance: 'Успешная сборка? У меня правая нога ещё на проверке.',
  raceFlag: 'До чертежа добегу. Кисти уже записались на мойку.',
  reprimand: 'Возвращаю рулетку. Замечание замерю по ней же.',
  rockPaper: 'Скотч — официально вне соревнований. Переиграем.',
  fistbump: 'Контакт подтверждаю. Подпись ставлю кулаком.',
  mimic: 'Тогда я тоже проведу обзор. Начну с твоего поклона.',
  spar: 'Раунд принят. Каску за смелость не снимаю.',
  playBump: 'У меня теперь два сценария — стоять и стоять крепче.',
  shieldBuddy: 'Спасибо. Под щитом даже тесты проходят увереннее.',
  rubberDuck: 'Утка права. Покажи входные данные и выход.',
  bananaSlip: 'Участок записал. Покрытие попросило реванш.',
  prankBox: 'Я уже добавил эту пружину в список зависимостей.',
  secretHandshake: 'Договорились. Повторять буду только после кофе.',
};

type TownExchange = readonly [lead: string, reply: string, calmLead: string, calmReply: string];

const TOWN_EXCHANGES: Record<string, TownExchange> = {
  bananaToss: [
    'Эй, соседняя бригада! Ловите банан. Он по накладной числится дроном.',
    'Поймал! У вашего дрона кожура, а серийного номера нет.',
    'Лови банан. Предлагаю перерыв.',
    'Поймал. Поделимся на перерыве.',
  ],
  whipCrack: [
    'Щёлк! Это мой новый способ закрывать спор. Щёлкает только по воздуху.',
    'Воздух возражений не подал. А мне всё-таки больше нравится свисток.',
    'Сигнал показан на свободной площадке.',
    'Сигнал услышан. Площадка свободна.',
  ],
  shareGingerbread: [
    'Мир? У меня пряник. По чертежу его хватает на две бригады.',
    'Мир. Ломаем пополам по линии сгиба, как настоящие инженеры.',
    'Предлагаю перемирие. Разделим пряник?',
    'Договорились. Делим поровну.',
  ],
  teamCheer: [
    'Наша бригада плюс ваша бригада. Получается две каски и один повод хлопать!',
    'И общий перерыв. Теперь это официально союз двух кружек.',
    'Хорошо сработались. Спасибо соседней бригаде.',
    'И вам спасибо. Продолжаем вместе.',
  ],
  rivalryCall: [
    'Эй, соседи! Кто соберёт самый ровный угол, выбирает музыку на перерыве.',
    'Принимаем. Только угол меряет уровень, а не ваша бабушка.',
    'Давайте сравним, у кого разметка точнее.',
    'Договорились. Возьмём один и тот же уровень.',
  ],
  waterPlant: [
    'Глоток воды для зелёного стажёра. Статус смены — зазеленел.',
    'Стажёр просит отметить в отчёте: ему хватило одного глотка.',
    'Поливаю растение.',
    'Вода дошла до корней.',
  ],
  prunePlant: [
    'Секатором убираю сухую ветку. Растение просило лёгкую стрижку.',
    'Передай ему зеркало. Пусть проверит, ровно ли сзади.',
    'Убираю сухую ветку.',
    'Ветка убрана, молодые побеги целы.',
  ],
  fertilizePlant: [
    'Подкормка для цветка. По заявке ему обещали карьерный рост.',
    'Кадровая служба согласовала ровно одну мерную ложку.',
    'Добавляю отмеренную подкормку.',
    'Подкормка внесена. Отмечаю дату.',
  ],
};

const ACTION_HINTS: Array<[RegExp, string, string]> = [
  [/prefab|fabricat/i, 'Префабрикатор готовит детали. Проверим посадку перед монтажом.', 'Префабрикатор греется. Детали уже репетируют выход.'],
  [/team.*saw|saw.*team|beam|carry/i, 'Держим деталь с двух сторон. Поднимаем по сигналу.', 'Поднимаем на три. Кто сказал четыре?'],
  [/code|coding|terminal|stack/i, 'Сверим зависимости и запустим короткую проверку сборки.', 'Пишу одну строку. Остальные пока на совещании.'],
  [/shield|guard|defen/i, 'Прикрываю напарника. Пусть спокойно закончит проверку.', 'Щит включён. Сарказм всё равно проходит.'],
  [/reprimand|scold/i, 'Остановимся на секунду и договоримся, кто что делает.', 'План говорит «согласовано». Молоток говорит «а можно ещё раз?».'],
  [/bump|trip|whoops|rescue/i, 'Подхвачу напарника и освобожу проход.', 'Ничего, походка «неожиданный бордюр» тоже считается.'],
];

const ownText = (lines: Record<string, string>, action: string) => Object.prototype.hasOwnProperty.call(lines, action) ? lines[action] : undefined;

export const cityHero = (id: string): HeroVoice | undefined => Object.prototype.hasOwnProperty.call(HEROES, id) ? HEROES[id] : undefined;

const LOCAL_ROLES: Readonly<Record<string, readonly [string, string, string]>> = LOCAL_CITY_LINES.roles;
const LOCAL_QUIPS: Readonly<Record<string,readonly string[]>> = LOCAL_CITY_LINES.quips;
const LOCAL_EXTRAS: Readonly<Record<string,string>> = LOCAL_CITY_LINES.hardware;
const LOCAL_EVENTS: Readonly<Partial<Record<CityCueKind, string>>> = LOCAL_CITY_LINES.events;
const LOCAL_PAIRS = new Map<string, readonly [string, string]>(LOCAL_CITY_LINES.pairs.map(([action, pip, ada]) => [action, [pip, ada]]));

export function localCityRoleLine(heroId: string, style: CityStyle, ordinal = 0): string | undefined {
  const profile = LOCAL_ROLES[heroId];
  return profile?.[style === 'playful' || style === 'mischievous' ? 0 : ordinal % 2 + 1];
}

const SHORT_WORK: Readonly<Partial<Record<string, readonly [direct: string, playful: string]>>> = {
  calibrateGate: ['Сверяем стык.', 'Ровно. Уровень аж прищурился.'],
  releaseLever: ['Проверяем перед пуском.', 'Пуск по плану. Рычаг, без импровизаций.'],
  patchPanel: ['Ставлю фикс.', 'Патч на месте. Тесты, ваш выход.'],
  probeFoundation: ['Проверяю основание.', 'Тук-тук. Фундамент, это ревью.'],
  hammer: ['Креплю узел.', 'Фиксирую. Буквально.'],
  saw: ['Пилю.', 'Пилю. Отступы потом.'],
  teamSaw: ['Пилим по метке.', 'Пилим вдвоём. Споры о стиле после.'],
  test: ['Гоняю тесты.', 'Гоняю тесты. Багу уже выдали номерок.'],
  pairCode: ['Пишем и проверяем.', 'Пилю. Ревью уже дышит в затылок.'],
  repairAssist: ['Ставим фикс.', 'Фикс на месте. Теперь не дышим… запускаем тест.'],
  blueprint: ['Сверяю план.', 'Сверяю план. Кофе в критическом пути.'],
  inspect: ['Смотрю, что готово.', 'Проверяю. «У меня работает» не засчитывается.'],
  cable: ['Проверяю связь.', 'Стыкую. Лишь бы не по Bluetooth.'],
  prefab: ['Собираем модуль.', 'Собираем модуль. Кнопка одна, соблазнов два.'],
};

const SHORT_SOCIAL: Readonly<Partial<Record<string, readonly [lead: string, reply?: string]>>> = {
  canteenToast: ['Кофе на двоих?', 'Мне без сахара.'],
  kioskSnack: ['Вафля прошла приёмку.'],
  shareGingerbread: ['Пряник пополам?', 'Только без замеров.'],
  fistbump: ['Дай пять!', 'Есть контакт.'],
  highfive: ['Дай пять!', 'Есть контакт.'],
};

export function pickCityLine(cue: CityCue, style: CityStyle, ordinal: number): { text: string; tip: boolean } | null {
  const hero = cityHero(cue.heroId);
  if (!hero) return null;
  if (cue.kind === 'peer' && cue.action === 'clubFoam') return {
    text: style === 'professional' ? 'Перерыв у клуба.' : cue.reply ? 'Это была пенная дипломатия? Я вызываю полотенце.' : 'Пенный патч! Ой. Попал прямо в хорошее настроение.', tip: false,
  };
  if (cue.kind === 'peer' && cue.action === 'clubCourier') return {
    text: style === 'professional' ? 'Обменялись посылкой на перерыве.' : cue.reply ? 'Посылку проверил. Внутри один хитрый курьер.' : 'Срочная доставка! В коробке вафля. Коробку не возвращать.', tip: false,
  };
  if (style === 'mischievous') style = 'playful';
  const profile = LOCAL_ROLES[cue.heroId];
  const feminine = cue.heroId === '03-ada' || cue.heroId === '05-evi' || cue.heroId === '06-sofa';
  if (cue.kind === 'fixed') return {text:style === 'playful' ? (feminine ? 'Зафиксила.' : 'Зафиксил.') : 'Исправление внесено.',tip:false};
  if (cue.kind === 'deployed') return {text:style === 'playful' ? (feminine ? 'Задеплоила.' : 'Задеплоил.') : 'Деплой прошёл.',tip:false};
  if (cue.action === 'cycleStart') return {text:'Приступаю.',tip:false};
  if (cue.kind === 'work' && cue.action === 'projectWork') return {text:'На площадке.',tip:false};
  const work = cue.kind === 'work' && cue.action ? SHORT_WORK[cue.action] : undefined;
  if (work) return {text: work[style === 'playful' && ordinal % 4 === 1 ? 1 : 0],tip:false};
  if (cue.kind === 'decision') return {text:'Нужен ваш ответ.',tip:false};
  if (cue.kind === 'complete') return {text:'Готово. Сто процентов.',tip:false};
  if (cue.kind === 'handoff') return {text:'Передано на следующий этап.',tip:false};
  if (cue.kind === 'progress') return {text:'Есть прогресс.',tip:false};
  if (cue.kind === 'alert' && cue.action !== 'crewAlarm') return {text:'Нужна проверка цикла.',tip:false};
  const social = cue.kind === 'peer' && cue.action && style !== 'professional' ? SHORT_SOCIAL[cue.action] : undefined;
  const socialText = social?.[cue.reply ? 1 : 0];
  if (socialText) return {text:socialText,tip:false};
  const localPair = cue.action && LOCAL_PAIRS.get(cue.action);
  const extra = cue.action && LOCAL_EXTRAS[cue.action];
  if (extra && style === 'playful') return {text:extra,tip:false};
  if (style === 'playful' && localPair) {
    if (cue.heroId === '07-pip' && !cue.reply) return {text:localPair[0],tip:false};
    if (cue.heroId === '03-ada' && cue.reply && cue.partnerId === '07-pip') return {text:localPair[1],tip:false};
  }
  if (cue.action === 'crewAlarm') {
    return { text: style === 'playful' ? 'Внимание, бригада! Я даже кружку поставил. Почти ровно.'
      : 'Общий сигнал. Бригада сверяет обстановку и собирается на площадке.', tip: false };
  }
  if (cue.action === 'returnToTown') {
    return { text: style === 'playful' ? 'Город проснулся. Каски, кофе, стройплощадка!'
      : 'Перерыв закончился. Бригада возвращается на площадки.', tip: false };
  }
  const localEvent = LOCAL_EVENTS[cue.kind];
  if (localEvent && style !== 'respectful') return {text:localEvent,tip:false};
  if (style === 'professional' && cue.kind === 'work' && profile) {
    return {text:profile[ordinal % 2 + 1],tip:false};
  }
  const event = EVENTS[cue.kind];
  if (event) return { text: event[style], tip: false };

  const quips = LOCAL_QUIPS[cue.heroId];
  if (style === 'playful' && !cue.reply && cue.kind === 'work' && quips && ordinal % 3 === 1) {
    return {text:quips[Math.floor(ordinal/3)%quips.length],tip:false};
  }
  const action = cue.action ?? '';
  const exchange = Object.prototype.hasOwnProperty.call(TOWN_EXCHANGES, action) ? TOWN_EXCHANGES[action] : undefined;
  if (exchange) {
    const [lead, reply, calmLead, calmReply] = exchange;
    return { text: style === 'playful' ? (cue.reply ? reply : lead) : (cue.reply ? calmReply : calmLead), tip: false };
  }
  if (cue.reply) {
    const lead = cityHero(cue.partnerId ?? '');
    const addressed = lead ? lead.name + ', ' : '';
    const breakLine = ownText(BREAK_CAPTIONS, action);
    if (style === 'playful') {
      return { text: ownText(PEER_REPLIES, action) ?? addressed + 'принято. Я подхвачу, если план снова побежит первым.', tip: false };
    }
    if (breakLine) {
      return { text: addressed + (style === 'respectful' ? 'спасибо. Продолжим после паузы.' : 'принято. Возвращаемся на площадку после перерыва.'), tip: false };
    }
    if (/shield|guard|defen|whoops|bump|trip/i.test(action)) {
      return { text: addressed + (style === 'respectful' ? 'спасибо, что подстраховали.' : 'принято. Проход свободен.'), tip: false };
    }
    return { text: addressed + (style === 'respectful' ? 'договорились. Сделаем следующий шаг вместе.' : 'принято. Сверим результат после общего шага.'), tip: false };
  }
  if (style !== 'playful') {
    const breakLine = ownText(BREAK_CAPTIONS, action);
    if (breakLine) return { text: breakLine, tip: false };
  }
  const hint = ACTION_HINTS.find(([pattern]) => pattern.test(action));
  if (cue.kind === 'work' && (style === 'professional' || ordinal % 3 === 0)) {
    return { text: ownText(WORK_TIPS, action) ?? hint?.[1] ?? hero.tip, tip: true };
  }
  if (style === 'playful' && (cue.kind === 'work' || cue.kind === 'peer')) {
    const joke = ownText(COMEDY, action) ?? hint?.[2];
    if (joke) return { text: joke, tip: false };
  }
  if (style !== 'playful' && cue.kind === 'peer') {
    const peer = cityHero(cue.partnerId ?? '');
    if (peer) return { text: style === 'respectful' ? `Спасибо, ${peer.name}. Сверим следующий шаг вместе.` : `Согласую следующий шаг с ${peer.name}.`, tip: false };
  }
  return { text: style === 'playful' && profile ? profile[0] : hero[style], tip: false };
}
