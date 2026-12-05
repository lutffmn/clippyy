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

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element) || !event.target.closest('[data-download-receipt]')) return;

  const url = document.getElementById('slip-url')?.textContent?.trim();
  const key = document.getElementById('edit-key')?.textContent?.trim();
  if (!url || !key) return;

  const slug = url.match(/\/p\/([A-Za-z0-9_-]+)/)?.[1] ?? 'slip';
  const text =
    `Clippyy slip\n\nPublic link: ${url}\nEdit key: ${key}\n\n` +
    'Save this file. The key is shown only once and cannot be recovered.\n';
  const objectUrl = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `clippyy-${slug}.txt`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
});
