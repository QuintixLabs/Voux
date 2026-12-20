/*
  public/js/profile/features/account/totp.js

  The authenticator app popup.
*/

const byId = (id) => document.getElementById(id);

const STEPS = {
  password: { title: 'Authenticator app', button: 'Next' },
  scan: { title: 'Scan the QR code', button: 'Turn on' },
  codes: { title: 'Save your backup codes', button: 'Done' },
  unlock: { title: 'Backup codes', button: 'Show codes' },
  view: { title: 'Your backup codes', button: 'Done' },
  off: { title: 'Turn off the authenticator app', button: 'Turn off' }
};

function createProfileTotpFeature(deps) {
  const { authFetch, showToast, normalizeProfileError, setInlineError } = deps;
  const openButton = byId('profileTotpOpen');
  const viewButton = byId('profileTotpView');
  const copyButton = byId('profileTotpCopy');
  const modal = byId('profileTotpModal');
  const next = byId('profileTotpNext');
  const password = byId('profileTotpPassword');
  const code = byId('profileTotpCode');
  const passwordError = byId('profileTotpPasswordError');
  const codeError = byId('profileTotpCodeError');
  let enabled = false;
  let loading = null;
  let step = 'password';
  let backupCodes = [];
  let pass = '';
  let clearTimer = null;
  let changing = false;

  async function request(method, path = '', body) {
    const res = await authFetch(`/api/profile/totp${path}`, {
      method,
      cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw Object.assign(new Error(data.message || data.error || ''), {
        code: data.error
      });
    }
    return data;
  }

  async function load() {
    const data = await request('GET');
    enabled = data.enabled;
    byId('profileTotpText').textContent = enabled ? 'On' : 'Off';
    openButton.textContent = enabled ? 'Turn off' : 'Set up';
    viewButton.classList.toggle('hidden', !enabled);
    remember();
  }

  // core/bootstrap.js shows it right away on the next visit
  function remember() {
    const username = byId('profileUsernameText').textContent;
    try {
      if (enabled) {
        localStorage.setItem('voux_totp', JSON.stringify({ username }));
      } else {
        localStorage.removeItem('voux_totp');
      }
    } catch {}
  }

  function show(name) {
    step = name;
    // holding Enter would close the codes right away
    modal.dataset.modalAllowEnter = String(name !== 'codes');
    const { title, button } = STEPS[name];
    byId('profileTotpTitle').textContent = title;
    next.textContent = button;
    next.classList.toggle('btn--primary', name !== 'off');
    next.classList.toggle('modal__button--danger', name === 'off');
    modal.querySelectorAll('[data-steps]').forEach((part) => {
      const shown = part.dataset.steps.split(' ').includes(name);
      part.classList.toggle('hidden', !shown);
    });
    (name === 'scan' ? code : password).focus();
  }

  // Closes and opens again for the next step, with the normal transition
  async function change(name) {
    changing = true;
    modal.classList.remove('modal-overlay--open');
    const running = modal.getAnimations({ subtree: true });
    await Promise.allSettled(running.map((item) => item.finished));
    modal.classList.add('modal-overlay--open');
    show(name);
    changing = false;
  }

  function toggle(open) {
    modal.classList.toggle('modal-overlay--open', open);
    modal.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('modal-open', open);
  }

  async function open(name) {
    // clicked before the server said if it's on
    await loading;
    password.value = '';
    code.value = '';
    setInlineError(passwordError, '');
    setInlineError(codeError, '');
    toggle(true);
    show(enabled ? name : 'password');
  }

  // right after the setup only "Done" closes it, so nobody misses the codes
  function cancel() {
    if (step !== 'codes' && !changing) close();
  }

  function close() {
    toggle(false);
    backupCodes = [];
    pass = '';
    // after it faded out, or the box is empty for a moment
    clearTimer = setTimeout(
      () => byId('profileTotpCodes').replaceChildren(),
      400
    );
  }

  function fillCodes(codes) {
    clearTimeout(clearTimer);
    backupCodes = codes;
    byId('profileTotpCodes').replaceChildren(
      ...codes.map((item) => {
        const line = document.createElement('code');
        line.textContent = item;
        return line;
      })
    );
    byId('profileTotpCount').textContent =
      `${codes.length} code${codes.length === 1 ? '' : 's'} left`;
    load().catch(() => {});
  }

  async function makeNewCodes() {
    if (changing) return;
    const sure = await window.VouxModal.confirm({
      title: 'Make new codes?',
      message: 'The old ones stop working.',
      confirmLabel: 'Make new codes'
    });
    if (!sure) return;
    try {
      const data = await request('POST', '/backup-codes/new', { pass });
      fillCodes(data.backupCodes);
    } catch (error) {
      if (error.code !== 'totp_expired') {
        showToast(normalizeProfileError(error, "Couldn't make new codes."), 'danger');
        return;
      }
      password.value = '';
      code.value = '';
      await change('unlock');
      setInlineError(passwordError, normalizeProfileError(error, ''));
    }
  }

  const ACTIONS = {
    async password() {
      const data = await request('POST', '', {
        currentPassword: password.value
      });
      byId('profileTotpQr').src = data.qr;
      byId('profileTotpSecret').textContent = data.secret;
      await change('scan');
    },
    async scan() {
      const data = await request('POST', '/enable', { code: code.value });
      fillCodes(data.backupCodes);
      await change('codes');
      showToast('Authenticator app is on');
    },
    async unlock() {
      const data = await request('POST', '/backup-codes', {
        currentPassword: password.value,
        code: code.value
      });
      pass = data.pass;
      fillCodes(data.backupCodes);
      await change('view');
    },
    codes: close,
    view: close,
    async off() {
      await request('DELETE', '', {
        currentPassword: password.value,
        code: code.value
      });
      toggle(false);
      showToast('Authenticator app is off');
      await load();
    }
  };

  function showError(error) {
    const aboutCode = String(error.code).startsWith('totp');
    const message =
      error.code === 'invalid_credentials'
        ? 'Current password is incorrect.'
        : normalizeProfileError(error, 'Something went wrong. Try again.');
    setInlineError(aboutCode ? codeError : passwordError, message);
  }

  async function submit() {
    if (next.disabled || changing) return;
    if (['password', 'unlock', 'off'].includes(step) && !password.value) {
      setInlineError(passwordError, 'Enter your current password.');
      return;
    }
    if (['scan', 'unlock', 'off'].includes(step) && !code.value.trim()) {
      setInlineError(codeError, 'Enter the code.');
      return;
    }
    next.disabled = true;
    try {
      await ACTIONS[step]();
    } catch (error) {
      showError(error);
    } finally {
      next.disabled = false;
    }
  }

  // a check for 2 seconds, like the copy buttons in the guides
  function showCopied() {
    const icon = copyButton.querySelector('.icon');
    const set = (name, copied) => {
      icon.style.setProperty('--icon', `url('/assets/icons/ui/${name}.svg')`);
      copyButton.classList.toggle('copied', copied);
      copyButton.disabled = copied;
    };
    set('check', true);
    setTimeout(() => set('copy', false), 2000);
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(backupCodes.join('\n'));
      showCopied();
    } catch {
      showToast("Couldn't copy them. Select them instead.", 'danger');
    }
  }

  function bind() {
    openButton.addEventListener('click', () => open('off'));
    viewButton.addEventListener('click', () => open('unlock'));
    byId('profileTotpRenew').addEventListener('click', makeNewCodes);
    byId('profileTotpCancel').addEventListener('click', cancel);
    modal.addEventListener('click', (event) => {
      if (event.target === modal) cancel();
    });
    copyButton.addEventListener('click', copyCodes);
    next.addEventListener('click', submit);
    password.addEventListener('input', () => setInlineError(passwordError, ''));
    code.addEventListener('input', () => setInlineError(codeError, ''));
    loading = load().catch(() => {});
  }

  return { bind };
}

export { createProfileTotpFeature };
