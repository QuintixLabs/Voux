/*
  public/js/utils/ui/modal.js

  Lightweight modal helpers for alert/confirm flows.
*/

(() => {
  /* ------------------------------------------------------------------------ */
  /* Constants + state                                                        */
  /* ------------------------------------------------------------------------ */
  const OVERLAY_CLASS = 'modal-overlay';
  const OPEN_CLASS = 'modal-overlay--open';
  let overlay;
  let modal;
  let titleEl;
  let messageEl;
  let actionsEl;
  let inputWrap;
  let inputEl;
  let dismissible = true;
  let returnFocus = null;
  let resolver = null;
  let openFrame = null;
  let pageWasLocked = false;
  let globalKeysInstalled = false;
  let usedMouse = false;

  /* ------------------------------------------------------------------------ */
  /* Global key handling                                                      */
  /* ------------------------------------------------------------------------ */
  // No border around the button after Esc when you use a mouse
  function dropMouseFocus() {
    if (usedMouse) document.activeElement?.blur();
  }

  function handleGlobalModalKeys(event) {
    if (event.defaultPrevented) return;
    const openOverlays = document.querySelectorAll(
      `.${OVERLAY_CLASS}.${OPEN_CLASS}`
    );
    const activeOverlay = openOverlays[openOverlays.length - 1];

    if (!activeOverlay) return;
    const allowEscape = activeOverlay.dataset.modalAllowEscape !== 'false';
    const allowEnter = activeOverlay.dataset.modalAllowEnter !== 'false';

    // esc key
    if (event.key === 'Escape' && allowEscape) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (activeOverlay === overlay) {
        if (dismissible) {
          closeModal(false);
          dropMouseFocus();
        }
        return;
      }

      const escapeSelector = activeOverlay.dataset.modalEscape;
      const escapeTarget = escapeSelector
        ? activeOverlay.querySelector(escapeSelector)
        : null;
      escapeTarget?.click();
      dropMouseFocus();
      return;
    }

    // enter key
    if (event.key === 'Enter' && allowEnter) {
      if (event.target?.tagName === 'TEXTAREA') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (activeOverlay === overlay) {
        const primary = activeOverlay.querySelector('.modal__button--primary');
        if (primary && !primary.disabled) {
          primary.click();
        }
        return;
      }
      const enterSelector = activeOverlay.dataset.modalEnter;
      const enterTarget = enterSelector
        ? activeOverlay.querySelector(enterSelector)
        : null;
      if (enterTarget && !enterTarget.disabled) {
        enterTarget.click();
      }
    }
  }

  function ensureGlobalKeys() {
    if (globalKeysInstalled) return;
    document.addEventListener('keydown', handleGlobalModalKeys);
    globalKeysInstalled = true;
  }

  ensureGlobalKeys();

  // Dragging out of a modal or the color picker isn't a click outside of it
  let pressedIn = null;
  window.addEventListener(
    'pointerdown',
    (event) => {
      pressedIn = event.target.closest?.('.modal, .pcr-app') || null;
    },
    true
  );
  window.addEventListener(
    'click',
    (event) => {
      const dragged =
        event.isTrusted &&
        event.detail > 0 &&
        pressedIn?.isConnected &&
        !pressedIn.contains(event.target);
      if (event.isTrusted) pressedIn = null;
      // Enter and Space on a button are clicks too, with a detail of 0
      if (event.isTrusted) usedMouse = event.detail > 0;
      if (dragged) event.stopImmediatePropagation();
    },
    true
  );

  // X buttons press the modal's own cancel button
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-close-with]');
    if (button) document.querySelector(button.dataset.closeWith)?.click();
  });

  /* ------------------------------------------------------------------------ */
  /* Element setup                                                            */
  /* ------------------------------------------------------------------------ */
  function ensureElements() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = OVERLAY_CLASS;
    overlay.setAttribute('role', 'presentation');

    modal = document.createElement('div');
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.tabIndex = -1;

    titleEl = document.createElement('h2');
    titleEl.className = 'modal__title';
    titleEl.id = 'vouxModalTitle';

    messageEl = document.createElement('div');
    messageEl.className = 'modal__message';
    messageEl.id = 'vouxModalMessage';

    actionsEl = document.createElement('div');
    actionsEl.className = 'modal__actions';

    modal.append(titleEl, messageEl, actionsEl);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (event) => {
      if (!dismissible) return;
      if (event.target === overlay) {
        closeModal(false);
      }
    });
  }

  /* ------------------------------------------------------------------------ */
  /* Input helpers                                                            */
  /* ------------------------------------------------------------------------ */
  function clearInput() {
    if (inputWrap) {
      inputWrap.remove();
      inputWrap = null;
      inputEl = null;
    }
  }

  function setModalMessage(message, allowHtml, messageParts) {
    if (!messageEl) return;
    if (Array.isArray(messageParts) && messageParts.length) {
      // render a "rich" message without using innerHTML (prevents XSS)
      messageEl.textContent = '';
      messageParts.forEach((part) => {
        if (part == null) return;
        if (
          typeof part === 'string' ||
          typeof part === 'number' ||
          typeof part === 'boolean'
        ) {
          messageEl.appendChild(document.createTextNode(String(part)));
          return;
        }
        if (typeof part === 'object') {
          if (Object.prototype.hasOwnProperty.call(part, 'strong')) {
            const strongEl = document.createElement('strong');
            strongEl.textContent = String(part.strong ?? '');
            messageEl.appendChild(strongEl);
            return;
          }
          if (part.br) {
            messageEl.appendChild(document.createElement('br'));
            return;
          }
          if (part.hr) {
            messageEl.appendChild(document.createElement('hr'));
            return;
          }
        }
      });
      return;
    }

    if (!allowHtml) {
      messageEl.textContent = message || '';
      return;
    }

    const template = document.createElement('template');
    template.innerHTML = message || '';
    const allowed = new Set(['STRONG', 'EM', 'BR', 'HR']);
    const walker = document.createTreeWalker(
      template.content,
      NodeFilter.SHOW_ELEMENT,
      null
    );

    const toStrip = [];
    while (walker.nextNode()) {
      const el = walker.currentNode;
      if (!allowed.has(el.tagName)) {
        toStrip.push(el);
        continue;
      }
      [...el.attributes].forEach((attr) => el.removeAttribute(attr.name));
    }
    toStrip.forEach((el) => {
      const text = document.createTextNode(el.textContent || '');
      el.replaceWith(text);
    });
    
    messageEl.textContent = '';
    messageEl.appendChild(template.content);
  }

  /* ------------------------------------------------------------------------ */
  /* Modal open/close                                                         */
  /* ------------------------------------------------------------------------ */
  function openModal({
    title,
    message,
    messageParts,
    buttons,
    allowClose = true,
    allowHtml = false,
    input
  }) {
    ensureElements();
    if (!resolver) pageWasLocked = document.body.classList.contains('modal-open');
    if (!overlay.contains(document.activeElement))
      returnFocus = document.activeElement;
    // last in the page = on top of a modal that's already open
    document.body.appendChild(overlay);
    dismissible = allowClose;
    ensureGlobalKeys();
    overlay.style.display = 'flex';
    overlay.dataset.modalEnter = '.modal__button--primary';
    overlay.dataset.modalEscape = '.modal__button--ghost';
    overlay.dataset.modalAllowEnter = 'true';
    overlay.dataset.modalAllowEscape = dismissible ? 'true' : 'false';
    titleEl.textContent = title || '';
    setModalMessage(message, allowHtml, messageParts);
    clearInput();
    actionsEl.innerHTML = '';
    let confirmButton = null;
    
    buttons.forEach((btn) => {
      const buttonEl = document.createElement('button');
      buttonEl.type = 'button';
      buttonEl.className =
        `modal__button ${btn.variant ? `modal__button--${btn.variant}` : ''}`.trim();
      buttonEl.textContent = btn.label;
      buttonEl.addEventListener('click', () => {
        closeModal(btn.value);
      });
      if (btn.value === true) {
        confirmButton = buttonEl;
      }
      actionsEl.appendChild(buttonEl);
    });

    if (input) {
      inputWrap = document.createElement('div');
      inputWrap.className = 'modal__input-wrap';
      if (input.label) {
        const labelEl = document.createElement('span');
        labelEl.className = 'modal__input-label';
        labelEl.id = 'vouxModalInputTitle';
        labelEl.textContent = input.label;
        inputWrap.appendChild(labelEl);
      }
      inputEl = document.createElement('input');
      inputEl.id = 'vouxModalInput';
      if (input.label)
        inputEl.setAttribute('aria-labelledby', 'vouxModalInputTitle');
      inputEl.className = 'modal__input';
      inputEl.type = input.type || 'text';
      inputEl.placeholder = input.placeholder || '';
      inputEl.autocomplete = 'off';
      inputEl.spellcheck = false;
      inputWrap.appendChild(inputEl);
      if (input.hint) {
        const hintEl = document.createElement('small');
        hintEl.className = 'modal__input-hint';
        hintEl.textContent = input.hint;
        inputWrap.appendChild(hintEl);
      }

      modal.insertBefore(inputWrap, actionsEl);
      if (confirmButton) {
        confirmButton.disabled = true;
        const required = String(input.match || '');
        const check = () => {
          confirmButton.disabled = inputEl.value.trim() !== required;
        };
        
        inputEl.addEventListener('input', check);
        inputEl.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' && !confirmButton.disabled) {
            event.preventDefault();
            confirmButton.click();
          }
        });
        check();
      }
    }

    overlay.classList.remove(OPEN_CLASS);
    void overlay.offsetWidth;
    if (openFrame) {
      cancelAnimationFrame(openFrame);
    }
    document.body.classList.add('modal-open');
    openFrame = requestAnimationFrame(() => {
      overlay.classList.add(OPEN_CLASS);
      if (inputEl) {
        inputEl.focus({ preventScroll: true });
      } else {
        modal.focus({ preventScroll: true });
      }
    });

    return new Promise((resolve) => {
      resolver = resolve;
    });
  }

  function closeModal(result) {
    if (!overlay) return;
    if (openFrame) {
      cancelAnimationFrame(openFrame);
      openFrame = null;
    }
    overlay.classList.remove(OPEN_CLASS);
    // a modal under this one still needs it
    if (!pageWasLocked) document.body.classList.remove('modal-open');
    // otherwise a hidden input keeps the focus and the page's shortcuts stop
    if (overlay.contains(document.activeElement)) {
      document.activeElement.blur();
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    }
    if (resolver) {
      resolver(result);
      resolver = null;
    }
  }

  /* ------------------------------------------------------------------------ */
  /* Public API                                                               */
  /* ------------------------------------------------------------------------ */
  async function showAlert(message, options = {}) {
    return openModal({
      title: options.title || 'Heads up',
      message,
      messageParts: options.messageParts,
      allowClose: options.dismissible !== false,
      allowHtml: options.allowHtml === true,
      buttons: [
        {
          label: options.confirmLabel || 'OK',
          variant: 'primary',
          value: true
        }
      ]
    });
  }

  async function showConfirm(options = {}) {
    const message = options.message || 'Are you sure?';
    return openModal({
      title: options.title || 'Confirm',
      message,
      messageParts: options.messageParts,
      allowClose: options.dismissible !== false,
      allowHtml: options.allowHtml === true,
      buttons: [
        {
          label: options.confirmLabel || 'Continue',
          variant: options.variant || 'primary',
          value: true
        },
        {
          label: options.cancelLabel || 'Cancel',
          variant: 'ghost',
          value: false
        }
      ]
    });
  }

  window.VouxModal = {
    alert: showAlert,
    confirm: showConfirm,
    confirmWithInput(options = {}) {
      return openModal({
        title: options.title || 'Confirm',
        message: options.message || 'Are you sure?',
        messageParts: options.messageParts,
        allowClose: options.dismissible !== false,
        allowHtml: options.allowHtml === true,
        input: {
          label: options.inputLabel,
          placeholder: options.inputPlaceholder,
          match: options.inputMatch,
          hint: options.inputHint,
          type: options.inputType
        },
        buttons: [
          {
            label: options.confirmLabel || 'Continue',
            variant: options.variant || 'primary',
            value: true
          },
          {
            label: options.cancelLabel || 'Cancel',
            variant: 'ghost',
            value: false
          }
        ]
      });
    }
  };
})();
