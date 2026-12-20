/*
  public/js/profile/index.js

  Profile page wiring.
*/

/* -------------------------------------------------------------------------- */
/* Imports                                                                    */
/* -------------------------------------------------------------------------- */
import {
  // Display name UI
  profileDisplayText,
  profileDisplayEdit,
  profileDisplayModal,
  profileDisplayNew,
  profileDisplayError,
  profileDisplaySave,
  profileDisplayCancel,

  // Avatar UI
  profileAvatarWrap,
  profileAvatarButton,
  profileAvatarMenu,
  profileAvatarChange,
  profileAvatarFile,
  profileAvatarPreview,
  profileAvatarFallback,
  profileAvatarRemove,

  // Password UI
  profilePasswordReset,
  profilePasswordModal,
  profilePasswordCurrent,
  profilePasswordNew,
  profilePasswordCurrentError,
  profilePasswordNewError,
  profilePasswordSave,
  profilePasswordCancel,

  // Username UI
  profileUsernameEdit,
  profileUsernameText,
  profileUsernameModal,
  profileUsernameNew,
  profileUsernamePassword,
  profileUsernameError,
  profileUsernameNewError,
  profileUsernameSave,
  profileUsernameCancel,

  // Delete account UI
  profileDeleteRow,
  profileDeleteOpen,
  profileDeleteModal,
  profileDeletePassword,
  profileDeleteError,
  profileDeleteConfirm,
  profileDeleteCancel,

  // Name + role UI
  profileName,
  profileHandle,
  profileRoleText
} from './shared/dom.js';

import {
  showAlert,
  showToast,
  normalizeProfileError,
  setInlineError
} from './shared/ui.js';

import { createSaveBar } from '../utils/ui/saveBar.js';
import { createProfileSession } from './core/session.js';
import { createProfileAvatarFeature } from './features/avatar/photo.js';
import { createProfilePasswordFeature } from './features/account/password.js';
import { createProfileUsernameFeature } from './features/account/username.js';
import { createProfileDisplayNameFeature } from './features/account/displayName.js';
import { createProfileDeleteFeature } from './features/account/delete.js';
import { createProfileTotpFeature } from './features/account/totp.js';

/* -------------------------------------------------------------------------- */
/* Feature setup                                                              */
/* -------------------------------------------------------------------------- */
let session;
const saveBar = createSaveBar();

const avatarFeature = createProfileAvatarFeature({
  // Avatar UI
  profileAvatarWrap,
  profileAvatarButton,
  profileAvatarMenu,
  profileAvatarChange,
  profileAvatarFile,
  profileAvatarPreview,
  profileAvatarFallback,
  profileAvatarRemove,

  // Avatar feedback
  showToast,
  normalizeProfileError,

  // Unsaved changes
  saveBar,

  // Avatar session bridge
  authFetch: (...args) => session.authFetch(...args),
  syncProfile: (updated) => session.syncProfile(updated)
});

session = createProfileSession({
  // Profile text UI
  profileName,
  profileHandle,
  profileUsernameText,
  profileDisplayText,
  profileRoleText,
  profileDeleteRow,

  // Profile sync helpers
  setAvatarPreview: avatarFeature.setAvatarPreview,
  showToast
});

const passwordFeature = createProfilePasswordFeature({
  // Password UI
  profilePasswordReset,
  profilePasswordModal,
  profilePasswordCurrent,
  profilePasswordNew,
  profilePasswordCurrentError,
  profilePasswordNewError,
  profilePasswordSave,
  profilePasswordCancel,

  // Password requests + feedback
  authFetch: session.authFetch,
  showToast,
  showAlert,
  normalizeProfileError,
  setInlineError
});

const usernameFeature = createProfileUsernameFeature({
  // Username UI
  profileUsernameEdit,
  profileUsernameText,
  profileUsernameModal,
  profileUsernameNew,
  profileUsernamePassword,
  profileUsernameError,
  profileUsernameNewError,
  profileUsernameSave,
  profileUsernameCancel,

  // Username requests + feedback
  authFetch: session.authFetch,
  showToast,
  normalizeProfileError,
  setInlineError,
  syncProfile: session.syncProfile
});

const displayNameFeature = createProfileDisplayNameFeature({
  // Display name UI
  profileDisplayEdit,
  profileDisplayText,
  profileUsernameText,
  profileDisplayModal,
  profileDisplayNew,
  profileDisplayError,
  profileDisplaySave,
  profileDisplayCancel,

  // Display name requests + feedback
  authFetch: session.authFetch,
  showToast,
  normalizeProfileError,
  setInlineError,
  syncProfile: session.syncProfile
});

const deleteFeature = createProfileDeleteFeature({
  // Delete account UI
  profileDeleteOpen,
  profileDeleteModal,
  profileDeletePassword,
  profileDeleteError,
  profileDeleteConfirm,
  profileDeleteCancel,

  // Requests + feedback
  authFetch: session.authFetch,
  normalizeProfileError,
  setInlineError
});

const totpFeature = createProfileTotpFeature({
  authFetch: session.authFetch,
  showToast,
  normalizeProfileError,
  setInlineError
});

/* -------------------------------------------------------------------------- */
/* Init                                                                       */
/* -------------------------------------------------------------------------- */

// Feature binding
avatarFeature.bind();
passwordFeature.bind();
usernameFeature.bind();
displayNameFeature.bind();
deleteFeature.bind();
totpFeature.bind();

// Initial profile load
session.loadProfile();
