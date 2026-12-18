/*
  public/js/utils/forms/passwordMeter.js

  The strength line under a new password box. Same rules as the server.
*/

// the same list as src/services/auth/passwords.js
const COMMON = new Set([
  'password', 'password1', 'password12', 'password123', 'passw0rd',
  '12345678', '123456789', '1234567890', '0123456789', '87654321',
  '11111111', '00000000', '12121212', '11223344', '12344321',
  'qwertyui', 'qwertyuiop', 'qwerty123', 'qwerty12', '1q2w3e4r',
  '1qaz2wsx', 'asdfghjk', 'asdfasdf', 'zxcvbnm1', 'abcd1234',
  'abc12345', 'iloveyou', 'sunshine', 'princess', 'football',
  'baseball', 'welcome1', 'welcome123', 'letmein1', 'trustno1',
  'admin123', 'administrator', 'changeme', 'superman', 'whatever',
  'starwars', 'dragon12', 'monkey12', 'master12', 'computer'
]);

function rateLevel(password, username = '') {
  const lower = password.toLowerCase();
  if (password.length < 8) return ['bad', 'Too short'];
  if (password.length > 128) return ['bad', 'Too long'];
  if (COMMON.has(lower)) return ['bad', 'Too common'];
  if (username && lower === username.trim().toLowerCase()) {
    return ['bad', 'Same as username'];
  }
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) =>
    r.test(password)
  ).length;
  if (password.length >= 12 || (password.length >= 10 && kinds >= 3)) {
    return ['strong', 'Strong'];
  }
  return ['okay', 'Okay'];
}

// getUsername: returns the name to compare with, or ''
function attachPasswordMeter(input, getUsername = () => '') {
  if (!input) return;
  const field = input.closest('.ui-input-icon') || input;
  const row = field.parentElement?.classList.contains('ui-row') ? field.parentElement : null;
  const title = row?.querySelector('.ui-title');

  // the line, and the word that goes with it
  const bar = document.createElement('div');
  bar.className = 'pw-meter';
  bar.innerHTML = '<div class="pw-meter__track"><div class="pw-meter__fill"></div></div>';
  const word = document.createElement('span');
  word.className = 'pw-meter__text';
  word.setAttribute('aria-live', 'polite');

  if (row && title) {
    // side-by-side rows (setup): the line in the space under the box and the
    // word after the title, so the row keeps its size
    bar.classList.add('pw-meter--under');
    field.append(bar);
    word.classList.add('pw-meter__text--title');
    title.append(word);
  } else {
    bar.append(word);
    field.after(bar);
  }

  const update = () => {
    const [level, text] = rateLevel(input.value, getUsername() || '');
    const empty = !input.value;
    [bar, word].forEach((el) => {
      el.dataset.level = level;
      el.classList.toggle('is-empty', empty);
    });
    word.textContent = text;
  };
  input.addEventListener('input', update);
  update();
}
export { attachPasswordMeter };
