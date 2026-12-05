# Clippyy prototype — design contract

**Screen job:** Write a temporary note, publish it, share the public link, keep the private edit key, edit while the note is still live, and see the note expire.

**Primary user and action:** An anonymous author publishing a Markdown slip. The single primary action is **Publish slip**.

## Hierarchy and workflow shape

- A single composer, not a marketing landing page: a narrow "how this works" rail on the left and the editor on the right.
- After publishing, a dedicated receipt screen shows the public URL and the one-time edit key in clearly separated regions.
- The reader screen puts the rendered note first and secondary actions (raw source, edit) below it.
- The edit screen reuses the composer's editor styling with an "unlock" field first.

## Allowed components

- Plain HTML forms from SvelteKit actions; labels, text inputs, textarea, radio group, and buttons.
- Hairline borders, uppercase mono eyebrows, tabular expiry metadata, and one accent color (rust) for time and warnings.
- Small inline status text for errors. No cards with heavy shadows, no decorative gradients, no avatar stacks, no invented metrics, no testimonials.

## Required states

- **Empty:** publish button is visibly inactive through native `required`; editor shows a Markdown hint.
- **Validation error:** field-level message below the form, submitted values preserved.
- **Success:** receipt page with URL and key, each with a copy control; key shown once.
- **Wrong key:** generic denial on the edit page; no disclosure of whether the slug exists.
- **Expired (410) / unknown (404):** distinct full-page states with different titles and copy.
- **Edited:** reader page shows a small confirmation line; expiry is unchanged.
- **Keyboard:** all controls reachable, visible focus, no JS-only path for publishing or editing.

## Responsive behavior

- Two columns above 900px; stacked single column below. Editor stays readable at 360px.
- Text size and tabular metadata remain legible without horizontal page scrolling.

## Observable acceptance criteria

- CSP and security headers present on every response; no inline event handlers.
- A note expires logically on read and physically via Atlas TTL (or prototype sweep).
- Every state above is reachable through real routes and can be inspected in rendered HTML.
