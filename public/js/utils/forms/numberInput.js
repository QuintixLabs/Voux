/*
  public/js/utils/forms/numberInput.js

  Number boxes that only take digits and show commas, like 999,999.
*/

// no zeros in front: 023 becomes 23, a lone 0 stays
function formatDigits(value, limit = 18) {
  const digits = String(value ?? '')
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, limit);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatDigitsInput(input, limit = 18) {
  if (!input) return;
  const format = () => {
    const before = input.value;
    const caret = input.selectionStart ?? before.length;
    // zeros taken off the front don't count, or the cursor lands one digit too far
    const all = before.replace(/\D/g, '');
    const dropped = all.length - all.replace(/^0+(?=\d)/, '').length;
    const digitsBeforeCaret = Math.max(
      0,
      before.slice(0, caret).replace(/\D/g, '').length - dropped
    );
    const next = formatDigits(before, limit);
    if (next === before) return;
    input.value = next;
    // keep the cursor after the same digit
    let pos = 0;
    let seen = 0;
    while (pos < next.length && seen < digitsBeforeCaret) {
      if (/\d/.test(next[pos])) seen += 1;
      pos += 1;
    }
    if (document.activeElement === input) input.setSelectionRange(pos, pos);
  };
  // Our own undo, because changing the text wipes the browser's. Typing done
  // in one go is one step, like a normal text box
  let history = [input.value];
  let index = 0;
  let lastChange = 0;

  const record = () => {
    if (history[index] === input.value) return;
    const now = Date.now();
    if (now - lastChange < 1000 && index > 0 && index === history.length - 1) {
      history[index] = input.value;
    } else {
      history = history.slice(0, index + 1);
      history.push(input.value);
      if (history.length > 100) history.shift();
      index = history.length - 1;
    }
    lastChange = now;
  };

  const step = (direction) => {
    const next = index + direction;
    if (next < 0 || next >= history.length) return;
    index = next;
    lastChange = 0;
    input.value = history[index];
    input.setSelectionRange(input.value.length, input.value.length);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  // the form filled it in (like a reset or opening Edit): start over from there
  input.addEventListener('focus', () => {
    if (history[index] === input.value) return;
    history = [input.value];
    index = 0;
    lastChange = 0;
  });

  input.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    const redo = key === 'y' || (key === 'z' && event.shiftKey);
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    step(redo ? 1 : -1);
  });

  // undo from the right-click menu
  input.addEventListener('beforeinput', (event) => {
    if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') {
      return;
    }
    event.preventDefault();
    step(event.inputType === 'historyRedo' ? 1 : -1);
  });

  format();
  input.addEventListener('input', () => {
    format();
    record();
  });
}

export { formatDigits, formatDigitsInput };
