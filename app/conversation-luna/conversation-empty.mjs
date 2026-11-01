const MESSAGES = {
    idle: {
        title: 'Разговор ещё не начинался',
        hint: 'Скажите или напишите — первая реплика появится здесь',
    },
    listening: {
        title: 'Слушаю',
        hint: 'Пока ни одной реплики — говорите, запись появится здесь',
    },
    thinking: {
        title: 'Реплик ещё нет',
        hint: 'Обдумываю запрос — ответ появится здесь целиком',
    },
    speaking: {
        title: 'Реплик ещё нет',
        hint: 'Отвечаю вслух — текст ответа появится здесь',
    },
    working: {
        title: 'Реплик ещё нет',
        hint: 'Занята фоновой задачей — о результате скажу здесь',
    },
    awaiting_confirmation: {
        title: 'Реплик ещё нет',
        hint: 'Жду вашего решения по запросу разрешения',
    },
    offline: null,
    limit_reached: null,
};
export function emptyTranscriptMessage(state) {
    return MESSAGES[state];
}
export const EMPTY_TRANSCRIPT_MESSAGES = Object.values(MESSAGES).filter((message) => message !== null);
