import { reduceAccountLinkFlow, isLinkFlowTerminal } from '/account/account-link-flow.mjs';

const $ = id => document.getElementById(id);
const notice = $('accountNotice');
const signedOut = $('signedOut');
const signedIn = $('signedIn');
const profileForm = $('profileForm');
const behaviorForm = $('behaviorForm');
const licenseCard = $('licenseCard');
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('vabes-account') : null;
let currentUserId = null;
let features = {};
let cabinetUrl = null;
let linkFlow = reduceAccountLinkFlow({ phase: 'idle' }, { type: 'reset' });
let pollTimer = null;

const STATE_LABEL = {
  unactivated: 'Не активировано', trial: 'Пробный период', full: 'Активна', expired: 'Срок истёк',
  'offline-grace': 'Автономный режим', error: 'Ошибка проверки', unknown: 'Статус неизвестен',
};
const REASON_LABEL = {
  clock: 'Системные часы отстают.',
  'trial-ended': 'Пробный период закончился.',
  'offline-ended': 'Автономный срок истёк.',
  'updates-ended': 'Срок обновлений для этой сборки истёк.',
  'refresh-failed': 'Не удалось обновить права. Работа в автономном режиме.',
  invalid: 'Не удалось проверить сертификат прав.',
  denied: 'Подключение отклонено в кабинете WebMoon.',
  expired: 'Код подтверждения истёк.',
  'device_limit': 'Достигнут лимит устройств.',
  network: 'Нет связи с WebMoon. Это не означает неверный ключ.',
  malformed: 'Ответ WebMoon не распознан.',
  revoked: 'Права отозваны на этом устройстве.',
  'webmoon-contract-unavailable': 'Подключение WebMoon ещё не настроено.',
};

function announce(message, error = false) {
  notice.textContent = message;
  notice.dataset.error = String(error);
}

function changed() {
  channel?.postMessage({ type: 'account-changed' });
}

async function request(path, options = {}) {
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errors = {
      'sign-in-required': 'Войдите в аккаунт.',
      'invalid-request': 'Проверьте введённые данные.',
      'invalid-size-or-value': 'Проверьте размер файла и значения полей.',
      'webmoon-contract-unavailable': 'Подключение WebMoon ещё не настроено.',
    };
    const err = new Error(errors[data.error] || data.message || data.code || 'Не удалось выполнить действие.');
    err.code = data.code || data.error;
    throw err;
  }
  return data;
}

function authTab(mode) {
  for (const button of document.querySelectorAll('[data-auth-tab]')) {
    button.setAttribute('aria-selected', String(button.dataset.authTab === mode));
  }
  $('signInForm')?.hidden = mode !== 'signin';
  $('signUpForm')?.hidden = mode !== 'signup';
  $('resetForm')?.hidden = mode !== 'reset';
}

function formValue(form, name) {
  const element = form.elements.namedItem(name);
  return element?.value ?? '';
}
function setFormValue(form, name, value) {
  const element = form.elements.namedItem(name);
  if (element?.type === 'checkbox') element.checked = Boolean(value);
  else if (element) element.value = value ?? '';
}
function splitList(value) { return value.split(',').map(item => item.trim()).filter(Boolean); }

function formatIso(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
}

function renderAvatar(profile, displayName) {
  const image = $('avatarPreview');
  const initial = $('avatarInitial');
  image.hidden = !profile?.hasAvatar;
  initial.hidden = Boolean(profile?.hasAvatar);
  initial.textContent = (displayName || 'V').trim().slice(0, 1).toUpperCase();
  if (profile?.hasAvatar) image.src = `/api/account/avatar?t=${Date.now()}`;
  else image.removeAttribute('src');
  $('removeAvatar').disabled = !profile?.hasAvatar;
}

function setLicenseActionsDisabled(disabled, hint) {
  for (const id of ['webmoonSignIn', 'webmoonRefresh', 'webmoonCabinet', 'webmoonUnlink']) {
    const el = $(id);
    if (el) el.disabled = disabled;
  }
  const hintEl = $('licenseConfigureHint');
  if (hintEl) {
    hintEl.textContent = disabled ? (hint || 'Подключение WebMoon ещё не настроено.') : '';
    hintEl.hidden = !disabled;
  }
}

function renderLicensePanel(license, configured) {
  const view = license && typeof license === 'object' ? license : { state: 'unknown' };
  $('licenseStateText').textContent = STATE_LABEL[view.state] || STATE_LABEL.unknown;
  const badge = $('editionBadge');
  if (view.edition) {
    badge.textContent = view.edition;
    badge.hidden = false;
  } else badge.hidden = true;
  $('licenseUpdatesUntil').textContent = formatIso(view.updatesUntil);
  $('licenseOfflineUntil').textContent = formatIso(view.offlineUntil);
  $('licenseNextRefresh').textContent = formatIso(view.nextRefreshAt);
  $('licenseDeviceName').textContent = view.devices?.current?.label || '—';
  const reasonLine = view.reason ? (REASON_LABEL[view.reason] || view.reason) : '';
  $('licenseReason').textContent = reasonLine;
  setLicenseActionsDisabled(!configured);
  const codeEl = $('linkUserCode');
  if (linkFlow.phase === 'code_shown' || linkFlow.phase === 'polling') {
    codeEl.hidden = !linkFlow.userCode;
    codeEl.textContent = linkFlow.userCode ? `Код устройства: ${linkFlow.userCode}` : '';
    $('linkCancel').hidden = false;
  } else {
    codeEl.hidden = true;
    $('linkCancel').hidden = true;
  }
  if (linkFlow.phase === 'network_error') $('licenseReason').textContent = REASON_LABEL.network;
  if (linkFlow.errorCode === 'device_limit' && linkFlow.manageUri) {
    $('licenseReason').textContent = `${REASON_LABEL['device_limit']} ${linkFlow.manageUri}`;
  }
}

function stopPoll() {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = null;
}

async function pollClaim() {
  if (!linkFlow.linkId || isLinkFlowTerminal(linkFlow.phase)) return;
  try {
    const result = await request('/api/account/webmoon/link/claim', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ linkId: linkFlow.linkId }),
    });
    if (result.status === 'pending') {
      linkFlow = reduceAccountLinkFlow(linkFlow, { type: 'poll_pending' });
      pollTimer = setTimeout(pollClaim, linkFlow.pollMs || 5000);
      return;
    }
    if (result.status === 'approved') {
      linkFlow = reduceAccountLinkFlow(linkFlow, { type: 'poll_approved' });
      stopPoll();
      renderLicensePanel(result.license, features.licenseActivation);
      changed();
      announce('Устройство подключено через WebMoon.');
      return;
    }
    if (result.code === 'expired') linkFlow = reduceAccountLinkFlow(linkFlow, { type: 'poll_expired' });
    else if (result.code === 'device_limit') linkFlow = reduceAccountLinkFlow(linkFlow, { type: 'poll_device_limit', manageUri: result.manageUri });
    else linkFlow = reduceAccountLinkFlow(linkFlow, { type: 'poll_denied', code: result.code });
    stopPoll();
    renderLicensePanel(result.license, features.licenseActivation);
  } catch (error) {
    if (error.code === 'network') linkFlow = reduceAccountLinkFlow(linkFlow, { type: 'network_error' });
    else linkFlow = reduceAccountLinkFlow(linkFlow, { type: 'poll_denied', code: error.code });
    stopPoll();
    renderLicensePanel(null, features.licenseActivation);
    announce(error.message, true);
  }
}

function hideLocalPasswordUi() {
  if (features.localPassword) return;
  for (const id of ['signInForm', 'signUpForm', 'resetForm']) $(id)?.remove();
  signedOut.querySelector('.auth-tabs')?.remove();
  $('resetRequest')?.remove();
  $('passwordForm')?.remove();
  if (!signedOut.querySelector('.local-password-off')) {
    const note = document.createElement('p');
    note.className = 'small local-password-off';
    note.textContent = 'Вход по паролю в Vabes отключён. Подключите WebMoon для активации.';
    signedOut.appendChild(note);
  }
}

function render(data) {
  features = data.features || {};
  const localMode = data.mode === 'local';
  const authenticated = Boolean(data.authenticated && data.user);
  signedOut.hidden = authenticated || localMode;
  signedIn.hidden = !authenticated && !localMode;
  $('accountHeadingAccount')?.toggleAttribute('hidden', localMode);
  $('resetRequest')?.toggleAttribute('hidden', !features.passwordRecovery);
  hideLocalPasswordUi();
  licenseCard.hidden = false;
  renderLicensePanel(data.license, data.licenseConfigured ?? features.licenseActivation);
  if (!authenticated && !localMode) {
    currentUserId = null;
    renderAvatar(null, 'V');
    if (features.localPassword) authTab(new URLSearchParams(location.search).has('token') && features.passwordRecovery ? 'reset' : 'signin');
    return;
  }
  currentUserId = localMode ? 'local' : data.user.id;
  const profile = data.profile || {};
  const displayName = profile.displayName || data.user?.name || 'Профиль';
  $('accountName').textContent = displayName;
  $('accountEmail').textContent = data.user?.email || (localMode ? 'Локальный профиль' : '');
  $('verificationStatus').textContent = features.emailVerification && data.user
    ? (data.user.emailVerified ? 'Почта подтверждена' : 'Проверьте почту для подтверждения')
    : (localMode ? 'Идентификация — через WebMoon' : 'Подтверждение почты недоступно.');
  for (const name of ['displayName', 'locale', 'timezone', 'experience']) {
    setFormValue(profileForm, name, profile[name] || (name === 'displayName' ? displayName : ''));
  }
  setFormValue(profileForm, 'programmingLanguages', (profile.programmingLanguages || []).join(', '));
  setFormValue(profileForm, 'stack', (profile.stack || []).join(', '));
  setFormValue(profileForm, 'ageYears', profile.ageYears ?? '');
  for (const name of ['explanationDepth', 'interactionStyle', 'autonomy', 'audience', 'voiceEnabled', 'voiceVolume', 'notificationsEnabled']) {
    setFormValue(behaviorForm, name, profile[name]);
  }
  $('voiceVolumeLabel').textContent = `${profile.voiceVolume ?? 50}%`;
  renderAvatar(profile, displayName);
  $('signOut').hidden = localMode;
}

async function refresh() { render(await request('/api/account/me')); }
async function run(action, success) {
  try {
    announce('');
    await action();
    if (success) announce(success);
  } catch (error) { announce(error.message, true); }
}

document.querySelectorAll('[data-auth-tab]').forEach(button => button.addEventListener('click', () => authTab(button.dataset.authTab)));
$('signInForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  void run(async () => {
    await request('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: formValue(form, 'email'), password: formValue(form, 'password') }) });
    form.reset();
    await refresh();
    changed();
  }, 'Вы вошли в аккаунт.');
});
$('signUpForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  void run(async () => {
    await request('/api/auth/sign-up/email', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: formValue(form, 'name'), email: formValue(form, 'email'), password: formValue(form, 'password') }) });
    form.reset();
    await refresh();
    changed();
  }, features.emailVerification ? 'Аккаунт создан. Проверьте письмо.' : 'Аккаунт создан.');
});
$('resetRequest')?.addEventListener('click', () => {
  const email = formValue($('signInForm'), 'email').trim();
  if (!email) return announce('Введите почту в поле входа.', true);
  void run(async () => {
    await request('/api/auth/request-password-reset', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, redirectTo: `${location.origin}/account/` }) });
  }, 'Если адрес есть в системе, письмо отправлено.');
});
$('resetForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const token = new URLSearchParams(location.search).get('token');
  if (!token) return announce('Ссылка для восстановления недействительна.', true);
  void run(async () => {
    await request('/api/auth/reset-password', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, newPassword: formValue(event.currentTarget, 'password') }) });
    history.replaceState(null, '', '/account/');
    authTab('signin');
  }, 'Пароль обновлён. Теперь войдите.');
});
$('passwordForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  void run(async () => {
    await request('/api/auth/change-password', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        currentPassword: formValue(form, 'currentPassword'),
        newPassword: formValue(form, 'newPassword'),
        revokeOtherSessions: form.elements.namedItem('revokeOtherSessions').checked,
      }) });
    form.reset();
  }, 'Пароль обновлён.');
});
$('signOut')?.addEventListener('click', () => void run(async () => {
  await request('/api/auth/sign-out', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  await refresh();
  changed();
}, 'Вы вышли из аккаунта.'));

function parseOptionalAgeYears(raw) {
  const trimmed = String(raw ?? '').trim();
  if (trimmed === '') return null;
  const age = Number(trimmed);
  if (!Number.isInteger(age) || age < 1 || age > 120) throw new Error('Укажите возраст от 1 до 120 или оставьте поле пустым.');
  return age;
}

profileForm.addEventListener('submit', event => {
  event.preventDefault();
  void run(async () => {
    const ageYears = parseOptionalAgeYears(formValue(profileForm, 'ageYears'));
    await request('/api/account/profile', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      displayName: formValue(profileForm, 'displayName'), locale: formValue(profileForm, 'locale'),
      timezone: formValue(profileForm, 'timezone'), experience: formValue(profileForm, 'experience'),
      programmingLanguages: splitList(formValue(profileForm, 'programmingLanguages')),
      stack: splitList(formValue(profileForm, 'stack')),
      ageYears,
    }) });
    await refresh();
    changed();
  }, 'Профиль сохранён.');
});
behaviorForm.elements.namedItem('voiceVolume').addEventListener('input', event => { $('voiceVolumeLabel').textContent = `${event.target.value}%`; });
behaviorForm.addEventListener('submit', event => {
  event.preventDefault();
  void run(async () => {
    await request('/api/account/profile', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      explanationDepth: formValue(behaviorForm, 'explanationDepth'),
      interactionStyle: formValue(behaviorForm, 'interactionStyle'),
      autonomy: formValue(behaviorForm, 'autonomy'),
      audience: formValue(behaviorForm, 'audience'),
      voiceEnabled: behaviorForm.elements.namedItem('voiceEnabled').checked,
      voiceVolume: Number(formValue(behaviorForm, 'voiceVolume')),
      notificationsEnabled: behaviorForm.elements.namedItem('notificationsEnabled').checked,
    }) });
    await refresh();
    changed();
  }, 'Настройки сохранены.');
});
$('avatarFile').addEventListener('change', event => {
  const file = event.target.files?.[0];
  if (!file) return;
  void run(async () => {
    const body = new FormData(); body.set('avatar', file);
    await request('/api/account/avatar', { method: 'POST', body });
    event.target.value = '';
    await refresh();
    changed();
  }, 'Фото обновлено.');
});
$('removeAvatar').addEventListener('click', () => void run(async () => {
  await request('/api/account/avatar', { method: 'DELETE' });
  await refresh();
  changed();
}, 'Фото удалено.'));

$('webmoonSignIn')?.addEventListener('click', () => void run(async () => {
  if (!features.licenseActivation) throw new Error('Подключение WebMoon ещё не настроено.');
  const started = await request('/api/account/webmoon/link/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  if (!started.ok) throw new Error(started.code || 'Не удалось начать вход.');
  linkFlow = reduceAccountLinkFlow(linkFlow, {
    type: 'start_ok', userCode: started.userCode, linkId: started.linkId, interval: started.interval,
  });
  renderLicensePanel(null, features.licenseActivation);
  const openUrl = started.verificationUriComplete || started.verificationUri;
  if (openUrl) window.open(openUrl, '_blank', 'noopener,noreferrer');
  stopPoll();
  pollTimer = setTimeout(pollClaim, linkFlow.pollMs || 5000);
}, ''));

$('linkCancel')?.addEventListener('click', () => {
  stopPoll();
  linkFlow = reduceAccountLinkFlow(linkFlow, { type: 'cancel' });
  renderLicensePanel(null, features.licenseActivation);
  announce('Вход через WebMoon отменён.');
});

$('webmoonRefresh')?.addEventListener('click', () => void run(async () => {
  const result = await request('/api/account/webmoon/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  renderLicensePanel(result.license, features.licenseActivation);
  changed();
}, 'Права обновлены.'));

$('webmoonUnlink')?.addEventListener('click', () => {
  if (!window.confirm('Отвязать это устройство от WebMoon?')) return;
  void run(async () => {
    const result = await request('/api/account/webmoon/unlink', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    renderLicensePanel(result.license, features.licenseActivation);
    changed();
  }, 'Устройство отвязано.');
});

$('webmoonCabinet')?.addEventListener('click', () => {
  const url = cabinetUrl || 'https://admin.webmoon.pro';
  window.open(url, '_blank', 'noopener,noreferrer');
});

void run(refresh);