/*
  public/js/utils/forms/checkboxFix.js

  Quick clicks on checkbox labels in Firefox.
*/

// Firefox skips a label click when the mouse moved a little, so do it for it
(() => {
  let press = null;
  document.addEventListener('pointerdown', (event) => {
    press = null;
    if (event.button !== 0 || event.pointerType !== 'mouse') return;
    const label = event.target.closest?.('label');
    const input = label?.querySelector(
      'input[type="checkbox"], input[type="radio"]'
    );
    if (!input || input.disabled || event.target === input) return;
    if (event.target.closest('button, a')) return;
    press = {
      label,
      input,
      x: event.clientX,
      y: event.clientY,
      clicked: false
    };
  });
  document.addEventListener(
    'click',
    (event) => {
      if (press && event.target === press.input) press.clicked = true;
    },
    true
  );
  // a click the page stopped on purpose (like the filter dot) doesn't need doing
  document.addEventListener('click', (event) => {
    if (press && event.defaultPrevented && press.label.contains(event.target)) {
      press.clicked = true;
    }
  });
  document.addEventListener('pointerup', (event) => {
    const current = press;
    if (!current) return;
    const moved = Math.hypot(
      event.clientX - current.x,
      event.clientY - current.y
    );
    if (moved > 10 || !current.label.contains(event.target)) return;
    // the browser's own click comes right after this, look once it had its turn
    setTimeout(() => {
      if (!current.clicked && current.label.isConnected) current.input.click();
    }, 0);
  });
})();
