/*
  public/js/utils/forms/passwordToggle.js

  The eye button that shows or hides a password.
*/

(() => {
  /* ------------------------------------------------------------------------ */
  /* Password toggles                                                         */
  /* ------------------------------------------------------------------------ */
  function initPasswordToggles() {
    const toggles = document.querySelectorAll('.password-toggle');
    if (!toggles.length) return;
    toggles.forEach((toggle) => {
      const field = toggle.closest('.password-field');
      const input = field?.querySelector('input');
      const icon = toggle.querySelector('i');

      const syncToggleState = () => {
        if (!input) return;
        const hidden = input.type === 'password';
        if (icon) {
          icon.style.setProperty(
            '--icon',
            hidden
              ? "url('/assets/icons/ui/eye.svg')"
              : "url('/assets/icons/ui/eye-off.svg')"
          );
        }
        toggle.setAttribute(
          'aria-label',
          hidden ? 'Show password' : 'Hide password'
        );
      };

      syncToggleState();
      toggle.addEventListener('click', () => {
        if (!input) return;
        input.type = input.type === 'password' ? 'text' : 'password';
        syncToggleState();
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPasswordToggles, {
      once: true
    });
  } else {
    initPasswordToggles();
  }
})();
