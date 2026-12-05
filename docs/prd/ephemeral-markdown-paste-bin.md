# Clippyy — Ephemeral Markdown Paste Bin

| Field | Value |
| --- | --- |
| Feature | Ephemeral Markdown Paste Bin |
| Product | Clippyy |
| Owner | Product owner (TBD) |
| Status | Draft |
| Date | 2026-12-06 |
| Version | 0.2 |

## Problem

People share code snippets, logs, and notes through chat and tickets, but most paste tools keep content forever or require an account. When a snippet contains credentials, customer data, or internal logs, permanent storage is a liability. The user needs a way to share text that disappears on its own after a period they choose.

The operator stated that security is a hard constraint: the system shall not permit cross-site scripting (XSS), database injection, or similar attacks. All paste content is untrusted input and must be filtered and sanitized before it is stored, rendered, or logged.

No usage data exists yet. **[Assumption]** The main use case is one-off sharing between two people, not long-term note storage or collaboration.

## Goals and non-goals

**Goals**

- Let anyone publish a text or Markdown paste without an account.
- Give the author control over how long the paste is available.
- Delete pastes automatically after that period, without manual moderation.
- Render Markdown safely, including code blocks, on the public paste page.
- Treat all author-supplied data as untrusted; validate, filter, and sanitize at the server boundary.
- Prevent XSS, NoSQL injection, and other input-driven attacks by design, not as later hardening.
- Track every change to code, configuration, tests, and documentation in git.
- Keep the implementation small enough to host on a single SvelteKit deployment with MongoDB Atlas.

**Non-goals**

- User accounts, login, or persistent personal libraries of pastes.
- Editing a paste after creation.
- Real-time collaborative editing.
- Long-term archives, backups, or export of expired content.
- Search across other users' pastes, or a public index of paste URLs.
- Password protection, burn-after-read, or custom slugs in v1 (see Open questions).
- A formal external penetration test or bug bounty program (see Open questions).

## Users / personas

- **Primary — Sharing author:** A developer or support engineer who needs to send a snippet, log, or note to a colleague and wants it gone later. Anonymous, no account.
- **Secondary — Paste reader:** The recipient who opens the link, reads the rendered content, and may copy code or view the raw text.
- **Internal — Operator:** The owner of the deployment who configures MongoDB Atlas, monitors errors and storage, reviews git history, and responds to abuse reports.

## Scope

**In scope**

- Create, retrieve, render, and auto-delete pastes.
- Author-selected retention period from a fixed set of options.
- Server-side validation plus Markdown rendering with sanitized output.
- Raw-text view served as plain text.
- Abuse controls: body-size limits, per-client rate limiting, and `noindex`.
- Security controls: allowlisted input, strict HTML sanitization, content-security policy, security headers, secret management, and dependency checks.
- All work tracked in git with small, descriptive commits.
- Minimal operational visibility: creation/read/expiry/security events and error logs.

**Out of scope**

- Authentication and authorization.
- Author-side management (early delete, edit, view counts in a dashboard).
- Search engines indexing paste content.
- Administrative UI for moderation; operator tasks are done in MongoDB Atlas and server logs.
- Server-side fetching of URLs included in paste content.

**Terminology**

- **Paste:** one stored document with content and an expiry time.
- **Author:** the client that created a paste; anonymous.
- **Slug:** the short unique identifier used in the paste URL.
- **Retention period:** the author's chosen time-to-live for a paste.
- **Expiry:** the timestamp at which a paste stops being served.
- **Rendered view:** Markdown converted to sanitized HTML.
- **Raw view:** the original content returned as plain text.
- **Sanitization:** removing or escaping content that could execute code or change the meaning of a query or response.

## Requirements

### Functional

**FR-1 — Create a paste.** The system shall accept a create request with required content, optional title, and a retention period. On success it shall store the document and return a URL containing the generated slug. Authors shall not need an account.

**FR-2 — Retention selection.** The author shall choose the retention period at creation time. **[Assumption]** The choices are 1 hour, 24 hours, 7 days, and 30 days. The default shall be 24 hours. The system shall compute `expiresAt` from server time at creation and shall reject any client-supplied timestamp or unlisted retention value.

**FR-3 — Slug generation.** The system shall generate a unique, URL-safe slug of at least 8 characters with at least 1e9 possible values. On a collision it shall retry with a new slug rather than overwrite an existing paste. The system shall enforce uniqueness with a database index and shall validate slugs against a fixed character allowlist before any database lookup.

**FR-4 — Retrieve a paste.** GET on a valid slug shall return the paste with title, creation time, retention period, and expiry time. Unknown slugs shall return a 404 "not found" page. Slugs whose `expiresAt` is in the past shall return a 410 "expired" page regardless of whether the document has been physically deleted yet. The title shall be output-encoded for HTML and shall not be inserted as raw markup.

**FR-5 — Filtered rendered view and raw view.** The system shall filter and sanitize all paste content on the server. The default view shall render Markdown to sanitized HTML: headings, lists, links, images, emphasis, tables, blockquotes, and fenced code blocks. Raw user HTML shall be disabled in the Markdown parser, and the resulting HTML shall pass through a strict allowlist sanitizer before rendering. A separate raw endpoint shall return the exact original content as `text/plain; charset=utf-8` with `X-Content-Type-Options: nosniff`. No XSS payload shall reach either response as executable markup.

**FR-6 — Automatic deletion.** The system shall create a TTL index on `expiresAt` in MongoDB Atlas so expired documents are removed without application cron jobs. Because MongoDB's TTL monitor runs periodically and roughly every 60 seconds **[Assumption — default Atlas behavior]**, serving logic shall enforce logical expiry from `expiresAt` on every read so no expired content is ever shown.

**FR-7 — Size and format limits.** **[Assumption]** Content shall be limited to 1 MB per paste and the title to 200 characters. The server shall enforce the body-size limit before buffering the entire request body. Requests over the limits shall be rejected with a clear, human-readable error before storage. Content shall be treated as UTF-8 text; binary uploads and invalid UTF-8 shall be rejected.

**FR-8 — Abuse controls.** **[Assumption]** The system shall limit each client IP to 10 paste creations per minute and return HTTP 429 when exceeded. The create form and raw endpoint shall be marked `noindex` via robots.txt and meta tags. Rate-limit and error responses shall not echo user input.

**FR-9 — Copy and share.** The author's post-create page shall show the full paste URL with a copy-to-clipboard control and a keyboard-accessible fallback for copying. Readers shall have controls to copy the rendered-source Markdown and to open the raw view.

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

**NFR-13 — Observability.** Structured logs shall record paste created, paste read, paste expired-on-read, validation rejected, sanitization removed-content, rate-limit hit, and database error events using a slug or request ID, never paste content. A small dashboard shall show create/read counts, 4xx/5xx rates, validation-rejection counts, and a count of reads that hit expired slugs. Operator shall receive an alert on repeated MongoDB connection failures or a spike in rejected hostile input.

### Development process

**DP-1 — Git is the source of truth.** A git repository shall exist at the project root. All source, configuration, tests, documentation, and the dependency lockfile shall be tracked. Generated build output, local environment files, secrets, and logs shall be excluded with `.gitignore`.

**DP-2 — Track every change.** Work shall be committed in small, descriptive commits as each requirement or fix is completed; no work shall be left uncommitted at the end of a working session. Each commit message shall reference the requirement or acceptance-criteria ID it implements. No commits or branches shall be created without a clear, reviewable purpose.

**DP-3 — No secrets in history.** A secret scan shall run before release, and it shall block commits or pull requests containing connection strings, API keys, or private keys. Any credential that reaches git history shall be treated as compromised and rotated. The initial commit shall contain no environment file with real values.

## Success metrics

| Metric | Type | Target | Instrumentation |
| --- | --- | --- | --- |
| Paste creation success rate among valid submissions | Leading | ≥ 98% | Server event `paste_created` / valid POST attempts |
| Median time from form submit to URL shown | Leading | < 2 s | Client timing event on the create page |
| Security regression suite pass rate | Leading | 100%; zero critical/high dependency advisories | CI results for XSS/injection payload tests plus `npm audit` |
| Weekly active authors (distinct client sessions creating ≥ 1 paste) | Lagging | Baseline in first 2 weeks, then set target | Count of distinct author sessions in server events |
| Stale-paste rate: pastes past `expiresAt` still present in Atlas after 2 minutes | Lagging | < 0.1% | Periodic Atlas count query against `expiresAt` |

Leading indicators are the first three. Lagging indicators are the last two. Targets marked as baselines shall be set after two weeks of production traffic.

## Acceptance criteria

- [ ] A paste can be created with each of the retention options, and the returned URL opens the paste.
- [ ] A paste created with default settings expires after 24 hours using server time.
- [ ] After expiry, the URL shows the "expired" page with HTTP 410, even if the document still exists in Atlas.
- [ ] A TTL index on `expiresAt` exists in Atlas and expired documents are gone within 2 minutes in a normal run.
- [ ] Fenced code blocks, headings, lists, links, tables, and images render in the rendered view.
- [ ] Raw view returns byte-for-byte the submitted Markdown with the correct content type and `nosniff`.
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

## Consistency notes

- One concept per term: **paste**, **author**, **slug**, **retention period**, **expiry**, **rendered view**, **raw view**, **sanitization** are used throughout.
- FR-4 handles expiry at read time; FR-6 handles physical deletion. Both are covered by separate acceptance criteria.
- FR-5 defines the sanitization behavior; NFR-2 through NFR-8 define the controls that enforce it. The XSS and injection acceptance criteria map to NFR-3 and NFR-4.
- DP-1 through DP-3 implement the operator's instruction to track every change in git; acceptance criteria verify the repository state at release.
- The brief says "SQL injection," but storage is MongoDB. NFR-4 therefore specifies **NoSQL injection** prevention; the same acceptance criterion covers operator-key injection in all request fields.
- All proposed values not supplied by the requester are marked **[Assumption]** and are tracked in Open questions.
