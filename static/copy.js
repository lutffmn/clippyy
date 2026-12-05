// One small external script keeps CSP strict: no inline handlers anywhere.
document.addEventListener('click', async (event) => {
  const button = event.target instanceof Element ? event.target.closest('[data-copy]') : null;
  if (!button) return;

  const target = document.getElementById(button.getAttribute('data-copy') ?? '');
  const value = target?.textContent?.trim();
  if (!value) return;

  try {
    await navigator.clipboard.writeText(value);
    button.textContent = 'copied';
    window.setTimeout(() => {
      button.textContent = 'copy';
    }, 1600);
  } catch {
    target?.querySelector('input, textarea')?.select();
    button.textContent = 'select + copy';
  }
});
