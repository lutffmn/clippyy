// Deterrent for slips whose author enabled anti copy. No inline handlers, so CSP stays strict.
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
