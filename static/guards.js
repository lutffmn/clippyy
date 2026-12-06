// Browser-level deterrents only. No inline handlers, so CSP stays strict.
const copyAreas = /** @type {HTMLElement[]} */ (
  Array.from(document.querySelectorAll('[data-protect-copy="1"]'))
);
for (const area of copyAreas) {
  /** @param {Event} event */
  area.addEventListener('contextmenu', (event) => event.preventDefault());
  /** @param {Event} event */
  area.addEventListener('copy', (event) => event.preventDefault());
  /** @param {Event} event */
  area.addEventListener('cut', (event) => event.preventDefault());
  /** @param {Event} event */
  area.addEventListener('dragstart', (event) => event.preventDefault());
  /** @param {KeyboardEvent} event */
  area.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && ['c', 'C', 'x', 'X'].includes(event.key)) {
      event.preventDefault();
    }
  });
}

const screenshotAreas = /** @type {HTMLElement[]} */ (
  Array.from(document.querySelectorAll('[data-anti-screenshot="1"]'))
);

// Blanking on focus loss only disrupts capture workflows that switch away from
// the page. An overlay screenshot tool leaves focus intact and is not blocked.
function hideForCapture() {
  document.documentElement.dataset.captureShield = '1';
  for (const area of screenshotAreas) area.dataset.hiddenForCapture = '1';
}

function showAfterCapture() {
  delete document.documentElement.dataset.captureShield;
  for (const area of screenshotAreas) delete area.dataset.hiddenForCapture;
}

/** @param {KeyboardEvent} event */
function isCaptureShortcut(event) {
  return (
    event.key === 'PrintScreen' ||
    (event.shiftKey &&
      (event.ctrlKey || event.metaKey) &&
      ['s', 'S', '3', '4', '5'].includes(event.key))
  );
}

for (const area of screenshotAreas) {
  /** @param {Event} event */
  area.addEventListener('contextmenu', (event) => event.preventDefault());
  /** @param {Event} event */
  area.addEventListener('dragstart', (event) => event.preventDefault());
}

/** @param {KeyboardEvent} event */
document.addEventListener('keydown', (event) => {
  if (!isCaptureShortcut(event)) return;
  hideForCapture();
  event.preventDefault();
});
document.addEventListener('keyup', showAfterCapture);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hideForCapture();
  else showAfterCapture();
});
window.addEventListener('blur', hideForCapture);
window.addEventListener('focus', showAfterCapture);
window.addEventListener('beforeprint', hideForCapture);
window.addEventListener('afterprint', showAfterCapture);
