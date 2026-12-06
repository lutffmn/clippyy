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

// Locking on focus loss only disrupts capture workflows that switch away from
// the page. An overlay screenshot tool leaves focus intact and is not blocked.
// The lock is deliberately sticky: a reload, not a focus event, clears it.
function lockForCapture() {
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
  area.addEventListener('contextmenu', (event) => event.preventDefault());
  /** @param {Event} event */
  area.addEventListener('dragstart', (event) => event.preventDefault());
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
