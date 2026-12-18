/*
  public/js/home/features/guides/guides.js

  Guide expander interactions and guide-card visibility helpers.
*/

/* -------------------------------------------------------------------------- */
/* Expanders                                                                  */
/* -------------------------------------------------------------------------- */
// Moves the clicked guide's title from where it is on screen up to the top,
// in one smooth move
function glideToTop(element, duration = 600) {
  const startTop = element.getBoundingClientRect().top;
  const endTop = 16;
  const startAt = performance.now();
  const ease = (x) =>
    x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const step = (now) => {
    const progress = Math.min(1, (now - startAt) / duration);
    const wanted = startTop + (endTop - startTop) * ease(progress);
    const drift = element.getBoundingClientRect().top - wanted;
    if (drift) window.scrollTo({ top: window.scrollY + drift, behavior: 'instant' });
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function initGuideExpanders(root = document) {
  // only one guide open at a time: opening one closes the others
  const closers = new Map();
  root.querySelectorAll('.expander').forEach((details) => {
    const content = details.querySelector('.expander__content');
    const summary = details.querySelector('summary');
    const arrow = summary?.querySelector('i');
    if (!content || !summary) return;

    let isAnimating = false;
    let closeTimeout = null;

    const close = (instant = false) => {
      if (closeTimeout) {
        clearTimeout(closeTimeout);
        closeTimeout = null;
      }
      if (instant) {
        content.style.transition = 'none';
        content.style.gridTemplateRows = '0fr';
        details.removeAttribute('open');
        if (arrow) arrow.style.transform = '';
        void content.offsetHeight;
        content.style.transition = '';
        isAnimating = false;
        return;
      }
      isAnimating = true;
      if (arrow) {
        arrow.style.transform = 'rotate(0deg)';
      }
      content.style.gridTemplateRows = '1fr';
      void content.offsetHeight;
      requestAnimationFrame(() => {
        content.style.gridTemplateRows = '0fr';
      });
      
      closeTimeout = setTimeout(() => {
        details.removeAttribute('open');
        if (arrow) {
          arrow.style.transform = '';
        }
        isAnimating = false;
        closeTimeout = null;
      }, 400);
    };
    closers.set(details, close);

    summary.addEventListener('click', (event) => {
      event.preventDefault();
      if (isAnimating) return;

      if (details.open) {
        close();
      } else {
        // a guide above closes at once and the page is moved back before the
        // screen updates, so nothing jumps; then the clicked one glides up
        const topBefore = summary.getBoundingClientRect().top;
        let closedAbove = false;
        closers.forEach((closeOther, other) => {
          if (other === details || !other.open) return;
          const above = Boolean(
            other.compareDocumentPosition(details) &
              Node.DOCUMENT_POSITION_FOLLOWING
          );
          if (above) closedAbove = true;
          closeOther(above);
        });
        if (closedAbove) {
          const shift = summary.getBoundingClientRect().top - topBefore;
          window.scrollTo({ top: window.scrollY + shift, behavior: 'instant' });
          glideToTop(summary);
        }
        isAnimating = true;
        details.setAttribute('open', '');
        if (arrow) {
          arrow.style.transform = 'rotate(180deg)';
        }

        content.style.gridTemplateRows = '0fr';
        void content.offsetHeight;

        requestAnimationFrame(() => {
          content.style.gridTemplateRows = '1fr';
          setTimeout(() => {
            if (arrow) {
              arrow.style.transform = '';
            }
            isAnimating = false;
          }, 400);
        });
      }
    });

    if (!details.open) {
      content.style.gridTemplateRows = '0fr';
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Guide cards                                                                */
/* -------------------------------------------------------------------------- */
function toggleGuideCards(cards, shouldShow) {
  (cards || []).forEach((card) => {
    if (!card) return;
    card.classList.toggle('hidden', !shouldShow);
  });
}

export { initGuideExpanders, toggleGuideCards };
