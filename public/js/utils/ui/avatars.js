/*
  public/js/utils/ui/avatars.js

  Profile pictures in lists, without flashing.
*/

function createAvatars() {
  const saved = new Map();

  function makeAvatar(name, url) {
    const avatar = document.createElement('span');
    avatar.className = 'ui-avatar';
    if (url) {
      const image = document.createElement('img');
      image.src = url;
      image.alt = '';
      avatar.append(image);
    } else {
      avatar.textContent = name.trim().charAt(0).toUpperCase() || '?';
    }
    return avatar;
  }

  return function getAvatar(id, name, url) {
    const look = url || name;
    if (saved.get(id)?.look !== look) {
      saved.set(id, { look, avatar: makeAvatar(name, url) });
    }
    return saved.get(id).avatar;
  };
}

export { createAvatars };
