# Clippyy prototype

A SvelteKit paste bin for temporary Markdown slips. No accounts: an author receives a private edit key at creation and uses it to edit the slip while it still exists.

## Run

```
npm install
npm run dev
```

With no `MONGODB_URI`, the prototype uses an in-memory store and sweeps expired slips every 30 seconds. To use MongoDB Atlas, set:

```
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/...
MONGODB_DB=clippyy
EDIT_KEY_PEPPER=<a long random value>
```

Atlas mode creates a unique index on `slug` and a TTL index on `expiresAt`. Logical expiry is also checked on every read, so expired content is never served even before the TTL monitor runs.

Use a database name that is not the same as the app name (`clippyy`). Netlify scans build output for configured env values, and `clippyy` appears throughout the bundle as the brand, so `MONGODB_DB=clippyy` is reported as an exposed secret even though it is not one.

## Deploy to Netlify

`netlify.toml` builds with `npm run build` and publishes `build`. `@sveltejs/adapter-netlify` writes the SSR function to `.netlify/v1/functions`; do not point Netlify's functions directory elsewhere. Set the environment variables above in the Netlify site settings, plus `ORIGIN` only if you configure `kit.paths.origin`. For a local production-like run, use `npx netlify dev`.

## Routes

- `/` — create a slip with optional anti-copy and anti-OCR guards; the response shows the public URL and edit key once, with copy buttons and a `.txt` download containing both.
- `/p/<slug>` — sanitized rendered Markdown with expiry metadata. Screenshot and print shortcuts are discouraged by default.
- `/p/<slug>/raw` — original Markdown as `text/plain` with `nosniff`; returns 403 when anti copy is enabled.
- `/p/<slug>/edit` — enter the private key, title, and new content; the erase time does not change.
- 404 and 410 have separate full-page states.

## Security notes

- Server-side Zod schemas reject unknown fields, malformed values, and operator-shaped input; MongoDB queries use only typed scalar values and hardcoded field names.
- Raw HTML is disabled in the Markdown parser and output passes through an allowlist sanitizer. Slugs are allowlisted before any database call.
- Edit keys use 32 CSPRNG bytes, are HMAC-SHA256 hashed at rest, verified in constant time, and rate limited. The key is never placed in a URL, log, cookie, browser storage, or later response.
- CSP is configured in SvelteKit; additional headers are set in `hooks.server.ts`. Client hydration is off, so the only script is one small external copy helper.
- Right-click is blocked across every slip page by default. Every slip also locks to a black overlay when the window loses focus, the tab is hidden, or a print starts. A reload is required to view it again; focus changes do not unlock it. It also blocks right-click and dragging on the content, disables selection, and omits content when printed. This is a heuristic against screenshot workflows that switch away from the page. An OS-level capture taken while the page is visible cannot be blocked.
- Anti copy additionally blocks copy/cut shortcuts and the raw endpoint. Anti OCR renders a jittered, noisy SVG instead of Markdown. Both are deterrents, not confidentiality controls.
- `npm test` covers sanitization, key verification, schema rejection, expiry, reading guards, and rate limiting.

## Prototype limits

- The rate-limit and one-time receipt state are process-local; a multi-instance deployment needs a shared store.
- `EDIT_KEY_PEPPER` falls back to a development value. Set a real value before any public use; changing it invalidates existing keys.
- This is not a substitute for the full PRD security review or an external penetration test.
