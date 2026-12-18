/*
  public/js/settings/index.js

  Admin settings page logic: toggles, backups, and API key management.
*/

/* -------------------------------------------------------------------------- */
/* Imports                                                                    */
/* -------------------------------------------------------------------------- */
import {
  // General toggles UI
  togglePrivate,
  toggleGuides,
  allowModeUniqueInput,
  allowModeUnlimitedInput,
  throttleSelect,
  purgeInactiveButton,
  inactiveHint,

  // Backup UI
  downloadBackupBtn,
  restoreFileInput,
  backupDesc,
  autoBackupSection,
  autoBackupPath,
  autoBackupPathValue,
  autoBackupFrequencyInput,
  autoBackupTimeInput,
  autoBackupWeekdayField,
  autoBackupWeekdayInput,
  autoBackupRetentionInput,
  autoBackupIncludeJsonInput,
  runAutoBackupNowBtn,

  // API keys UI
  apiKeysCard,
  apiKeysList,
  apiKeySearchInput,
  apiKeyFilterSelect,
  apiKeyCreateOpen,
  apiKeyForm,
  apiKeyNameInput,
  apiKeyScopeSelect,
  apiKeyCountersField,
  apiKeyCountersInput,
  apiKeyCountersError,
  apiKeysPagination,
  apiKeysPrevBtn,
  apiKeysNextBtn,
  apiKeysPageInfo,
  apiKeysCountLabel,
  apiKeyModal,
  apiKeyCancel,

  // Branding UI
  brandingForm,
  brandNameInputField,
  homeTitleInputField,
  themeSelect,
  resetBrandingBtn,

  // Users UI
  usersCard,
  usersList,
  usersFilterSelect,
  usersSearchInput,
  userCreateOpen,
  usersPagination,
  usersPrevBtn,
  usersNextBtn,
  usersPageInfo,
  usersCountLabel,
  userForm,
  userNameInput,
  userDisplayInput,
  userRoleSelect,
  userPasswordInput,
  userNameError,
  userCreateModal,
  userCreateCancel,
  userEditModal,
  userEditUsername,
  userEditDisplay,
  userEditPassword,
  userEditSave,
  userEditCancel,

  // Admin permissions UI
  adminDefaultsOpen,
  adminPermModal,
  adminPermTitle,
  adminPermGrid,
  adminPermSave,
  adminPermCancel,
  adminPermReset,

  // Tabs UI
  settingsTabs,
  settingsTabButtons
} from './shared/dom.js';

import {
  // Pagination state
  usersPager,
  apiKeyPager,

  // Branding defaults
  DEFAULT_BRAND_NAME,
  DEFAULT_HOME_TITLE,
  ALLOWED_THEMES,
  themeHelper,

  // Admin permissions state
  ADMIN_PERMISSION_ITEMS
} from './shared/state.js';

import {
  // Toasts and dialogs
  showToast,
  showAlert,
  modalConfirm,
  modalConfirmWithInput,

  // Auth response helpers
  normalizeAuthMessage,
  assertSession
} from './shared/ui.js';

// Settings features
import { createApiKeysManager } from './features/apiKeys/index.js';
import { createUsersManager } from './features/users/index.js';
import { createBackupManager } from './features/backup/index.js';
import { createAdminPermissionsManager } from './features/permissions/permissions.js';
import { createBrandingManager } from './features/branding/branding.js';
import { createRuntimeManager } from './features/runtime/runtime.js';
import { createTogglesManager } from './features/runtime/toggles.js';

// Settings core
import { createSettingsTabsManager } from './core/tabs.js';
import { createSaveBar } from '../utils/ui/saveBar.js';
import { createSessionManager } from './core/session.js';
import { createSettingsFormManager } from './core/form.js';
import { createSettingsRefresh } from './core/refresh.js';
import {
  authFetch,
  applyConfigUpdate,
  formatTimestamp,
  escapeHtml
} from './shared/helpers.js';

let activeUser = null;

// Bar for unsaved changes (runtime, branding and automatic backups)
const saveBar = createSaveBar();

// Tabs manager
const tabsManager = createSettingsTabsManager({
  settingsTabs,
  settingsTabButtons
});

/* -------------------------------------------------------------------------- */
/* API keys manager                                                           */
/* -------------------------------------------------------------------------- */
const apiKeysManager = createApiKeysManager({
  // API keys UI
  apiKeyPager,
  apiKeysCard,
  apiKeysList,
  apiKeySearchInput,
  apiKeyFilterSelect,
  apiKeyCreateOpen,
  apiKeyForm,
  apiKeyNameInput,
  apiKeyScopeSelect,
  apiKeyCountersField,
  apiKeyCountersInput,
  apiKeyCountersError,
  apiKeysPagination,
  apiKeysPrevBtn,
  apiKeysNextBtn,
  apiKeysPageInfo,
  apiKeysCountLabel,
  apiKeyModal,
  apiKeyCancel,

  // API keys requests + feedback
  authFetch,
  assertSession,
  showToast,
  showAlert,
  normalizeAuthMessage,
  modalConfirm,

  // API keys session + formatting
  getActiveUser: () => activeUser,
  formatTimestamp,
  escapeHtml
});

/* -------------------------------------------------------------------------- */
/* Users manager                                                              */
/* -------------------------------------------------------------------------- */
const usersManager = createUsersManager({
  // Users UI
  usersPager,
  usersCard,
  usersList,
  usersFilterSelect,
  usersSearchInput,
  userCreateOpen,
  usersPagination,
  usersPrevBtn,
  usersNextBtn,
  usersPageInfo,
  usersCountLabel,
  userForm,
  userNameInput,
  userDisplayInput,
  userRoleSelect,
  userPasswordInput,
  userNameError,
  userCreateModal,
  userCreateCancel,
  userEditModal,
  userEditUsername,
  userEditDisplay,
  userEditPassword,
  userEditSave,
  userEditCancel,

  // Users requests + feedback
  authFetch,
  assertSession,
  showToast,
  showAlert,
  normalizeAuthMessage,
  modalConfirm,

  // Users state bridges
  getActiveUser: () => activeUser,
  onOpenAdminPermissions: (user) =>
    adminPermissionsManager.openAdminPermissions(user)
});

/* -------------------------------------------------------------------------- */
/* Backup manager                                                             */
/* -------------------------------------------------------------------------- */
const backupManager = createBackupManager({
  // Backup UI
  downloadBackupBtn,
  restoreFileInput,
  autoBackupSection,
  autoBackupPath,
  autoBackupPathValue,
  autoBackupFrequencyInput,
  autoBackupTimeInput,
  autoBackupWeekdayField,
  autoBackupWeekdayInput,
  autoBackupRetentionInput,
  autoBackupIncludeJsonInput,
  runAutoBackupNowBtn,

  // Unsaved changes
  saveBar,

  // Backup config
  applyConfigUpdate,

  // Backup requests + feedback
  authFetch,
  assertSession,
  showToast,
  showAlert,
  normalizeAuthMessage,
  modalConfirm
});

/* -------------------------------------------------------------------------- */
/* Admin permissions manager                                                  */
/* -------------------------------------------------------------------------- */
const adminPermissionsManager = createAdminPermissionsManager({
  // Admin permissions UI
  adminDefaultsOpen,
  adminPermModal,
  adminPermTitle,
  adminPermGrid,
  adminPermSave,
  adminPermCancel,
  adminPermReset,
  purgeInactiveButton,
  ADMIN_PERMISSION_ITEMS,

  // Admin permissions requests + feedback
  authFetch,
  showToast,
  showAlert,
  normalizeAuthMessage,

  // Admin permissions state bridges
  initSettingsTabs: (allowedIds) => tabsManager.initSettingsTabs(allowedIds),
  getActiveUser: () => activeUser,
  onUsersChanged: () => usersManager.loadUsers(true),
  fetchSettings: (...args) => formManager.fetchSettings(...args)
});

/* -------------------------------------------------------------------------- */
/* Branding manager                                                           */
/* -------------------------------------------------------------------------- */
const brandingManager = createBrandingManager({
  // Branding UI
  brandingForm,
  brandNameInputField,
  homeTitleInputField,
  themeSelect,
  resetBrandingBtn,

  // Branding defaults
  DEFAULT_BRAND_NAME,
  DEFAULT_HOME_TITLE,
  ALLOWED_THEMES,

  // Branding requests + feedback
  authFetch,
  assertSession,
  showToast,
  showAlert,
  normalizeAuthMessage,
  modalConfirm,

  // Unsaved changes
  saveBar,

  // Branding helpers
  applyConfigUpdate,
  applyThemeClass
});

/* -------------------------------------------------------------------------- */
/* Form manager                                                               */
/* -------------------------------------------------------------------------- */
const formManager = createSettingsFormManager({
  // Form requests
  authFetch,

  // Runtime toggles UI
  togglePrivate,
  toggleGuides,
  allowModeUniqueInput,
  allowModeUnlimitedInput,
  throttleSelect,

  // Form apply helpers
  applyBrandingFromConfig: (...args) =>
    brandingManager.applyBrandingFromConfig(...args),
  applyAutoBackupForm: (...args) => backupManager.applyAutoBackupForm(...args),
  applyAutoBackupPath: (...args) => backupManager.applyAutoBackupPath(...args)
});

/* -------------------------------------------------------------------------- */
/* Runtime manager                                                            */
/* -------------------------------------------------------------------------- */
const runtimeManager = createRuntimeManager({
  // Runtime UI
  purgeInactiveButton,
  inactiveHint,

  // Runtime requests + feedback
  authFetch,
  assertSession,
  showToast,
  showAlert,
  normalizeAuthMessage,
  modalConfirm,
  modalConfirmWithInput
});

/* -------------------------------------------------------------------------- */
/* Toggles manager                                                            */
/* -------------------------------------------------------------------------- */
const togglesManager = createTogglesManager({
  // Runtime UI
  togglePrivate,
  toggleGuides,
  allowModeUniqueInput,
  allowModeUnlimitedInput,
  throttleSelect,

  // Toggle requests + feedback
  authFetch,
  assertSession,
  showToast,
  showAlert,
  normalizeAuthMessage,

  // Unsaved changes
  saveBar,

  // Toggle state helper
  applyConfigUpdate
});

/* -------------------------------------------------------------------------- */
/* Refresh                                                                    */
/* -------------------------------------------------------------------------- */
const settingsRefresh = createSettingsRefresh({
  authFetch,
  saveBar,

  // Lists
  usersPager,
  apiKeyPager,
  renderUsersPage: usersManager.renderUsersPage,
  renderApiKeys: apiKeysManager.renderApiKeys,

  // Forms + permissions
  formManager,
  togglesManager,
  adminPermissionsManager,
  applyConfigUpdate,
  getActiveUser: () => activeUser,
  setActiveUser: (next) => {
    activeUser = next;
  }
});

/* -------------------------------------------------------------------------- */
/* Session manager                                                            */
/* -------------------------------------------------------------------------- */
const sessionManager = createSessionManager({
  // Session-owned UI
  usersPager,
  autoBackupSection,
  backupDesc,

  // Session state
  getActiveUser: () => activeUser,
  setActiveUser: (next) => {
    activeUser = next;
  },

  // Session data + feedback
  fetchSettings: (...args) => formManager.fetchSettings(...args),
  showToast,

  // Session setup hooks
  setupBackupControls,
  setupApiKeys,
  setupUsers,
  setupBrandingForm,

  // Session feature managers
  togglesManager,
  runtimeManager,
  adminPermissionsManager,
  settingsRefresh,
  populateForm: (...args) => formManager.populateForm(...args),
  initSettingsTabs: (allowedIds) => tabsManager.initSettingsTabs(allowedIds)
});

/* -------------------------------------------------------------------------- */
/* Theme helpers                                                              */
/* -------------------------------------------------------------------------- */
function applyThemeClass(theme) {
  if (themeHelper?.apply) {
    themeHelper.apply(theme);
    return;
  }
  const fallback =
    String(theme || 'default')
      .trim()
      .toLowerCase() || 'default';
  document.documentElement.setAttribute('data-theme', fallback);
}

// init
sessionManager.start();

/* -------------------------------------------------------------------------- */
/* Setup helpers                                                              */
/* -------------------------------------------------------------------------- */
function setupBackupControls(canManageAutoBackups = false) {
  backupManager.setupBackupControls(canManageAutoBackups);
}

function setupApiKeys() {
  return apiKeysManager.setup();
}

function setupBrandingForm() {
  brandingManager.setupBrandingForm();
}

function setupUsers() {
  adminPermissionsManager.setup();
  return usersManager.setupUsers();
}
