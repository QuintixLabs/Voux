/*
  public/js/profile/features/account/delete.js

  Deleting your own account.
*/

/* -------------------------------------------------------------------------- */
/* Delete account feature                                                     */
/* -------------------------------------------------------------------------- */
function createProfileDeleteFeature(deps) {
  const {
    // Delete controls
    profileDeleteOpen,
    profileDeleteModal,
    profileDeletePassword,
    profileDeleteError,
    profileDeleteConfirm,
    profileDeleteCancel,

    // Requests + feedback
    authFetch,
    normalizeProfileError,
    setInlineError
  } = deps;

  function openDeleteModal() {
    profileDeletePassword.value = '';
    setInlineError(profileDeleteError, '');
    profileDeleteModal.classList.add('modal-overlay--open');
    profileDeleteModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    profileDeletePassword.focus();
  }

  function closeDeleteModal() {
    profileDeleteModal.classList.remove('modal-overlay--open');
    profileDeleteModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  // Forgets the user in this browser and goes to the login page
  function leave() {
    // or the browser asks about unsaved changes
    document.getElementById('saveBarDiscard')?.click();
    window.VouxState?.clearSession?.();
    document.dispatchEvent(
      new CustomEvent('voux:session-updated', { detail: { user: null } })
    );
    window.location.href = '/login';
  }

  async function deleteAccount() {
    const currentPassword = profileDeletePassword.value;
    if (!currentPassword) {
      setInlineError(profileDeleteError, 'Enter your current password.');
      return;
    }

    profileDeleteConfirm.disabled = true;
    try {
      const res = await authFetch('/api/profile', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || err.error || 'Failed to delete account');
      }
      leave();
    } catch (error) {
      profileDeleteConfirm.disabled = false;
      setInlineError(
        profileDeleteError,
        error.message === 'invalid_credentials'
          ? 'Current password is incorrect.'
          : normalizeProfileError(error, 'Failed to delete account')
      );
    }
  }

  function bind() {
    profileDeleteOpen?.addEventListener('click', openDeleteModal);
    profileDeleteCancel?.addEventListener('click', closeDeleteModal);
    profileDeleteModal?.addEventListener('click', (event) => {
      if (event.target === profileDeleteModal) closeDeleteModal();
    });
    profileDeleteConfirm?.addEventListener('click', deleteAccount);
    profileDeletePassword?.addEventListener('input', () =>
      setInlineError(profileDeleteError, '')
    );
  }

  return {
    bind
  };
}

export { createProfileDeleteFeature };
