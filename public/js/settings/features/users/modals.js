/*
  public/js/settings/features/users/modals.js

  New user, edit user, role changes and deleting a user.
*/

import { attachPasswordMeter } from '../../../utils/forms/passwordMeter.js';

function createUserModals(deps) {
  const {
    // Add user
    userForm,
    userCreateOpen,
    userNameInput,
    userDisplayInput,
    userRoleSelect,
    userPasswordInput,
    userNameError,
    userCreateModal,
    userCreateCancel,

    // Edit user
    userEditModal,
    userEditUsername,
    userEditDisplay,
    userEditPassword,
    userEditSave,
    userEditCancel,

    // Requests
    authFetch,
    assertSession,

    // Messages
    showToast,
    showAlert,
    normalizeAuthMessage,
    modalConfirm,

    // Users
    getActiveUser,
    loadUsers
  } = deps;

  let activeUserEditor = null;

  function canAssignAdminRole() {
    return Boolean(getActiveUser()?.isOwner);
  }

  function syncCreateRoleOptions() {
    if (!userRoleSelect) return;
    const adminOption = userRoleSelect.querySelector('option[value="admin"]');
    const allowAdmin = canAssignAdminRole();

    if (adminOption) {
      adminOption.disabled = !allowAdmin;
      adminOption.hidden = !allowAdmin;
    }

    if (!allowAdmin && userRoleSelect.value !== 'user') {
      userRoleSelect.value = 'user';
    }
  }

  function openUserCreateModal() {
    if (!userCreateModal || !userForm) return;
    userForm.reset();
    syncCreateRoleOptions();
    setUserNameError('');
    userCreateModal.classList.add('modal-overlay--open');
    userCreateModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    userNameInput?.focus();
  }

  function closeUserCreateModal() {
    if (!userCreateModal) return;
    userCreateModal.classList.remove('modal-overlay--open');
    userCreateModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  async function handleUserCreate(event) {
    event.preventDefault();
    if (!userNameInput || !userPasswordInput || !userRoleSelect) return;
    const username = userNameInput.value.trim();
    const password = userPasswordInput.value;
    const role = userRoleSelect.value === 'admin' ? 'admin' : 'user';
    const displayName = userDisplayInput?.value?.trim() || '';
    if (!username || !password) {
      showToast('Username and password are required.', 'danger');
      return;
    }
    if (password.length < 8) {
      showToast('Password must be at least 8 characters.', 'danger');
      return;
    }
    try {
      const res = await authFetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, role, displayName })
      });
      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to create user');
      }
      userForm.reset();
      showToast(`User created: ${displayName || username}`);
      loadUsers(true);
      closeUserCreateModal();
    } catch (error) {
      const message =
        error.message === 'username_exists'
          ? 'That username is already taken.'
          : error.message === 'owner_only_admin_role'
            ? 'Only the owner can create admin accounts.'
          : error.message || 'Failed to create user.';
      if (error.message === 'username_exists') {
        setUserNameError(message);
        return;
      }
      await showAlert(normalizeAuthMessage(error, message));
    }
  }

  function setUserNameError(message) {
    if (!userNameError) return;
    const next = message || '';
    const isHidden = userNameError.classList.contains('is-hidden');
    if (userNameError.textContent === next && !isHidden) {
      return;
    }
    userNameError.textContent = next;
    userNameError.classList.toggle('is-hidden', !next);
  }

  async function handleUserRoleChange(user, roleSelect) {
    if (!user?.id || !roleSelect) return;
    const nextRole = roleSelect.value === 'admin' ? 'admin' : 'user';
    const previousRole = user.role === 'admin' ? 'admin' : 'user';
    if (nextRole === previousRole) return;
    try {
      const res = await authFetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole })
      });
      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update role');
      }
      const roleLabel = nextRole === 'admin' ? 'Admin' : 'Member';
      const userLabel = user.displayName || user.username || 'user';
      showToast(`Role updated: ${userLabel} -> ${roleLabel}`);
      loadUsers(true);
    } catch (error) {
      roleSelect.value = previousRole;
      const message =
        error.message === 'last_admin'
          ? 'You need at least one admin on this instance.'
          : error.message === 'admin_edit_forbidden'
            ? 'Admin accounts cannot be edited.'
            : error.message === 'owner_locked'
              ? 'The owner account cannot be edited.'
              : error.message || 'Failed to update role';
      await showAlert(normalizeAuthMessage(error, message));
    }
  }

  function openUserEditor(user) {
    if (!userEditModal) return;
    activeUserEditor = user;
    if (userEditUsername) {
      userEditUsername.value = user.username || '';
      userEditUsername.placeholder = user.username || '';
    }
    if (userEditDisplay) {
      userEditDisplay.value = user.displayName || '';
      // same as profile: the name people see now
      userEditDisplay.placeholder = user.displayName || user.username || '';
    }
    if (userEditPassword) userEditPassword.value = '';
    userEditModal.classList.add('modal-overlay--open');
    userEditModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    userEditUsername?.focus();
  }

  function closeUserEditor() {
    if (!userEditModal) return;
    userEditModal.classList.remove('modal-overlay--open');
    userEditModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    activeUserEditor = null;
  }

  async function handleUserEditorSave() {
    if (!activeUserEditor) return;
    const username = userEditUsername?.value?.trim().toLowerCase() || '';
    const displayName = userEditDisplay?.value?.trim() || '';
    const password = userEditPassword?.value || '';
    if (!username) {
      await showAlert('Username is required.');
      return;
    }
    if (password && password.length < 8) {
      await showAlert('Password must be at least 8 characters.');
      return;
    }
    const payload = { username, displayName };
    if (password) payload.password = password;
    try {
      const res = await authFetch(`/api/users/${activeUserEditor.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update user');
      }
      const targetName =
        displayName ||
        username ||
        activeUserEditor.displayName ||
        activeUserEditor.username ||
        'user';
      showToast(`User updated: ${targetName}`);
      closeUserEditor();
      loadUsers(true);
    } catch (error) {
      const message =
        error.message === 'username_exists'
          ? 'That username is already taken.'
          : error.message === 'owner_locked'
            ? 'The owner account cannot be edited.'
            : error.message === 'admin_edit_forbidden'
              ? 'Admin accounts cannot be edited.'
              : normalizeAuthMessage(error, 'Failed to update user');
      await showAlert(normalizeAuthMessage(error, message));
    }
  }

  // for someone who lost their phone
  async function handleUserTotpOff(user) {
    const name = user.displayName || user.username;
    const confirmed = await modalConfirm({
      title: 'Turn off the authenticator app?',
      message: `${name} can log in with just their password again.`,
      confirmLabel: 'Turn off',
      variant: 'danger'
    });
    if (!confirmed) return;
    try {
      const res = await authFetch(`/api/users/${user.id}/totp`, {
        method: 'DELETE'
      });
      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to turn it off');
      }
      showToast(`Authenticator app is off for ${name}`);
      loadUsers(true);
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to turn it off'));
    }
  }

  async function handleUserDelete(user) {
    if (!user?.id) return;
    const confirmed = await modalConfirm({
      title: 'Delete user?',
      message: `Remove "${user.username}" from this instance? Their counters will become unowned.`,
      messageParts: [
        'Remove "',
        { strong: user.username || 'user' },
        '" from this instance? Their counters will become unowned.'
      ],
      confirmLabel: 'Delete user',
      variant: 'danger'
    });
    if (!confirmed) return;
    try {
      const res = await authFetch(`/api/users/${user.id}`, {
        method: 'DELETE'
      });
      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to delete user');
      }
      showToast(`User deleted: ${user.displayName || user.username || 'user'}`);
      loadUsers(true);
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to delete user'));
    }
  }

  function bind() {
    attachPasswordMeter(userPasswordInput, () => userNameInput?.value);
    attachPasswordMeter(userEditPassword, () => userEditUsername?.value);
    userForm?.addEventListener('submit', handleUserCreate);
    userCreateOpen?.addEventListener('click', openUserCreateModal);
    userCreateCancel?.addEventListener('click', closeUserCreateModal);
    userCreateModal?.addEventListener('click', (event) => {
      if (event.target === userCreateModal) closeUserCreateModal();
    });
    userNameInput?.addEventListener('input', () => setUserNameError(''));
    userEditCancel?.addEventListener('click', closeUserEditor);
    userEditModal?.addEventListener('click', (event) => {
      if (event.target === userEditModal) closeUserEditor();
    });
    userEditSave?.addEventListener('click', () => {
      handleUserEditorSave();
    });
  }

  return {
    // Roles
    syncCreateRoleOptions,
    handleUserRoleChange,

    // User actions
    openUserEditor,
    handleUserTotpOff,
    handleUserDelete,

    // Events
    bind
  };
}

export { createUserModals };
