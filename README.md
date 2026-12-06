# Clippyy

Temporary Markdown slips with automatic expiry and anonymous editing.

Clippyy is a SvelteKit application backed by MongoDB Atlas. An author chooses how long a slip lives, receives a public link and a private edit key, and can edit the slip until it expires. There are no accounts and no key recovery. Expired slips are physically deleted.

## Features

- Markdown rendering with raw HTML disabled and allowlist sanitization.
- Retention of 1 hour, 24 hours, 7 days, or 30 days, chosen at creation.
- Anonymous editing with a one-time private key; the edit deadline is not changed by editing.
- A one-time receipt showing the public link and edit key, with copy buttons and a `.txt` download.
- Optional anti-copy guard that blocks selection, copy/cut shortcuts, and the raw endpoint.
- Default reading deterrents: right-click is blocked, slip content is hidden from print output, and the page locks to a black overlay on focus loss, tab hide, printing, or capture shortcuts until it is reloaded.
- Raw Markdown endpoint for slips without the anti-copy guard.

## Requirements

- Node.js 22 or newer.
- npm.
- A MongoDB Atlas cluster for persistent storage. Without one, Clippyy runs on an in-memory store intended only for local development.

## Quick start

```sh
npm install
# Create .env with the variables from the configuration section below.
npm run dev
```

The local store is in-memory and process-local: slips disappear when the process restarts, expired slips are swept every 30 seconds, and rate-limit state is not shared between workers.

## Configuration

Configuration is read through SvelteKit's private environment in `src/env.ts`.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | For persistent storage | none | Atlas connection string. Use the exact URI from Atlas → Database → Connect → Drivers. |
| `MONGODB_DB` | No | `clippyy` | Database name. Use a name other than `clippyy` in production: Netlify's secret scan treats that value as an exposed secret because the brand appears throughout the bundle. |
| `EDIT_KEY_PEPPER` | Yes in production | development-only value | HMAC secret for edit keys. Use a long random value. Rotating it invalidates every existing key. |
| `ORIGIN` | Custom domains only | Netlify URL variables | Canonical origin for generated links and CSRF checks. The default `*.netlify.app` domain works without it. |

Example for local Atlas development:

```sh
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/...
MONGODB_DB=slips
EDIT_KEY_PEPPER=<a long random value>
```

Atlas requires the deployment's egress addresses to be allowed in Network Access. The connection is opened on the first request that needs storage, not during the build.

## Deploy to Netlify

1. Connect the repository to Netlify. `netlify.toml` runs `npm run build` and publishes `build`.
2. Set `MONGODB_URI`, `MONGODB_DB`, and `EDIT_KEY_PEPPER` in the site's environment variables. `ORIGIN` is only needed for a custom domain.
3. Verify Atlas Network Access allows the deployment egress addresses.
4. Deploy. `@sveltejs/adapter-netlify` writes the SSR function to `.netlify/v1/functions` with the `nodejs22.x` runtime; do not override the functions directory.

For a local production-like run, use `npx netlify dev`. SvelteKit trusts Netlify's `URL`, `DEPLOY_PRIME_URL`, and `DEPLOY_URL` variables as CSRF origins, plus an opaque `null` origin for Firefox top-level form submissions.

## Using Clippyy

1. On `/`, write Markdown, pick a retention window, and optionally enable the anti-copy guard.
2. Submit the form. The receipt shows the public link and edit key once; save the `.txt` file if you need both later.
3. Share the public link. Readers see sanitized rendered Markdown on `/p/<slug>`.
4. To edit, open `/p/<slug>/edit`, enter the key, and change the title or content. The erase time does not change.
5. When the slip expires, its URL returns HTTP 410 and the document is removed from MongoDB.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Create a slip. |
| `/p/<slug>` | Public read view with expiry metadata. |
| `/p/<slug>/raw` | Original Markdown as `text/plain` with `nosniff`; HTTP 403 for anti-copy slips. |
| `/p/<slug>/edit` | Key-gated edit form. |
| 404 / 410 | Separate states for unknown and expired slips. |

## Security model

- All request fields are validated with strict Zod schemas. Unknown keys and operator-shaped values are rejected; MongoDB queries use typed scalar values and hardcoded field names.
- Slugs are allowlisted before any database call.
- Markdown is parsed with raw HTML disabled, then sanitized through an allowlist. Link URLs are restricted to `http:`, `https:`, and `mailto:`; event handlers and dangerous elements are removed.
- Edit keys contain 32 CSPRNG bytes, are HMAC-SHA256 hashed at rest, verified in constant time, and rate limited. Keys are never placed in URLs, logs, cookies, browser storage, or later responses.
- Creation, reads, and edits send `Cache-Control: no-store`; all responses set `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and a restrictive `Permissions-Policy`.
- CSP uses `default-src 'self'` and `script-src 'self'`, with no inline handlers or third-party scripts. Client hydration is off; the only scripts are two same-origin helpers, `copy.js` and `guards.js`.
- Reading deterrents are browser-level and are not confidentiality controls. An OS-level screenshot taken while the page remains focused cannot be prevented.

## Data lifecycle

- MongoDB expiry uses a TTL index on `expiresAt`; there is no soft delete.
- Every read also checks expiry, so expired content is never served while waiting for the TTL monitor.
- Editing never extends the retention window.
- No backups are kept by design; expired content cannot be recovered.

## Development

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Build the production site and Netlify function. |
| `npm run check` | Run SvelteKit sync and `svelte-check`. |
| `npm test` | Run the Vitest suite. |
| `npm run smoke` | Run the HTTP smoke test against a running server; set `SMOKE_BASE` if it is not on port 4173. |

Product requirements live in `docs/prd/ephemeral-markdown-paste-bin.md`.

## Known limits

- The in-memory store, rate limiter, and one-time receipt state are process-local. A multi-instance deployment needs a shared store.
- `EDIT_KEY_PEPPER` has a development fallback. Set a real value before public use.
- MongoDB's TTL monitor runs about once per minute, so physical deletion is not instantaneous, although reads already reject expired slips.
- This build has not had an external penetration test.
