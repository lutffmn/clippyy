# Clippyy — Ephemeral Markdown Paste Bin

| Field | Value |
| --- | --- |
| Feature | Ephemeral Markdown Paste Bin |
| Product | Clippyy |
| Owner | Product owner (TBD) |
| Status | Draft |
| Date | 2026-12-06 |
| Version | 0.3 |

## Problem

People share code snippets, logs, and notes through chat and tickets, but most paste tools keep content forever or require an account. When a snippet contains credentials, customer data, or internal logs, permanent storage is a liability. The user needs a way to share text that disappears on its own after a period they choose.

The operator stated that security is a hard constraint: the system shall not permit cross-site scripting (XSS), database injection, or similar attacks. All paste content is untrusted input and must be filtered and sanitized before it is stored, rendered, or logged.

The product shall have no account system anywhere. An author who needs to edit an existing paste presents a secret **edit key** issued at creation; there is no identity to log in with and no way to recover a lost key.

No usage data exists yet. **[Assumption]** The main use case is one-off sharing between two people, not long-term note storage or collaboration.

## Goals and non-goals

**Goals**

- Let anyone publish a text or Markdown paste without an account.
- Let the holder of a paste's edit key edit that paste while it still exists, without an account.
- Ensure edit keys cannot leak through URLs, logs, browser storage, or third-party scripts.
- Give the author control over how long the paste is available.
- Delete pastes automatically after that period, without manual moderation.
- Render Markdown safely, including code blocks, on the public paste page.
- Treat all author-supplied data as untrusted; validate, filter, and sanitize at the server boundary.
- Prevent XSS, NoSQL injection, and other input-driven attacks by design, not as later hardening.
- Track every change to code, configuration, tests, and documentation in git.
- Keep the implementation small enough to host on a single SvelteKit deployment with MongoDB Atlas.

**Non-goals**

- User accounts, signup, login, password reset, author profiles, or persistent personal libraries anywhere in the product.
- Restoring a lost edit key; with no account there is no identity to verify (see Open questions).
- Real-time collaborative editing.
- Long-term archives, backups, or export of expired content.
- Search across other users' pastes, or a public index of paste URLs.
- Password protection, burn-after-read, or custom slugs in v1 (see Open questions).
- A formal external penetration test or bug bounty program (see Open questions).

## Users / personas

- **Primary — Sharing author:** A developer or support engineer who needs to send a snippet, log, or note to a colleague and wants it gone later. Anonymous, no account. Receives one secret edit key at creation and can edit while the paste exists.
- **Secondary — Paste reader:** The recipient who opens the link, reads the rendered content, and may copy code or view the raw text.
- **Internal — Operator:** The owner of the deployment who configures MongoDB Atlas, monitors errors and storage, reviews git history, and responds to abuse reports.

## Scope

**In scope**

- Create, retrieve, render, edit, and auto-delete pastes.
- Account-free author editing authorized by a secret edit key.
- Author-selected retention period from a fixed set of options.
- Server-side validation plus Markdown rendering with sanitized output.
- Raw-text view served as plain text.
- Abuse controls: body-size limits, per-client rate limiting, and `noindex`.
- Security controls: allowlisted input, strict HTML sanitization, content-security policy, security headers, secret management, and dependency checks.
- All work tracked in git with small, descriptive commits.
- Minimal operational visibility: creation/read/expiry/security events and error logs.

**Out of scope**

- Any account system: signup, login, password reset, or author profiles.
- Author-side management beyond content and title edits: early delete, retention changes, key rotation, view counts, or a dashboard.
- Search engines indexing paste content.
- Administrative UI for moderation; operator tasks are done in MongoDB Atlas and server logs.
- Server-side fetching of URLs included in paste content.

**Terminology**

- **Paste:** one stored document with content and an expiry time.
- **Author:** the client that created a paste; anonymous.
- **Slug:** the short public identifier used in the paste URL; not a secret.
- **Edit key:** a server-generated secret identifier issued once at creation and required to edit a paste; it is not an account credential and is distinct from the slug.
- **Retention period:** the author's chosen time-to-live for a paste.
- **Expiry:** the timestamp at which a paste stops being served.
- **Rendered view:** Markdown converted to sanitized HTML.
- **Raw view:** the original content returned as plain text.
- **Sanitization:** removing or escaping content that could execute code or change the meaning of a query or response.

## Requirements

### Functional

**FR-1 — Create a paste.** The system shall accept a create request with required content, optional title, and a retention period. On success it shall store the document and return a URL containing the generated slug plus one edit key. Authors shall not need an account.

**FR-2 — Retention selection.** The author shall choose the retention period at creation time. **[Assumption]** The choices are 1 hour, 24 hours, 7 days, and 30 days. The default shall be 24 hours. The system shall compute `expiresAt` from server time at creation and shall reject any client-supplied timestamp or unlisted retention value.

**FR-3 — Slug generation.** The system shall generate a unique, URL-safe slug of at least 8 characters with at least 1e9 possible values. On a collision it shall retry with a new slug rather than overwrite an existing paste. The system shall enforce uniqueness with a database index and shall validate slugs against a fixed character allowlist before any database lookup.

**FR-4 — Retrieve a paste.** GET on a valid slug shall return the paste with title, creation time, retention period, and expiry time. Unknown slugs shall return a 404 "not found" page. Slugs whose `expiresAt` is in the past shall return a 410 "expired" page regardless of whether the document has been physically deleted yet. The title shall be output-encoded for HTML and shall not be inserted as raw markup.

**FR-5 — Filtered rendered view and raw view.** The system shall filter and sanitize all paste content on the server. The default view shall render Markdown to sanitized HTML: headings, lists, links, images, emphasis, tables, blockquotes, and fenced code blocks. Raw user HTML shall be disabled in the Markdown parser, and the resulting HTML shall pass through a strict allowlist sanitizer before rendering. A separate raw endpoint shall return the exact original content as `text/plain; charset=utf-8` with `X-Content-Type-Options: nosniff`. No XSS payload shall reach either response as executable markup.

**FR-6 — Automatic deletion.** The system shall create a TTL index on `expiresAt` in MongoDB Atlas so expired documents are removed without application cron jobs. Because MongoDB's TTL monitor runs periodically and roughly every 60 seconds **[Assumption — default Atlas behavior]**, serving logic shall enforce logical expiry from `expiresAt` on every read so no expired content is ever shown.

**FR-7 — Size and format limits.** **[Assumption]** Content shall be limited to 1 MB per paste and the title to 200 characters. The server shall enforce the body-size limit before buffering the entire request body. Requests over the limits shall be rejected with a clear, human-readable error before storage. Content shall be treated as UTF-8 text; binary uploads and invalid UTF-8 shall be rejected.

**FR-8 — Abuse controls.** **[Assumption]** The system shall limit each client IP to 10 paste creations per minute and return HTTP 429 when exceeded. The create form and raw endpoint shall be marked `noindex` via robots.txt and meta tags. Rate-limit and error responses shall not echo user input.

**FR-9 — Copy and share.** The author's post-create page shall show the full paste URL and the edit key, each with a copy-to-clipboard control and a keyboard-accessible fallback. It shall also offer a `.txt` download containing both values, generated locally from the displayed receipt. The page shall warn that the key is shown only once. The public paste page shall never show the edit key. Readers shall have controls to copy the rendered-source Markdown and to open the raw view.

**FR-10 — Edit key issuance.** For each paste the system shall generate an edit key with a cryptographically secure random source (at least 128 bits of entropy, URL-safe encoding) and store only a one-way SHA-256 or HMAC-SHA256 digest of it. The plaintext key shall appear once in the create response and never again in any later response, page, or API. The key shall be unique per paste. **[Assumption]** The edit key is required only for edits; public reads still use the public slug.

**FR-11 — Edit authorization flow.** The system shall offer an edit form reachable from the paste page. To open or submit an edit, the author shall supply the paste slug and the edit key. The system shall authorize only when the key digest matches the digest stored for that slug, the paste exists, and its `expiresAt` is in the future. A wrong key, a key belonging to a different paste, or an unknown or expired paste shall produce the same generic denied or expired response and shall not reveal whether the slug exists.

**FR-12 — Edit write.** **[Assumption]** Editable fields are content and title only; editing shall not reset or extend `expiresAt`. Authorization shall be rechecked at write time so a paste that expires between opening the form and submitting cannot be edited. Edited content shall pass the same validation and sanitization pipeline as creation (NFR-2, NFR-3) before it is stored or rendered. All edit writes shall be `POST`; `GET` shall never modify a paste.

**FR-13 — Optional reading guards.** At creation the author may independently enable **anti copy** and **anti OCR**. With anti copy enabled, the reader page blocks selection, context menu, and copy/cut shortcuts, hides the raw-source link, and the raw endpoint shall return HTTP 403. With anti OCR enabled, the reader page shall render sanitized content as a generated noisy SVG instead of Markdown HTML. When unchecked, the corresponding guard shall not apply. These are deterrents, not confidentiality controls.

### Non-functional

**NFR-1 — Performance.** Warm-cache p95 latency shall be under 400 ms for paste reads and under 800 ms for paste creation, measured at the server. The create-to-visible-URL flow shall feel immediate; client-side instrumentation shall report the time from form submit to URL shown.

**NFR-2 — Input validation at the trust boundary.** All request fields shall be validated with a server-side schema that enforces exact types, required/optional fields, length limits, and retention values from a fixed allowlist. Validation shall reject unknown fields, control characters that have no legitimate use in content or title, and malformed UTF-8. Client-side validation is a convenience only and shall never be trusted as a security control.

**NFR-3 — Sanitization and output encoding.** Every Markdown document shall be parsed with raw HTML disabled and every generated HTML fragment shall pass through a maintained allowlist sanitizer before reaching the page. Link and image URLs shall be restricted to `http:` and `https:`, with `mailto:` allowed for links only. Event-handler attributes, `style`, `srcdoc`, `iframe`, `object`, `embed`, `form`, and inline `<script>` shall be stripped. Any value inserted into HTML, attributes, URLs, or logs shall be encoded for that context. No raw HTML from a paste shall be injected with Svelte's `{@html}` or equivalent without prior sanitization.

**NFR-4 — NoSQL injection prevention.** The system shall not pass raw request objects into MongoDB queries, sorts, projections, or updates. All query values shall be typed scalars built from validated fields. Field names shall come from hardcoded constants, never from request input. User input containing `$` operator keys, arrays, or objects where a string is expected shall be rejected. Slugs shall be checked against `^[A-Za-z0-9_-]{8,64}$` before a lookup. The data-access layer shall expose narrow methods such as `insertPaste` and `findPasteBySlug` rather than a generic query builder.

**NFR-5 — Browser defenses.** All responses, including error pages and the raw endpoint, shall set a strict content security policy with `object-src 'none'`, `base-uri 'none'`, and no `unsafe-inline` or `unsafe-eval`; per-request nonces shall be used if SvelteKit hydration requires inline scripts. Responses shall also set `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and a minimal `Permissions-Policy`. Paste pages shall not expose unsanitized content in metadata, page titles, or URL fragments.

**NFR-6 — Secret and transport handling.** Connections to MongoDB Atlas shall use TLS. Credentials shall be read only from environment variables; `.env` files shall be gitignored and never committed. Logs, error messages, and telemetry shall not contain credentials, connection strings, or paste content. Any user-derived string written to logs shall have newlines and control characters removed to prevent log forging.

**NFR-7 — SSRF and path safety.** The system shall not fetch user-supplied URLs from the server. Images and links in Markdown shall be rendered for the browser only. User input shall never be used to build filesystem paths or template filenames.

**NFR-8 — Dependency security.** Dependencies shall be pinned through a committed lockfile. A dependency audit shall run in CI; releases shall have zero critical or high advisories. Security-relevant dependencies (Markdown parser, HTML sanitizer, schema validator) shall be maintained and reviewed before upgrades.

**NFR-9 — Privacy.** Pastes shall be physically deleted on expiry. The site shall set no tracking cookies and load no third-party analytics scripts that receive paste content. Operators shall be able to confirm deletion by querying Atlas.

**NFR-10 — Reliability.** [Assumption] Target availability is 99.9% monthly. Server 5xx responses shall stay below 0.1% of requests. Expired pastes shall be physically removed from Atlas within 2 minutes of `expiresAt` in normal operation. Security failures shall fail closed: if validation or sanitization fails, the paste shall not be stored or rendered.

**NFR-11 — Accessibility.** Create and read flows shall meet WCAG 2.2 AA: labeled form controls, visible focus states, keyboard access to all controls, error messages associated with their fields, and sufficient contrast.

**NFR-12 — Compatibility.** The site shall work on current Chrome, Firefox, Safari, and Edge, including mobile viewports. Clipboard actions shall degrade gracefully when the Clipboard API is unavailable. Security controls shall not depend on client-side checks.

**NFR-13 — Observability.** Structured logs shall record paste created, paste read, paste expired-on-read, validation rejected, sanitization removed-content, paste edit authorized, paste edit denied, paste edit expired, rate-limit hit, and database error events using a slug or request ID, never paste content or edit keys. A small dashboard shall show create/read counts, edit authorization counts, 4xx/5xx rates, validation-rejection counts, and a count of reads that hit expired slugs. Operator shall receive an alert on repeated MongoDB connection failures, a spike in rejected hostile input, or a spike in edit denials.

**NFR-14 — Edit key generation and storage.** Keys shall be generated server-side from a cryptographically secure random source with at least 128 bits of entropy and URL-safe characters only, and shall be accepted only as strings matching a fixed format **[Assumption]** of 32–64 base64url characters. Only a hash shall be stored; no endpoint, database field, backup, or log shall contain the plaintext key. A key shall stop authorizing edits as soon as its paste expires or is deleted.

**NFR-15 — Edit key leak prevention.** The edit key shall never appear in URLs, query strings, referrers, page titles, HTML rendered after creation, localStorage, sessionStorage, cookies, analytics payloads, error messages, or logs. Create and edit responses shall set `Cache-Control: no-store` and pages shall keep `Referrer-Policy: no-referrer`. The edit form shall use `autocomplete="off"` and shall not echo the entered key. Third-party scripts shall not run on create or edit pages.

**NFR-16 — Edit authorization hardening.** Key verification shall compare hashes in constant time. Failed attempts shall be rate limited per client IP and per paste **[Assumption]** at 10 attempts per 15 minutes. Denials shall be generic, shall not distinguish unknown slugs from wrong keys, and shall not disclose any part of the key. Authorization shall fail closed on validation or database errors. There shall be no alternate recovery, reset, or "forgot key" path without an account.

**NFR-17 — Edit audit events.** The system shall record `paste_edit_authorized`, `paste_edit_denied`, and `paste_edit_expired` events with a slug or request ID only, never the key or edited content. Operator shall receive an alert on a spike in edit denials.

### Development process

**DP-1 — Git is the source of truth.** A git repository shall exist at the project root. All source, configuration, tests, documentation, and the dependency lockfile shall be tracked. Generated build output, local environment files, secrets, and logs shall be excluded with `.gitignore`.

**DP-2 — Track every change.** Work shall be committed in small, descriptive commits as each requirement or fix is completed; no work shall be left uncommitted at the end of a working session. Each commit message shall reference the requirement or acceptance-criteria ID it implements. No commits or branches shall be created without a clear, reviewable purpose.

**DP-3 — No secrets in history.** A secret scan shall run before release, and it shall block commits or pull requests containing connection strings, API keys, or private keys. Any credential that reaches git history shall be treated as compromised and rotated. The initial commit shall contain no environment file with real values.

## Success metrics

| Metric | Type | Target | Instrumentation |
| --- | --- | --- | --- |
| Paste creation success rate among valid submissions | Leading | ≥ 98% | Server event `paste_created` / valid POST attempts |
| Author edit verification success rate for correct edit keys | Leading | ≥ 98% accepted with zero false accepts in security tests | `paste_edit_authorized` / valid edit attempts plus automated negative-key suite |
| Security regression suite pass rate | Leading | 100%; zero critical/high dependency advisories | CI results for XSS/injection payload tests plus `npm audit` |
| Weekly active authors (distinct client sessions creating ≥ 1 paste) | Lagging | Baseline in first 2 weeks, then set target | Count of distinct author sessions in server events |
| Stale-paste rate: pastes past `expiresAt` still present in Atlas after 2 minutes | Lagging | < 0.1% | Periodic Atlas count query against `expiresAt` |

Leading indicators are the first three. Lagging indicators are the last two. Targets marked as baselines shall be set after two weeks of production traffic.

## Acceptance criteria

- [ ] A paste can be created with each of the retention options, and the returned URL opens the paste.
- [ ] Creation returns an edit key exactly once; reloading the create page, fetching the paste, or querying any API never returns it again.
- [ ] The receipt offers a `.txt` download containing both the public link and the edit key, and no download endpoint appears in site routes.
- [ ] The database document contains only a hash of the edit key; no plaintext key is present in Atlas, backups, or logs.
- [ ] A correct edit key with the matching slug edits an existing, unexpired paste; the public paste page never shows the key.
- [ ] A wrong key, a key from a different paste, or a key used with an unknown slug returns a generic denial and does not reveal whether the slug exists.
- [ ] Editing with a correct key after expiry returns 410 and the paste remains unchanged; an edit submitted after expiry between form load and POST is rejected.
- [ ] Ten failed edit attempts per IP per 15 minutes return HTTP 429; verification uses constant-time hash comparison.
- [ ] Edit requests with XSS or NoSQL injection payloads are validated and sanitized exactly as on creation; GET requests never modify a paste.
- [ ] No edit key appears in URLs, logs, error pages, HTML after creation, browser storage, analytics, or caches; create and edit responses set `Cache-Control: no-store`.
- [ ] A paste created with default settings expires after 24 hours using server time.
- [ ] After expiry, the URL shows the "expired" page with HTTP 410, even if the document still exists in Atlas.
- [ ] A TTL index on `expiresAt` exists in Atlas and expired documents are gone within 2 minutes in a normal run.
- [ ] Fenced code blocks, headings, lists, links, tables, and images render in the rendered view.
- [ ] Raw view returns byte-for-byte the submitted Markdown with the correct content type and `nosniff`.
- [ ] Each guard can be enabled independently; anti copy blocks selection and returns 403 on the raw endpoint, anti OCR renders a noisy SVG, and unguarded slips remain normal.
- [ ] An automated suite submits XSS payloads: `<script>`, inline event handlers, `javascript:` and `data:` URLs, SVG `onload`, `iframe`, `object`, `form`, and `style` attributes. No payload produces executable markup or a forbidden attribute in either view.
- [ ] A malicious title containing HTML, newline characters, or control characters is rendered or rejected without injecting markup or forging a log line.
- [ ] An automated suite submits NoSQL injection payloads in slug, title, content, and retention fields, including `{"$ne": null}`, `{"$gt": ""}`, arrays, objects, and unexpected keys. Each is rejected with HTTP 400 or handled as a plain string, and no query operator reaches MongoDB.
- [ ] Slugs that fail the `^[A-Za-z0-9_-]{8,64}$` allowlist are rejected before any database call; no wildcard or regex lookups exist in the data-access layer.
- [ ] Every response, including 404/410/429/500 and the raw endpoint, carries the security headers from NFR-5 and a CSP that blocks inline scripts.
- [ ] A server-side fetch attempt using a user-supplied URL in a paste produces no outbound request.
- [ ] Oversized bodies are rejected before the full body is buffered, and errors do not echo input.
- [ ] Unknown slugs return 404 and expired slugs return 410; the two cases are distinguishable to the user.
- [ ] 200 concurrent create attempts with the same slug source produce no overwritten pastes.
- [ ] Create and read flows pass keyboard-only navigation and a WCAG 2.2 AA automated check.
- [ ] No paste content, credentials, or connection string appears in logs, error responses, page titles, or analytics payloads.
- [ ] Dependency audit reports zero critical or high advisories, and the Markdown parser and sanitizer are on maintained versions.
- [ ] A git repository exists with the lockfile and all source files tracked; running a secret scan and `git status --short` at release shows no secrets and no uncommitted work.
- [ ] Commit messages reference requirement IDs, and the working tree is clean at the end of each working session.
- [ ] Paste pages include `noindex` and robots.txt disallows crawling of the paste routes.

## Dependencies and risks

| Dependency / risk | Impact | Mitigation |
| --- | --- | --- |
| MongoDB Atlas cluster, network access, and credentials | Blocks all storage | Provision cluster before implementation; store connection string in environment variables; allow the deployment host's egress addresses. |
| Atlas free/shared tier limits on storage and bandwidth | Creates fail or site slows under unexpected traffic | Monitor usage; set size and rate limits from FR-7/FR-8; upgrade tier if metrics approach limits. |
| MongoDB TTL monitor runs roughly every 60 seconds | Physical deletion is not instantaneous | Logical expiry check in FR-4/FR-6 ensures expired content is never served; acceptance criterion allows 2-minute cleanup window. |
| Markdown rendering is a common XSS source | Stored script execution against readers | Disable raw HTML in the parser, run an allowlist sanitizer, add CSP, and put hostile payloads in automated tests (NFR-3, NFR-5). |
| NoSQL injection through request fields or slug lookups | Unauthorized reads, writes, or data exposure | Schema validation, typed query values, hardcoded field names, slug allowlist, narrow data-access methods (NFR-2, NFR-4). |
| Credentials or local env files leak into git | Full Atlas compromise | Gitignore env files, secret scanning in CI/pre-commit, rotate any exposed credential, review initial commit (DP-3). |
| Vulnerable transitive dependencies | XSS or injection through a library | Committed lockfile, CI audit, zero critical/high advisories at release, timely upgrades (NFR-8). |
| Anonymous public writes invite spam or large content | Storage and bandwidth abuse | IP rate limiting, size cap, noindex, and operator alerting; add CAPTCHA only if abuse appears. |
| SvelteKit adapter / host connection pooling | Serverless cold starts can exhaust Atlas connections | Decide host and adapter before build (Open question 1); use a pooled Atlas connection and limit pool size. |
| No backups by design | Expired content cannot be recovered | This is intended behavior; document it in the UI so authors do not rely on Clippyy for permanent storage. |
| Bearer edit key can be stolen or shared | Unauthorized edits | High entropy, one-time display, no logging or URL exposure, restrictive headers, rate limits, generic denials (NFR-14–NFR-16). |
| Author loses the edit key | Cannot edit their paste | Explicit one-time warning and copy control; document that no recovery exists because there is no account (Open question 13). |
| Edit key or paste content leaks through CDN or browser caches | Unauthorized edits or content exposure | `no-store`, `no-referrer`, no third-party scripts, no credentials in query strings (NFR-15). |

## Open questions

| # | Question | Owner | Target |
| --- | --- | --- | --- |
| 1 | Which host and SvelteKit adapter (Node server vs. serverless)? Affects connection pooling and cost. | Product owner | Before implementation |
| 2 | Confirm the retention options in FR-2 and the 24-hour default. | Product owner | Before implementation |
| 3 | Confirm the 1 MB size cap, 200-character title limit, and 10/min rate limit in FR-7/FR-8. | Product owner | Before implementation |
| 4 | Should fenced code blocks use syntax highlighting? Any highlighter must be statically rendered and sanitized. | Product owner | Before implementation |
| 5 | Which secret-scanning and commit-hook tooling should be used for DP-3? | Product owner | Before implementation |
| 6 | Should an external penetration test or bug bounty be run before public launch? Currently out of scope. | Product owner | Before public launch |
| 7 | Do authors need a private management link for early deletion? Currently out of scope. | Product owner | Before public launch |
| 8 | What happens to username-like or custom slugs, if supported at all? Currently out of scope. | Product owner | Post-launch |
| 9 | Is password protection or burn-after-read needed? Currently out of scope. | Product owner | Post-launch |
| 10 | Which analytics, if any, may be used without sending paste content to third parties? | Product owner | Before public launch |
| 11 | Are editable fields limited to content and title, and should editing change the retention period? Assumption: content and title only, no extension. | Product owner | Before implementation |
| 12 | Should authors be able to delete a paste or rotate an edit key before expiry? Currently out of scope. | Product owner | Before public launch |
| 13 | Is losing an edit key acceptable with no recovery path, or should a recovery mechanism be designed without accounts? | Product owner | Before implementation |

## Consistency notes

- One concept per term: **paste**, **author**, **slug**, **retention period**, **expiry**, **rendered view**, **raw view**, **sanitization** are used throughout.
- FR-4 handles expiry at read time; FR-6 handles physical deletion. Both are covered by separate acceptance criteria.
- FR-5 defines the sanitization behavior; NFR-2 through NFR-8 define the controls that enforce it. The XSS and injection acceptance criteria map to NFR-3 and NFR-4.
- DP-1 through DP-3 implement the operator's instruction to track every change in git; acceptance criteria verify the repository state at release.
- The brief says "SQL injection," but storage is MongoDB. NFR-4 therefore specifies **NoSQL injection** prevention; the same acceptance criterion covers operator-key injection in all request fields.
- No account system exists; an edit key is a per-paste bearer secret, not a user identity. The brief's "unique identifier" is named **edit key** throughout.
- FR-10 issues the edit key, FR-11 authorizes with it, and FR-12 applies the edit; NFR-14 through NFR-17 define the protections, with matching acceptance criteria.
- FR-13's reading guards are per-paste options and are explicitly labeled as deterrents, not privacy guarantees.
- All proposed values not supplied by the requester are marked **[Assumption]** and are tracked in Open questions.
