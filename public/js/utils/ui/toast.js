/*
  public/js/utils/ui/toast.js

  Toasts for every page. A toast closes when its line at the bottom runs out,
  and hovering any toast stops all of them.
*/

/* -------------------------------------------------------------------------- */
/* Stack                                                                      */
/* -------------------------------------------------------------------------- */
const ICONS = {
  success: "url('/assets/icons/ui/checkbox-circle-fill.svg')",
  danger: "url('/assets/icons/ui/error-warning-fill.svg')"
};

let stack = null;

function getStack() {
  if (stack?.isConnected) return stack;
  stack = document.querySelector('.toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  if (!stack.dataset.ready) {
    stack.dataset.ready = 'true';
    setupToastRaise();
    stack.addEventListener('mouseover', (event) => {
      if (event.target.closest('.toast')) setPaused(true);
    });
    stack.addEventListener('mouseleave', () => setPaused(false));
  }
  return stack;
}

function setPaused(paused) {
  stack?.querySelectorAll('.toast').forEach((toast) => {
    toast.classList.toggle('toast--paused', paused);
  });
}

/* -------------------------------------------------------------------------- */
/* Toasts above the bottom bars                                               */
/* -------------------------------------------------------------------------- */
// Moves the toasts up only when a bottom bar would cover them
function setupToastRaise() {
  let frame = 0;
  const check = () => {
    frame = 0;
    const stack = document.querySelector('.toast-stack');
    if (!stack) return;
    const bar = document.querySelector(
      ':is(.ui-savebar, .ui-selectbar).is-open'
    );
    let raise = 0;
    if (bar && stack.childElementCount) {
      const b = bar.getBoundingClientRect();
      // where the bar ends up, not where it is while it slides in
      const slide = new DOMMatrixReadOnly(getComputedStyle(bar).transform).m42;
      const barTop = b.top - slide;
      const s = stack.getBoundingClientRect();
      // where the toasts sit when they are not moved up
      const base = window.innerHeight - (window.innerWidth <= 600 ? 16 : 20);
      const top = base - s.height;
      const sideBySide = s.right <= b.left || s.left >= b.right;
      if (!sideBySide && b.bottom - slide > top - 8 && barTop < base) {
        // 12px between the bar and the toasts
        raise = window.innerHeight - barTop + 12;
      }
    }
    stack.classList.toggle('is-raised', raise > 0);
    if (raise > 0)
      stack.style.setProperty('--toast-raise', `${Math.round(raise)}px`);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(check);
  };
  new MutationObserver(schedule).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class']
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  // the bars slide in, so look again once they're in place
  document.addEventListener('transitionend', schedule);
  document.addEventListener('animationend', schedule);
}

/* -------------------------------------------------------------------------- */
/* Toast                                                                      */
/* -------------------------------------------------------------------------- */
function createToast({ message, variant, duration, actionLabel, onAction }) {
  const container = getStack();
  const toast = document.createElement('div');
  toast.className = `toast toast--${variant}`;
  toast.setAttribute('role', variant === 'danger' ? 'alert' : 'status');
  toast.style.setProperty('--toast-duration', `${duration}ms`);

  const icon = document.createElement('i');
  icon.className = 'icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.style.setProperty('--icon', ICONS[variant] || ICONS.success);

  const text = document.createElement('span');
  text.className = 'toast__message';
  text.textContent = String(message ?? '');
  toast.append(icon, text);

  const close = () => {
    if (toast.dataset.removing) return;
    toast.dataset.removing = 'true';
    toast.classList.remove('toast--visible');
    setTimeout(() => toast.remove(), 250);
  };

  if (actionLabel) {
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'toast__action';
    action.textContent = actionLabel;
    action.addEventListener('click', async () => {
      close();
      try {
        await onAction?.();
      } catch {
        // the action shows its own error
      }
    });
    toast.append(action);
  }

  // The line runs out, the toast closes. Both use the same clock, so a
  // paused line also keeps the toast open
  const timer = document.createElement('span');
  timer.className = 'toast__timer';
  toast.append(timer);
  toast.addEventListener('animationend', (event) => {
    if (event.animationName === 'toast-timer') close();
  });

  if (container.matches(':hover')) toast.classList.add('toast--paused');
  container.appendChild(toast);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => toast.classList.add('toast--visible'));
  });
}

function showToast(message, variant = 'success') {
  createToast({
    message,
    variant: variant === 'danger' ? 'danger' : 'success',
    // errors stay longer, they usually need reading
    duration: variant === 'danger' ? 6000 : 4000
  });
}

function showActionToast(message, actionLabel, onAction) {
  createToast({
    message,
    variant: 'success',
    duration: 6000,
    actionLabel,
    onAction
  });
}

export { showToast, showActionToast };
