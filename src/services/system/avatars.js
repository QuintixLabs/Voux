/*
  src/services/system/avatars.js

  Avatar URL validation, file writes, and safe cleanup helpers.
*/

// the browser makes them 256 x 256. A tiny file can still be a huge picture
const MAX_SIDE = 1024;

// [width, height] from the start of the file, or null
function readSize(buffer, ext) {
  if (ext === 'png') {
    return buffer.length < 24
      ? null
      : [buffer.readUInt32BE(16), buffer.readUInt32BE(20)];
  }
  let at = 2;
  while (at + 9 <= buffer.length && buffer[at] === 0xff) {
    const marker = buffer[at + 1];
    // C0 to CF hold the size, except these three
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [buffer.readUInt16BE(at + 7), buffer.readUInt16BE(at + 5)];
    }
    at += 2 + buffer.readUInt16BE(at + 2);
  }
  return null;
}

function createAvatarService(deps) {
  const { fs, path, avatarUploadsDir, staticDir, avatarMaxBytes } = deps;

  /* -------------------------------------------------------------------------- */
  /* Avatar data URL parsing                                                    */
  /* -------------------------------------------------------------------------- */
  function isDataImageUrl(value) {
    return /^data:image\/(png|jpeg|jpg);base64,/.test(value || '');
  }

  function extractDataImage(value) {
    if (!isDataImageUrl(value)) return null;
    const match = /^data:image\/(png|jpeg|jpg);base64,(.*)$/s.exec(value);

    if (!match) return null;
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    return { ext, data: match[2] || '' };
  }

  /* -------------------------------------------------------------------------- */
  /* Avatar path safety                                                         */
  /* -------------------------------------------------------------------------- */
  function sanitizeAvatarRelativePath(value) {
    const raw = String(value || '')
      .trim()
      .replace(/\\/g, '/');
    if (!raw || raw.includes('\0')) return null;

    const normalized = path.posix.normalize(`/${raw}`).replace(/^\/+/, '');
    if (!normalized || normalized.startsWith('..')) return null;
    return normalized;
  }

  function resolveSafeChildPath(baseDir, childRelativePath) {
    const root = path.resolve(baseDir);
    const target = path.resolve(root, childRelativePath);
    if (target === root) return null;
    if (!target.startsWith(`${root}${path.sep}`)) return null;
    return target;
  }

  /* -------------------------------------------------------------------------- */
  /* Avatar file cleanup                                                        */
  /* -------------------------------------------------------------------------- */
  function safeRemoveAvatarFile(avatarUrl) {
    if (!avatarUrl || typeof avatarUrl !== 'string') return;
    if (!avatarUrl.startsWith('/uploads/avatars/')) return;
    const relativePath = avatarUrl.replace(/^\/uploads\/avatars\//, '');
    const safeRelative = sanitizeAvatarRelativePath(relativePath);

    if (!safeRelative) return;
    const dataPath = resolveSafeChildPath(avatarUploadsDir, safeRelative);
    const publicAvatarUploadsDir = path.join(staticDir, 'uploads', 'avatars');
    const publicPath = resolveSafeChildPath(
      publicAvatarUploadsDir,
      safeRelative
    );

    if (!dataPath || !publicPath) return;
    try {
      fs.unlinkSync(dataPath);
    } catch {
      // ignore missing files
    }
    try {
      fs.unlinkSync(publicPath);
    } catch {
      // ignore missing files
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Avatar URL resolution                                                      */
  /* -------------------------------------------------------------------------- */
  function resolveAvatarUrl(userId, avatarUrl, existingUrl) {
    if (avatarUrl === undefined) return { value: undefined };
    const trimmed = String(avatarUrl || '').trim();
    if (!trimmed) {
      safeRemoveAvatarFile(existingUrl);
      return { value: null };
    }

    // Only allow local uploaded avatars or supported raster uploads.
    if (!isDataImageUrl(trimmed)) {
      const isLocalAvatar =
        trimmed.startsWith('/uploads/avatars/') &&
        /\.(png|jpe?g)$/i.test(trimmed);
      if (!isLocalAvatar) return { error: 'invalid_avatar' };

      const currentAvatar = String(existingUrl || '').trim();
      if (!currentAvatar || trimmed !== currentAvatar) {
        return { error: 'invalid_avatar' };
      }
      return { value: trimmed.slice(0, 2048) };
    }

    const extracted = extractDataImage(trimmed);
    if (!extracted) return { error: 'invalid_avatar' };

    const buffer = Buffer.from(extracted.data, 'base64');
    if (!buffer.length || buffer.length > avatarMaxBytes) {
      return { error: 'avatar_too_large' };
    }
    // the file has to really be a PNG or JPG, not only say so
    const isPng =
      buffer.length > 8 &&
      buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isJpg =
      buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (extracted.ext === 'png' ? !isPng : !isJpg) {
      return { error: 'invalid_avatar' };
    }
    const size = readSize(buffer, extracted.ext);
    if (!size || size.includes(0)) return { error: 'invalid_avatar' };
    if (Math.max(...size) > MAX_SIDE) return { error: 'avatar_too_large' };
    fs.mkdirSync(avatarUploadsDir, { recursive: true });
    safeRemoveAvatarFile(existingUrl);

    const filename = `${userId}-${Date.now()}.${extracted.ext}`;
    const filePath = path.join(avatarUploadsDir, filename);
    fs.writeFileSync(filePath, buffer);
    return { value: `/uploads/avatars/${filename}` };
  }

  return {
    resolveAvatarUrl
  };
}

module.exports = createAvatarService;
