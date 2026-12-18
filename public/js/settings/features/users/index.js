/*
  public/js/settings/features/users/index.js

  Connects the users list and the user modals.
*/

import { createUsersList } from './list.js';
import { createUserModals } from './modals.js';

function createUsersManager(deps) {
  // the list's buttons call the modals, the modals reload the list
  const userActions = {};
  const list = createUsersList({ ...deps, userActions });
  const modals = createUserModals({ ...deps, loadUsers: list.loadUsers });
  Object.assign(userActions, modals);

  function setupUsers() {
    if (!deps.usersCard) return undefined;
    modals.syncCreateRoleOptions();
    modals.bind();
    list.bind();
    return list.loadUsers();
  }

  return {
    setupUsers,
    loadUsers: list.loadUsers,
    renderUsersPage: list.renderUsersPage
  };
}

export { createUsersManager };
