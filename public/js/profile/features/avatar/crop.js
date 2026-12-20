/*
  public/js/profile/features/avatar/crop.js

  Moving and zooming a new photo before it's saved.
*/

// onApply gets the finished picture as a data URL
function createPhotoCrop({ onApply }) {
  const cropModal = document.getElementById('profileCropModal');
  const cropStage = document.getElementById('profileCropStage');
  const cropImage = document.getElementById('profileCropImage');
  const cropZoom = document.getElementById('profileCropZoom');
  const CROP_OUT = 256;
  const MAX_ZOOM = 4;
  const crop = { width: 0, height: 0, base: 1, zoom: 1, x: 0, y: 0, size: 280 };

  // the image always covers the whole circle
  function drawCrop() {
    const scale = crop.base * crop.zoom;
    crop.x = Math.min(0, Math.max(crop.size - crop.width * scale, crop.x));
    crop.y = Math.min(0, Math.max(crop.size - crop.height * scale, crop.y));
    cropImage.style.transform = `translate(${crop.x}px, ${crop.y}px) scale(${scale})`;
  }

  // zooms around a point, the middle by default
  function setCropZoom(next, cx = crop.size / 2, cy = crop.size / 2) {
    const zoom = Math.min(MAX_ZOOM, Math.max(1, next));
    const before = crop.base * crop.zoom;
    const after = crop.base * zoom;
    crop.x = cx - ((cx - crop.x) / before) * after;
    crop.y = cy - ((cy - crop.y) / before) * after;
    crop.zoom = zoom;
    cropZoom.value = String(zoom);
    cropZoom.style.setProperty('--fill', `${((zoom - 1) / (MAX_ZOOM - 1)) * 100}%`);
    drawCrop();
  }

  function openCrop(src) {
    cropImage.onload = () => {
      crop.width = cropImage.naturalWidth;
      crop.height = cropImage.naturalHeight;
      cropModal.classList.add('modal-overlay--open');
      cropModal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
      crop.size = cropStage.clientWidth;
      crop.base = crop.size / Math.min(crop.width, crop.height);
      crop.zoom = 1;
      crop.x = (crop.size - crop.width * crop.base) / 2;
      crop.y = (crop.size - crop.height * crop.base) / 2;
      setCropZoom(1);
      cropModal.querySelector('.modal')?.focus({ preventScroll: true });
    };
    cropImage.src = src;
  }

  function closeCrop() {
    cropModal.classList.remove('modal-overlay--open');
    cropModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  // without the edges, scaling makes those a bit see-through
  function isSeeThrough(context) {
    const { data } = context.getImageData(1, 1, CROP_OUT - 2, CROP_OUT - 2);
    return data.some((value, i) => i % 4 === 3 && value < 250);
  }

  function applyCrop() {
    const scale = crop.base * crop.zoom;
    const canvas = document.createElement('canvas');
    canvas.width = CROP_OUT;
    canvas.height = CROP_OUT;
    const context = canvas.getContext('2d');
    context.drawImage(
      cropImage,
      -crop.x / scale,
      -crop.y / scale,
      crop.size / scale,
      crop.size / scale,
      0,
      0,
      CROP_OUT,
      CROP_OUT
    );
    // JPG is a lot smaller, only PNG can have see-through parts
    const url = isSeeThrough(context)
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.9);
    closeCrop();
    onApply(url);
  }

  function bindCrop() {
    if (!cropModal || !cropStage || !cropImage || !cropZoom) return;
    // drag with a mouse or one finger, pinch with two
    const pointers = new Map();
    let pinch = null;
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    cropStage.addEventListener('pointerdown', (event) => {
      cropStage.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      cropStage.classList.add('is-dragging');
      if (pointers.size === 2) pinch = { spread: spread(), zoom: crop.zoom };
    });
    cropStage.addEventListener('pointermove', (event) => {
      const last = pointers.get(event.pointerId);
      if (!last) return;
      if (pointers.size === 1) {
        crop.x += event.clientX - last.x;
        crop.y += event.clientY - last.y;
        drawCrop();
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const rect = cropStage.getBoundingClientRect();
        setCropZoom(
          (pinch.zoom * spread()) / pinch.spread,
          (a.x + b.x) / 2 - rect.left,
          (a.y + b.y) / 2 - rect.top
        );
      }
    });
    const release = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
      if (!pointers.size) cropStage.classList.remove('is-dragging');
    };
    cropStage.addEventListener('pointerup', release);
    cropStage.addEventListener('pointercancel', release);
    cropStage.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const rect = cropStage.getBoundingClientRect();
        setCropZoom(
          crop.zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08),
          event.clientX - rect.left,
          event.clientY - rect.top
        );
      },
      { passive: false }
    );
    cropZoom.addEventListener('input', () => setCropZoom(Number(cropZoom.value)));
    document
      .getElementById('profileCropOut')
      ?.addEventListener('click', () => setCropZoom(crop.zoom - 0.25));
    document
      .getElementById('profileCropIn')
      ?.addEventListener('click', () => setCropZoom(crop.zoom + 0.25));
    document
      .getElementById('profileCropApply')
      ?.addEventListener('click', applyCrop);
    document
      .getElementById('profileCropCancel')
      ?.addEventListener('click', closeCrop);
  }

  return {
    available: Boolean(cropModal),
    isOpen: () => Boolean(cropModal?.classList.contains('modal-overlay--open')),
    open: openCrop,
    bind: bindCrop
  };
}

export { createPhotoCrop };
