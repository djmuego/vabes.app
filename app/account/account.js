(() => {
  const $ = id => document.getElementById(id);
  const notice = $('accountNotice');
  const signedOut = $('signedOut');
  const signedIn = $('signedIn');
  const profileForm = $('profileForm');
  const behaviorForm = $('behaviorForm');
  const licenseForm = $('licenseForm');
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('vabes-account') : null;
  let currentUserId = null;
  let features = {};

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
        'webmoon-contract-unavailable': 'Подключение к WebMoon ещё не настроено.',
      };
      throw new Error(errors[data.error] || data.message || 'Не удалось выполнить действие.');
    }
    return data;
  }

  function authTab(mode) {
    for (const button of document.querySelectorAll('[data-auth-tab]')) {
      button.setAttribute('aria-selected', String(button.dataset.authTab === mode));
    }
    $('signInForm').hidden = mode !== 'signin';
    $('signUpForm').hidden = mode !== 'signup';
    $('resetForm').hidden = mode !== 'reset';
  }

  function formValue(form, name) { return form.elements.namedItem(name).value; }
  function setFormValue(form, name, value) {
    const element = form.elements.namedItem(name);
    if (element?.type === 'checkbox') element.checked = Boolean(value);
    else if (element) element.value = value ?? '';
  }
  function splitList(value) { return value.split(',').map(item => item.trim()).filter(Boolean); }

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

  function renderLicense(license) {
    const status = $('licenseStatus');
    const labels = {
      active: 'Лицензия активна.',
      'offline-grace': 'Временный автономный режим.',
      'read-only': 'Лицензия доступна только для чтения.',
      unknown: features.licenseActivation ? 'Статус лицензии неизвестен.' : 'Проверка лицензии пока недоступна: контракт WebMoon не подключён.',
    };
    status.textContent = labels[license?.state] || labels.unknown;
    if (license?.edition && license.state === 'active') status.textContent += ` Редакция: ${license.edition}.`;
    licenseForm.elements.namedItem('key').disabled = !features.licenseActivation;
    licenseForm.querySelector('[type=submit]').disabled = !features.licenseActivation;
    $('revokeLicense').disabled = !features.licenseActivation || !['active', 'offline-grace', 'read-only'].includes(license?.state);
  }

  function hideLocalPasswordUi() {
    if (features.localPassword) return;
    for (const id of ['signInForm', 'signUpForm', 'resetForm']) {
      const el = $(id);
      if (el) el.remove();
    }
    const tabs = signedOut.querySelector('.auth-tabs');
    if (tabs) tabs.remove();
    $('resetRequest')?.remove();
    $('passwordForm')?.remove();
    if (!signedOut.querySelector('.local-password-off')) {
      const note = document.createElement('p');
      note.className = 'small local-password-off';
      note.textContent = 'Вход по паролю в Vabes отключён. Используйте вход через WebMoon, когда он будет подключён.';
      signedOut.appendChild(note);
    }
  }

  function render(data) {
    features = data.features || {};
    const authenticated = Boolean(data.authenticated && data.user);
    signedOut.hidden = authenticated;
    signedIn.hidden = !authenticated;
    $('resetRequest').hidden = !features.passwordRecovery;
    hideLocalPasswordUi();
    if (!authenticated) {
      currentUserId = null;
      renderAvatar(null, 'V');
      if (features.localPassword) {
        authTab(new URLSearchParams(location.search).has('token') && features.passwordRecovery ? 'reset' : 'signin');
      }
      return;
    }
    currentUserId = data.user.id;
    const profile = data.profile || {};
    const displayName = profile.displayName || data.user.name || 'Профиль';
    $('accountName').textContent = displayName;
    $('accountEmail').textContent = data.user.email || '';
    $('verificationStatus').textContent = features.emailVerification
      ? (data.user.emailVerified ? 'Почта подтверждена' : 'Проверьте почту для подтверждения адреса')
      : 'Подтверждение почты станет доступно после настройки почтовой доставки.';
    for (const name of ['displayName', 'locale', 'timezone', 'experience']) setFormValue(profileForm, name, profile[name] || (name === 'displayName' ? displayName : ''));
    setFormValue(profileForm, 'programmingLanguages', (profile.programmingLanguages || []).join(', '));
    setFormValue(profileForm, 'stack', (profile.stack || []).join(', '));
    setFormValue(profileForm, 'ageYears', profile.ageYears ?? '');
    for (const name of ['explanationDepth', 'interactionStyle', 'autonomy', 'audience', 'voiceEnabled', 'voiceVolume', 'notificationsEnabled']) {
      setFormValue(behaviorForm, name, profile[name]);
    }
    $('voiceVolumeLabel').textContent = `${profile.voiceVolume ?? 50}%`;
    renderAvatar(profile, displayName);
    renderLicense(data.license);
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
  $('signInForm').addEventListener('submit', event => {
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
  $('signUpForm').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    void run(async () => {
      await request('/api/auth/sign-up/email', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: formValue(form, 'name'), email: formValue(form, 'email'), password: formValue(form, 'password') }) });
      form.reset();
      await refresh();
      changed();
    }, features.emailVerification ? 'Аккаунт создан. Проверьте письмо с подтверждением.' : 'Аккаунт создан.');
  });
  $('resetRequest').addEventListener('click', () => {
    const email = formValue($('signInForm'), 'email').trim();
    if (!email) return announce('Введите почту в поле входа.', true);
    void run(async () => {
      await request('/api/auth/request-password-reset', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, redirectTo: `${location.origin}/account/` }) });
    }, 'Если адрес есть в системе, письмо для восстановления отправлено.');
  });
  $('resetForm').addEventListener('submit', event => {
    event.preventDefault();
    const token = new URLSearchParams(location.search).get('token');
    if (!token) return announce('Ссылка для восстановления недействительна.', true);
    const password = formValue(event.currentTarget, 'password');
    void run(async () => {
      await request('/api/auth/reset-password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, newPassword: password }) });
      history.replaceState(null, '', '/account/');
      authTab('signin');
    }, 'Пароль обновлён. Теперь войдите.');
  });
  $('passwordForm').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    void run(async () => {
      await request('/api/auth/change-password', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          currentPassword: formValue(form, 'currentPassword'),
          newPassword: formValue(form, 'newPassword'),
          revokeOtherSessions: form.elements.namedItem('revokeOtherSessions').checked,
        }),
      });
      form.reset();
    }, 'Пароль обновлён.');
  });
  $('signOut').addEventListener('click', () => void run(async () => {
    await request('/api/auth/sign-out', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    await refresh();
    changed();
  }, 'Вы вышли из аккаунта.'));
  function parseOptionalAgeYears(raw) {
    const trimmed = String(raw ?? '').trim();
    if (trimmed === '') return null;
    const age = Number(trimmed);
    if (!Number.isInteger(age) || age < 1 || age > 120) {
      throw new Error('Укажите возраст целым числом от 1 до 120 или оставьте поле пустым.');
    }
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
        explanationDepth: formValue(behaviorForm, 'explanationDepth'), interactionStyle: formValue(behaviorForm, 'interactionStyle'),
        autonomy: formValue(behaviorForm, 'autonomy'), audience: formValue(behaviorForm, 'audience'),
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
  licenseForm.addEventListener('submit', event => {
    event.preventDefault();
    const input = licenseForm.elements.namedItem('key');
    const key = input.value;
    void run(async () => {
      const result = await request('/api/account/license', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key }) });
      input.value = '';
      renderLicense(result.license);
      if (result.license?.state !== 'active') throw new Error('Лицензия не подтверждена. Проверьте ключ и подключение WebMoon.');
      changed();
    }, 'Лицензия подтверждена.');
  });
  $('revokeLicense').addEventListener('click', () => void run(async () => {
    const result = await request('/api/account/license', { method: 'DELETE' });
    renderLicense(result.license);
    if (result.license?.reason !== 'revoked') throw new Error('WebMoon не подтвердил отвязку лицензии.');
    changed();
  }, 'Лицензия отвязана.'));
  void run(refresh);
})();
