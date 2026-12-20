/*
  public/js/settings/features/users/list.js

  The users list: search, filter, pages and each row.
*/

import { attachSearchClear } from '../../../utils/forms/searchClear.js';
import { createAvatars } from '../../../utils/ui/avatars.js';

function createUsersList(deps) {
  const {
    usersPager,
    usersList,
    usersFilterSelect,
    usersSearchInput,
    usersPagination,
    usersPrevBtn,
    usersNextBtn,
    usersPageInfo,
    usersCountLabel,
    authFetch,
    getActiveUser,
    onOpenAdminPermissions,
    // filled in by index.js
    userActions
  } = deps;

  const getAvatar = createAvatars();

  async function loadUsers(silent = false) {
    if (!usersList) return;
    try {
      const res = await authFetch('/api/users');
      if (!res.ok) throw new Error('Failed to load users');
      const data = await res.json();
      const users = Array.isArray(data.users) ? data.users : [];
      usersPager.list = users;
      renderUsersPage();
    } catch (error) {
      if (!silent) {
        usersList.innerHTML = '<p class="ui-empty">Unable to load users.</p>';
      }
      console.warn(error);
    }
  }

  function getFilteredUsers() {
    const query = (usersSearchInput?.value || '').trim().toLowerCase();
    const baseList = usersPager.list;
    let filtered = baseList;
    const sortByName = () => {
      const normalize = (user) =>
        (user.displayName || user.username || '').trim().toLowerCase();
      return (a, b) => normalize(a).localeCompare(normalize(b));
    };

    if (usersPager.filter === 'owner') {
      filtered = filtered.filter((user) => user.isOwner);
    }

    if (usersPager.filter === 'members') {
      filtered = filtered.filter((user) => user.role !== 'admin');
    }

    if (usersPager.filter === 'admins') {
      filtered = filtered.filter((user) => user.role === 'admin');
    }

    if (query) {
      filtered = filtered.filter((user) => {
        const name =
          `${user.displayName || ''} ${user.username || ''}`.toLowerCase();
        return name.includes(query);
      });
    }

    if (usersPager.filter === 'az') {
      filtered = [...filtered].sort(sortByName());
    }
    return filtered;
  }

  function getUsersTotalPages() {
    const total = getFilteredUsers().length;
    return Math.max(1, Math.ceil(total / usersPager.pageSize));
  }

  function formatUsersPageInfo(page, totalPages) {
    const isSmallScreen = window.matchMedia('(max-width: 620px)').matches;
    return isSmallScreen ? `${page} / ${totalPages}` : `Page ${page} of ${totalPages}`;
  }

  function renderUsersPage() {
    const filtered = getFilteredUsers();
    const query = (usersSearchInput?.value || '').trim();
    const totalPages = getUsersTotalPages();
    const page = Math.min(usersPager.page, totalPages);
    usersPager.page = page;
    const start = (page - 1) * usersPager.pageSize;
    const slice = filtered.slice(start, start + usersPager.pageSize);
    renderUsers(slice, query);

    if (usersPageInfo) {
      usersPageInfo.textContent = formatUsersPageInfo(page, totalPages);
    }

    if (usersCountLabel) {
      const total = usersPager.list.length;
      usersCountLabel.textContent = `${total} user${total === 1 ? '' : 's'}`;
    }

    if (usersPagination) {
      usersPagination.classList.toggle('hidden', totalPages <= 1);
    }
    
    // paging is only useful with more than one page
    const paged = usersPager.list.length > usersPager.pageSize;
    document.getElementById('usersFooter')?.classList.toggle('hidden', !paged);
    if (usersPrevBtn) usersPrevBtn.disabled = page <= 1;
    if (usersNextBtn) usersNextBtn.disabled = page >= totalPages;
  }

  function renderUsers(users, query = '') {
    if (!usersList) return;
    usersList.innerHTML = '';
    if (!users.length) {
      const hint = document.createElement('p');
      hint.className = 'ui-empty';
      hint.textContent = query
        ? `No users found for "${query}".`
        : 'No users yet.';
      usersList.appendChild(hint);
      return;
    }
    users.forEach((user) => {
      const row = document.createElement('div');
      row.className = 'ui-item ui-item--user';
      const name = user.displayName || user.username || '?';

      const avatar = getAvatar(user.id, name, user.avatarUrl);

      const text = document.createElement('div');
      text.className = 'ui-item__text';
      const title = document.createElement('strong');
      title.textContent = name;
      title.title = name;
      const subtitle = document.createElement('p');
      subtitle.textContent = `@${user.username}`;
      text.append(title, subtitle);
      row.append(avatar, text);

      const activeUser = getActiveUser();
      const isSelf = activeUser?.id
        ? activeUser.id === user.id
        : activeUser?.username === user.username;
      const requesterIsOwner = Boolean(activeUser?.isOwner);
      const canManage =
        !isSelf && (user.role !== 'admin' || requesterIsOwner);
      // the role dropdown and the buttons, so on phones they go under the name together
      let controls = row;

      if (requesterIsOwner && !isSelf) {
        const roleSelect = document.createElement('select');
        roleSelect.className = 'ui-input';
        roleSelect.setAttribute('aria-label', `Role for ${user.username}`);
        roleSelect.innerHTML = `
        <option value="user">Member</option>
        <option value="admin">Admin</option>
      `;
        roleSelect.value = user.role === 'admin' ? 'admin' : 'user';
        roleSelect.addEventListener('change', () =>
          userActions.handleUserRoleChange(user, roleSelect)
        );
        controls = document.createElement('div');
        controls.className = 'ui-item__controls';
        controls.append(roleSelect);
        row.append(controls);
      } else {
        const role = document.createElement('span');
        role.className = 'ui-muted';
        const roleLabel = user.isOwner
          ? 'Owner'
          : user.role === 'admin'
            ? 'Admin'
            : 'Member';
        role.textContent = isSelf ? `${roleLabel} (you)` : roleLabel;
        row.append(role);
      }

      if (canManage) {
        const actions = document.createElement('div');
        actions.className = 'ui-item__actions';
        if (requesterIsOwner && user.role === 'admin' && !user.isOwner) {
          actions.append(
            buildAction('Permissions', "url('/assets/icons/ui/shield-keyhole.svg')", () =>
              onOpenAdminPermissions?.(user)
            )
          );
        }
        if (user.hasTotp) {
          actions.append(
            buildAction('Turn off the authenticator app', "url('/assets/icons/ui/shield-check.svg')", () =>
              userActions.handleUserTotpOff(user)
            )
          );
        }
        actions.append(
          buildAction('Edit', "url('/assets/icons/ui/pencil.svg')", () =>
            userActions.openUserEditor(user)
          ),
          buildAction(
            'Delete',
            "url('/assets/icons/ui/delete.svg')",
            () => userActions.handleUserDelete(user),
            true
          )
        );
        controls.append(actions);
      }

      usersList.appendChild(row);
    });
  }

  function buildAction(label, icon, onClick, danger = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `btn btn--icon btn--quiet${danger ? ' btn--danger' : ''}`;
    button.title = label;
    button.setAttribute('aria-label', label);
    const iconEl = document.createElement('i');
    iconEl.className = 'icon';
    iconEl.setAttribute('aria-hidden', 'true');
    iconEl.style.setProperty('--icon', icon);
    button.append(iconEl);
    button.addEventListener('click', onClick);
    return button;
  }

  function bind() {
    attachSearchClear(usersSearchInput);
    usersFilterSelect?.addEventListener('change', () => {
      usersPager.filter = usersFilterSelect.value || 'all';
      usersPager.page = 1;
      renderUsersPage();
    });
    usersSearchInput?.addEventListener('input', () => {
      usersPager.page = 1;
      renderUsersPage();
    });
    usersPrevBtn?.addEventListener('click', () => {
      if (usersPager.page > 1) {
        usersPager.page -= 1;
        renderUsersPage();
      }
    });
    usersNextBtn?.addEventListener('click', () => {
      const totalPages = getUsersTotalPages();
      if (usersPager.page < totalPages) {
        usersPager.page += 1;
        renderUsersPage();
      }
    });
  }

  return { loadUsers, renderUsersPage, bind };
}

export { createUsersList };
