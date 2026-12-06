// Browser-level deterrents only. No inline handlers, so CSP stays strict.
for (const area of document.querySelectorAll('[data-protect-copy="1"]')) {
  area.addEventListener('contextmenu', (event) => event.preventDefault());
  area.addEventListener('copy', (event) => event.preventDefault());
  area.addEventListener('cut', (event) => event.preventDefault());
  area.addEventListener('dragstart', (event) => event.preventDefault());
  area.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && ['c', 'C', 'x', 'X'].includes(event.key)) {
      event.preventDefault();
    }
  });
}

const screenshotAreas = document.querySelectorAll('[data-anti-screenshot="1"]');

function hideForCapture() {
  for (const area of screenshotAreas) area.dataset.hiddenForCapture = '1';
}

function showAfterCapture() {
  for (const area of screenshotAreas) delete area.dataset.hiddenForCapture;
}

function isCaptureShortcut(event) {
  return (
    event.key === 'PrintScreen' ||
    (event.shiftKey &&
      (event.ctrlKey || event.metaKey) &&
      ['s', 'S', '3', '4', '5'].includes(event.key))
  );
}

for (const area of screenshotAreas) {
  area.addEventListener('contextmenu', (event) => event.preventDefault());
  area.addEventListener('dragstart', (event) => event.preventDefault());
}

document.addEventListener('keydown', (event) => {
  if (!isCaptureShortcut(event)) return;
  hideForCapture();
  event.preventDefault();
});
document.addEventListener('keyup', showAfterCapture);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) showAfterCapture();
});
window.addEventListener('blur', showAfterCapture);
window.addEventListener('beforeprint', hideForCapture);
window.addEventListener('afterprint', showAfterCapture);
