// Browser-level deterrents only. No inline handlers, so CSP stays strict.
const copyAreas = /** @type {HTMLElement[]} */ (
  Array.from(document.querySelectorAll('[data-protect-copy="1"]'))
);
for (const area of copyAreas) {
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

// Focus loss only covers capture workflows that switch away from the page.
// Snipping Tool can grab the pointer while the window keeps focus, so leaving
// the document with the pointer is treated as a capture trigger too. The lock
// is deliberately sticky: a reload, not a focus event, clears it.
function lockForCapture() {
  if (document.documentElement.dataset.captureShield === '1') return;
  document.documentElement.dataset.captureShield = '1';
  for (const area of screenshotAreas) area.dataset.hiddenForCapture = '1';
  if (document.querySelector('.capture-shield')) return;

  const shield = document.createElement('div');
  shield.className = 'capture-shield';
  shield.setAttribute('role', 'status');
  const message = document.createElement('p');
  message.textContent = 'Content locked. Reload this page to see the slip.';
  shield.append(message);
  document.body.append(shield);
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
  area.addEventListener('dragstart', (event) => event.preventDefault());
}

if (screenshotAreas.length > 0) {
  /** @param {Event} event */
  document.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** @param {KeyboardEvent} event */
document.addEventListener('keydown', (event) => {
  if (!isCaptureShortcut(event)) return;
  lockForCapture();
  event.preventDefault();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) lockForCapture();
});
window.addEventListener('blur', lockForCapture);
window.addEventListener('beforeprint', lockForCapture);

// Screen snip overlays sit above the page and take over pointer input without
// necessarily blurring the window. A pointer that leaves the document (rather
// than moving into a child element) is a reliable sign of that workflow.
/** @param {PointerEvent | MouseEvent} event */
function lockOnPointerExit(event) {
  if (event.relatedTarget === null) lockForCapture();
}
document.addEventListener('pointerleave', lockOnPointerExit);
document.addEventListener('mouseleave', lockOnPointerExit);

// A page can also be captured from inside the browser (e.g. an injected or
// embedded screen-sharing client). Lock before handing the stream back.
const mediaDevices = globalThis.navigator?.mediaDevices;
if (mediaDevices && typeof mediaDevices.getDisplayMedia === 'function') {
  const captureDisplay = mediaDevices.getDisplayMedia.bind(mediaDevices);
  mediaDevices.getDisplayMedia = (/** @type {[DisplayMediaStreamOptions?]} */ ...args) => {
    lockForCapture();
    return captureDisplay(...args);
  };
}
