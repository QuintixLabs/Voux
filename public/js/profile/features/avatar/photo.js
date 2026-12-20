/*
  public/js/profile/features/avatar/photo.js

  The profile photo: preview, change, remove and save. Uses crop.js.
*/

import { createPhotoCrop } from './crop.js';

/* -------------------------------------------------------------------------- */
/* Avatar feature                                                             */
/* -------------------------------------------------------------------------- */
function createProfileAvatarFeature(deps) {
  const {
    // Avatar controls
    profileAvatarWrap,
    profileAvatarButton,
    profileAvatarMenu,
    profileAvatarChange,
    profileAvatarFile,
    profileAvatarPreview,
    profileAvatarFallback,
    profileAvatarRemove,

    // Feedback
    showToast,
    normalizeProfileError,

    // Unsaved changes
    saveBar,

    // Requests + profile sync
    authFetch,
    syncProfile
  } = deps;

  let savedUrl = '';
  let name = '';
  // New photo that isn't saved yet: null = no change, '' = removed
  let pendingUrl = null;

  const crop = createPhotoCrop({ onApply: (url) => setPending(url) });

  function render() {
    const url = pendingUrl ?? savedUrl;
    if (profileAvatarRemove) {
      profileAvatarRemove.disabled = !url;
    }
    if (profileAvatarPreview) {
      // the same one again would flash
      if (profileAvatarPreview.dataset.url !== url) {
        profileAvatarPreview.dataset.url = url;
        profileAvatarPreview.src = url;
      }
      profileAvatarPreview.classList.toggle('hidden', !url);
    }
    if (profileAvatarFallback) {
      const fallback = (name || '?').trim().charAt(0).toUpperCase() || '?';
      profileAvatarFallback.textContent = fallback;
      profileAvatarFallback.classList.toggle('hidden', Boolean(url));
    }
    saveBar.update();
  }

  // The saved photo. An unsaved one stays visible until it's saved or discarded
  function setAvatarPreview(url, username) {
    savedUrl = url || '';
    name = username || '';
    render();
  }

  function setPending(url) {
    pendingUrl = url === savedUrl ? null : url;
    render();
  }

  async function saveAvatar() {
    const avatarUrl = pendingUrl;
    try {
      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarUrl })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update photo');
      }
      const data = await res.json().catch(() => ({}));
      const updated = data.user || {};
      if (pendingUrl === avatarUrl) pendingUrl = null;
      showToast('Profile photo updated');
      syncProfile(updated);
    } catch (error) {
      showToast(
        normalizeProfileError(error, 'Failed to update photo.'),
        'danger'
      );
    }
  }

  // The small menu next to the pencil
  function toggleMenu(open) {
    profileAvatarMenu?.classList.toggle('is-open', open);
    profileAvatarButton?.setAttribute('aria-expanded', String(open));
  }

  function isMenuOpen() {
    return Boolean(profileAvatarMenu?.classList.contains('is-open'));
  }

  function bind() {
    crop.bind();
    saveBar.add({
      isDirty: () => pendingUrl !== null,
      save: saveAvatar,
      discard: () => setPending(savedUrl)
    });

    profileAvatarPreview?.addEventListener('error', () => {
      delete profileAvatarPreview.dataset.url;
      profileAvatarPreview.classList.add('hidden');
      if (profileAvatarFallback) {
        profileAvatarFallback.classList.remove('hidden');
      }
      if (profileAvatarRemove) {
        profileAvatarRemove.disabled = true;
      }
    });

    profileAvatarButton?.addEventListener('click', () =>
      toggleMenu(!isMenuOpen())
    );
    document.addEventListener('click', (event) => {
      if (!profileAvatarWrap?.contains(event.target)) toggleMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !isMenuOpen()) return;
      if (crop.isOpen()) return;
      toggleMenu(false);
      profileAvatarButton?.focus();
    });

    profileAvatarChange?.addEventListener('click', () => {
      toggleMenu(false);
      profileAvatarFile?.click();
    });

    profileAvatarFile?.addEventListener('change', () => {
      const file = profileAvatarFile.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('Choose an image file.', 'danger');
        profileAvatarFile.value = '';
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        showToast('Image must be under 2MB.', 'danger');
        profileAvatarFile.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) return;
        if (!crop.available) setPending(result);
        else crop.open(result, file.type);
      };
      reader.readAsDataURL(file);
      // lets the same file be picked again after Discard
      profileAvatarFile.value = '';
    });

    profileAvatarRemove?.addEventListener('click', () => {
      toggleMenu(false);
      setPending('');
    });
  }

  return {
    bind,
    setAvatarPreview
  };
}

export { createProfileAvatarFeature };
