const base = process.env.SMOKE_BASE ?? 'http://127.0.0.1:4173';
const checks = [];

function check(name, condition, detail = '') {
  checks.push({ name, ok: Boolean(condition), detail });
}

async function form(path, fields) {
  return fetch(`${base}${path}`, {
    method: 'POST',
    headers: {
      origin: base,
      accept: 'text/html',
      'content-type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams(fields),
    redirect: 'manual'
  });
}

const payload = '# Incident 42\n\n- checked `logs`\n\n[bad](javascript:alert(1))\n\n<script>alert(1)</script>\n\n```js\nconsole.log("ok");\n```';
const created = await form('/', { title: 'Smoke <b>title</b>', content: payload, retention: '1h' });
const createdHtml = await created.text();
const publicLink = createdHtml.match(/id="slip-url"[^>]*>([^<]+)</)?.[1];
const slug = publicLink?.match(/\/p\/([A-Za-z0-9_-]+)/)?.[1];
const key = createdHtml.match(/id="edit-key"[^>]*>([A-Za-z0-9_-]+)</)?.[1];
check('public link uses server origin', publicLink?.startsWith(base), publicLink);

check('create returns 200', created.status === 200, `status ${created.status}`);
check('receipt contains slug and key', Boolean(slug && key));
check('no-store on create', created.headers.get('cache-control') === 'no-store');

if (!slug || !key) {
  console.log(checks.map((c) => `${c.ok ? 'PASS' : 'FAIL'} ${c.name} ${c.detail}`).join('\n'));
  process.exit(1);
}

const home = await fetch(base);
const csp = home.headers.get('content-security-policy') ?? '';
const scriptDirective = csp.split(';').find((part) => part.trim().startsWith('script-src')) ?? '';
check(
  'CSP blocks inline scripts',
  scriptDirective.includes("'self'") && !scriptDirective.includes('unsafe-inline') && !scriptDirective.includes('unsafe-eval'),
  scriptDirective.trim()
);
check('nosniff header', home.headers.get('x-content-type-options') === 'nosniff');
check('referrer policy', home.headers.get('referrer-policy') === 'no-referrer');
check('composer has retention options', (await home.text()).includes('Keep this slip for'));

const read = await fetch(`${base}/p/${slug}`);
const readHtml = await read.text();
check('rendered view renders markdown', readHtml.includes('<h1>Incident 42</h1>') && readHtml.includes('<pre>'));
check('rendered view strips executable markup', !readHtml.includes('<script>alert') && !readHtml.includes('href="javascript:'));
check('title is escaped', !readHtml.includes('<b>title</b>'));

const raw = await fetch(`${base}/p/${slug}/raw`);
check('raw view is exact plain text', (await raw.text()) === payload);
check('raw content type', raw.headers.get('content-type')?.startsWith('text/plain'));


const wrongAlt = await form(`/p/${slug}/edit?/save`, { key: 'A'.repeat(43), title: 'nope', content: 'tampered' });
const wrongAltHtml = await wrongAlt.text();
check('wrong key is denied generically', wrongAlt.status === 403 && wrongAltHtml.includes('did not match'));

const saved = await form(`/p/${slug}/edit?/save`, { key, title: 'Edited slip', content: '## Verified edit\n\nDone.' });
const location = saved.headers.get('location') ?? '';
check('correct key saves edit', saved.status === 303 && location.includes('edited=1'), `status ${saved.status}`);

const after = await fetch(`${base}/p/${slug}?edited=1`);
const afterHtml = await after.text();
check('edited content is rendered', afterHtml.includes('<h2>Verified edit</h2>') && afterHtml.includes('Slip updated'));

check('receipt offers txt download', createdHtml.includes('data-download-receipt="1"'));
check('normal slip keeps raw link', readHtml.includes('>raw source<'));
check('screenshot deterrent is on by default', readHtml.includes('data-anti-screenshot="1"'));

const guarded = await form('/', {
  title: 'Guarded',
  content: 'secret line',
  retention: '1h',
  antiCopy: 'on',
  antiOcr: 'on'
});
const guardedHtml = await guarded.text();
const guardedLink = guardedHtml.match(/id="slip-url"[^>]*>([^<]+)</)?.[1];
const guardedSlug = guardedLink?.match(/\/p\/([A-Za-z0-9_-]+)/)?.[1];
check('guarded slip creates', guarded.status === 200 && Boolean(guardedSlug));

if (guardedSlug) {
  const guardedRead = await fetch(`${base}/p/${guardedSlug}`);
  const guardedBody = await guardedRead.text();
  check('guarded slip shows both badges', guardedBody.includes('anti copy') && guardedBody.includes('anti OCR'));
  check('guarded slip blocks copy', guardedBody.includes('data-protect-copy="1"') && !guardedBody.includes('>raw source<'));
  check('guarded slip keeps screenshot deterrent', guardedBody.includes('data-anti-screenshot="1"'));
  check('guarded slip renders noisy SVG', guardedBody.includes('<svg') && guardedBody.includes('<line'));
  const guardedRaw = await fetch(`${base}/p/${guardedSlug}/raw`);
  check('guarded raw view is 403', guardedRaw.status === 403, `status ${guardedRaw.status}`);
}

const missing = await fetch(`${base}/p/AAAAAAAAAAAA`);
check('unknown slug is 404', missing.status === 404, `status ${missing.status}`);

for (const result of checks) {
  console.log(`${result.ok ? 'PASS' : 'FAIL'} ${result.name}${result.detail ? ` (${result.detail})` : ''}`);
}
if (checks.some((result) => !result.ok)) process.exitCode = 1;
