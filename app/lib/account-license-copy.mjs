/** User-visible licence and link strings (RU default; EN when locale is en). */
const COPY = {
  state: {
    unactivated: { ru: 'Не активировано', en: 'Not activated' },
    trial: { ru: 'Пробный период', en: 'Trial' },
    full: { ru: 'Активна', en: 'Active' },
    expired: { ru: 'Срок истёк', en: 'Expired' },
    'offline-grace': { ru: 'Автономный режим', en: 'Offline mode' },
    error: { ru: 'Ошибка проверки', en: 'Verification error' },
    unknown: { ru: 'Статус неизвестен', en: 'Status unknown' },
  },
  reason: {
    clock: { ru: 'Системные часы отстают. Исправьте время и обновите права.', en: 'System clock is behind. Fix the time and refresh rights.' },
    'trial-ended': { ru: 'Пробный период закончился.', en: 'The trial period has ended.' },
    'offline-ended': { ru: 'Автономный срок истёк. Подключитесь к сети и обновите права.', en: 'Offline period ended. Connect and refresh rights.' },
    'updates-ended': { ru: 'Срок обновлений для этой сборки истёк.', en: 'Updates for this build have ended.' },
    'refresh-failed': { ru: 'Не удалось обновить права. Работа продолжается в автономном режиме.', en: 'Could not refresh rights. Running in offline mode.' },
    invalid: { ru: 'Не удалось проверить сертификат прав.', en: 'Could not verify the entitlement certificate.' },
    malformed: { ru: 'Ответ WebMoon не распознан.', en: 'Unrecognized WebMoon response.' },
    revoked: { ru: 'Права отозваны на этом устройстве.', en: 'Rights were revoked on this device.' },
    denied: { ru: 'Подключение отклонено в кабинете WebMoon.', en: 'Connection was denied in the WebMoon cabinet.' },
    expired: { ru: 'Код подтверждения истёк. Начните вход заново.', en: 'The confirmation code expired. Start sign-in again.' },
    'device_limit': { ru: 'Достигнут лимит устройств.', en: 'Device limit reached.' },
    network: { ru: 'Нет связи с WebMoon. Проверьте сеть и повторите.', en: 'No connection to WebMoon. Check the network and try again.' },
    'webmoon-contract-unavailable': { ru: 'Подключение WebMoon ещё не настроено.', en: 'WebMoon is not configured yet.' },
  },
  actions: {
    signInWebmoon: { ru: 'Войти через WebMoon', en: 'Sign in through WebMoon' },
    refresh: { ru: 'Обновить права', en: 'Refresh rights' },
    manageCabinet: { ru: 'Управлять в кабинете WebMoon', en: 'Manage in WebMoon cabinet' },
    unlink: { ru: 'Отвязать это устройство', en: 'Unlink this device' },
    cancelLink: { ru: 'Отменить', en: 'Cancel' },
    notConfigured: { ru: 'Подключение WebMoon ещё не настроено.', en: 'WebMoon is not configured yet.' },
    linkCodePrefix: { ru: 'Код устройства:', en: 'Device code:' },
    localPasswordOff: {
      ru: 'Вход по паролю в Vabes отключён. Подключите WebMoon для активации.',
      en: 'Password sign-in in Vabes is off. Connect WebMoon to activate.',
    },
    localProfile: { ru: 'Локальный профиль', en: 'Local profile' },
    webmoonIdentity: { ru: 'Идентификация — через WebMoon', en: 'Identity via WebMoon' },
  },
};

export function licenseCopy(key, locale = 'ru', group = 'state') {
  const bag = COPY[group]?.[key] ?? COPY.reason[key] ?? COPY.actions[key];
  if (!bag) return key;
  const lang = String(locale || 'ru').toLowerCase().startsWith('en') ? 'en' : 'ru';
  return bag[lang];
}

export function formatLicenseInstant(iso, locale = 'ru') {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return d.toLocaleString(locale.startsWith('en') ? 'en-GB' : 'ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return d.toISOString();
  }
}