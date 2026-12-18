/*
  src/services/auth/passwords.js

  The rules for new passwords.
*/

const MIN_LENGTH = 8;
const MAX_LENGTH = 128;

// the most used passwords, lowercase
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

// null when it's fine, or an error code the forms know
function checkPassword(password, username = '') {
  const value = String(password || '');
  if (value.length < MIN_LENGTH) return 'password_too_short';
  if (value.length > MAX_LENGTH) return 'password_too_long';
  const lower = value.toLowerCase();
  if (COMMON.has(lower)) return 'password_too_common';
  if (username && lower === String(username).trim().toLowerCase()) {
    return 'password_same_as_username';
  }
  return null;
}

module.exports = { checkPassword, MIN_LENGTH, MAX_LENGTH };
