/*
  public/js/utils/ui/select.js

  Dropdowns in the Voux design. Browsers don't let CSS style the list a
  <select> opens, so every <select> on the page gets a button and a menu.

  The real <select> stays in the page and keeps the value, so other code can
  keep using select.value, select.disabled and "change" events as usual.
*/

(() => {
  // Very old browsers simply keep the normal <select>
  if (!('popover' in HTMLElement.prototype)) return;

  const valueProperty = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'value'
  );
  let nextId = 1;

  function getName(select) {
    const labelledBy = select.getAttribute('aria-labelledby');
    return (
      select.getAttribute('aria-label') ||
      select.labels?.[0]?.textContent ||
      (labelledBy && document.getElementById(labelledBy)?.textContent) ||
      ''
    ).trim();
  }

  function enhance(select) {
    if (select.dataset.enhanced) return;
    select.dataset.enhanced = 'true';

    const id = `select-menu-${nextId++}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `${select.className} ui-select`.trim();
    button.setAttribute('role', 'combobox');
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', id);

    const menu = document.createElement('div');
    menu.id = id;
    menu.className = 'ui-select__menu';
    menu.popover = 'auto';
    menu.setAttribute('role', 'listbox');

    select.classList.add('ui-select__native');
    select.after(button, menu);

    let activeIndex = -1;
    let wasOpen = false;
    let typed = '';
    let typedTimer = null;

    const isOpen = () => menu.matches(':popover-open');
    const getChoices = () =>
      Array.from(select.options).filter((o) => !o.hidden);

    /* ---------------------------------------------------------------------- */
    /* Rendering                                                              */
    /* ---------------------------------------------------------------------- */
    function sync() {
      const selected = select.options[select.selectedIndex];
      const text = selected?.textContent || '';

      // every label is in the button (only one is visible), so its width
      // doesn't jump around when the value changes
      button.replaceChildren(
        ...getChoices().map((option) => {
          const span = document.createElement('span');
          span.textContent = option.textContent;
          if (option !== selected) span.setAttribute('aria-hidden', 'true');
          return span;
        })
      );
      const name = getName(select);
      button.setAttribute('aria-label', name ? `${name}: ${text}` : text);
      button.disabled = select.disabled;

      menu.setAttribute('aria-label', name);
      menu.replaceChildren(
        ...getChoices().map((option, index) => {
          const item = document.createElement('div');
          item.id = `${id}-${index}`;
          item.className = 'ui-select__option';
          item.setAttribute('role', 'option');
          item.setAttribute('aria-selected', String(option === selected));
          if (option.disabled) item.setAttribute('aria-disabled', 'true');
          item.textContent = option.textContent;
          item.addEventListener('mousemove', () => setActive(index, false));
          item.addEventListener('click', () => choose(index));
          return item;
        })
      );
      if (isOpen()) setActive(activeIndex);
    }

    function setActive(index, scroll = true) {
      const items = Array.from(menu.children);
      if (!items.length) return;
      activeIndex = Math.max(0, Math.min(index, items.length - 1));
      items.forEach((item, i) =>
        item.classList.toggle('is-active', i === activeIndex)
      );
      if (scroll) items[activeIndex].scrollIntoView({ block: 'nearest' });
      button.setAttribute('aria-activedescendant', items[activeIndex].id);
    }

    /* ---------------------------------------------------------------------- */
    /* Open, close, choose                                                    */
    /* ---------------------------------------------------------------------- */
    function position() {
      const gap = 6;
      const rect = button.getBoundingClientRect();
      menu.style.minWidth = `${rect.width}px`;
      const { offsetWidth: width, offsetHeight: height } = menu;
      const below = rect.bottom + gap;
      const fitsBelow = below + height <= window.innerHeight - 8;
      const top = fitsBelow ? below : Math.max(8, rect.top - gap - height);
      const left = Math.min(rect.left, window.innerWidth - width - 8);
      menu.style.top = `${top}px`;
      menu.style.left = `${Math.max(8, left)}px`;
    }

    function open() {
      if (button.disabled || isOpen()) return;
      sync();
      menu.showPopover();
      position();
      setActive(getChoices().indexOf(select.options[select.selectedIndex]));
    }

    function close() {
      if (isOpen()) menu.hidePopover();
    }

    function choose(index) {
      const option = getChoices()[index];
      if (!option || option.disabled) return;
      close();
      button.focus();
      if (option.selected) return;
      valueProperty.set.call(select, option.value);
      sync();
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function closeOnScroll(event) {
      if (event.target !== menu) close();
    }

    // picking an option redraws the list, so a menu around this one would think
    // the click happened outside of it
    menu.addEventListener('click', (event) => event.stopPropagation());

    // the highlight follows the mouse, so it doesn't stay behind when the mouse leaves
    menu.addEventListener('mouseleave', () => {
      for (const item of menu.children) item.classList.remove('is-active');
    });

    menu.addEventListener('toggle', (event) => {
      const opened = event.newState === 'open';
      button.setAttribute('aria-expanded', String(opened));
      if (!opened) button.removeAttribute('aria-activedescendant');
      const method = opened ? 'addEventListener' : 'removeEventListener';
      window[method]('scroll', closeOnScroll, true);
      window[method]('resize', close);
    });

    /* ---------------------------------------------------------------------- */
    /* Mouse + keyboard                                                       */
    /* ---------------------------------------------------------------------- */
    // the browser closes the menu before "click" fires, so remember its state
    button.addEventListener('pointerdown', () => {
      wasOpen = isOpen();
    });
    button.addEventListener('click', () => {
      if (wasOpen) close();
      else open();
      wasOpen = false;
    });

    button.addEventListener('keydown', (event) => {
      const { key } = event;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const handled = () => {
        event.preventDefault();
        event.stopPropagation();
      };

      if (!isOpen()) {
        if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(key)) {
          handled();
          open();
        }
        return;
      }

      const last = menu.children.length - 1;
      if (key === 'Escape') {
        handled();
        close();
      } else if (key === 'Enter' || key === ' ') {
        handled();
        choose(activeIndex);
      } else if (key === 'ArrowDown') {
        handled();
        setActive(activeIndex + 1);
      } else if (key === 'ArrowUp') {
        handled();
        setActive(activeIndex - 1);
      } else if (key === 'Home' || key === 'End') {
        handled();
        setActive(key === 'Home' ? 0 : last);
      } else if (key === 'Tab') {
        close();
      } else if (key.length === 1) {
        // jump to the option that starts with what was typed
        handled();
        clearTimeout(typedTimer);
        typed += key.toLowerCase();
        typedTimer = setTimeout(() => {
          typed = '';
        }, 600);
        const match = getChoices().findIndex((option) =>
          option.textContent.trim().toLowerCase().startsWith(typed)
        );
        if (match >= 0) setActive(match);
      }
    });

    /* ---------------------------------------------------------------------- */
    /* Stay in sync with code that uses the real <select>                     */
    /* ---------------------------------------------------------------------- */
    Object.defineProperty(select, 'value', {
      configurable: true,
      get() {
        return valueProperty.get.call(select);
      },
      set(value) {
        const before = select.selectedIndex;
        valueProperty.set.call(select, value);
        // same option: nothing to draw again
        if (select.selectedIndex !== before) sync();
      }
    });
    select.focus = () => button.focus();
    Array.from(select.labels || []).forEach((label) =>
      label.addEventListener('click', (event) => {
        event.preventDefault();
        button.focus();
      })
    );
    select.form?.addEventListener('reset', () => setTimeout(sync));
    new MutationObserver(sync).observe(select, {
      attributes: true,
      attributeFilter: ['disabled', 'hidden', 'selected'],
      characterData: true,
      childList: true,
      subtree: true
    });

    sync();
  }

  document.querySelectorAll('select').forEach(enhance);

  // Selects that are added later, like the role picker for each user
  new MutationObserver((records) => {
    records.forEach((record) =>
      record.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.matches('select')) enhance(node);
        node.querySelectorAll('select').forEach(enhance);
      })
    );
  }).observe(document.body, { childList: true, subtree: true });
})();
