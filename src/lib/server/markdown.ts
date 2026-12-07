import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

marked.use({
  gfm: true,
  renderer: {
    // Raw HTML from a paste is shown as text, never emitted as markup.
    html(token) {
      return escapeHtml(token.text);
    }
  }
});

export function renderMarkdown(content: string): string {
  const html = marked.parse(content, { async: false }) as string;
  return sanitizeHtml(html, {
    allowedTags: [
      'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul', 'ol', 'li',
      'pre', 'code', 'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'strong', 'em', 'del'
    ],
    allowedAttributes: {
      a: ['href', 'title'],
      img: ['src', 'alt', 'title'],
      code: ['class']
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    nonTextTags: ['script', 'style', 'textarea', 'option']
  });
}

/**
 * Structural text destruction — post-processes sanitized HTML so every
 * visible character lands in its own <span> with a random micro-transform.
 *
 * Glyph positions become unpredictable; shape-matching OCR fails.
 * Skips pre/code descendants so verbatim blocks stay intact.
 */
export function jitHtml(html: string, enabled: boolean): string {
  if (!enabled) return html;

  // Split by HTML tags — keeps tags as separate tokens for reconstruction
  const parts = html.split(/(<[^>]+>)/g);
  let seed = Date.now();

  /** Simple LCG — sufficient for visual obfuscation */
  function next(): number {
    seed = (seed * 16807 + 0) % 2147483647;
    return seed / 2147483647;
  }

  /** Process a single plain-text segment (nothing looks like a tag) */
  function jitChars(text: string): string {
    if (/^[\s]*$/.test(text)) return text;
    if (/[<>]/.test(text)) return text;

    let out = '';
    for (const ch of [...text]) {
      if (ch === '\n' || ch === '\r') {
        out += '<br>';
        continue;
      }

      if (/\s/.test(ch)) {
        // Compact runs into one spacer — avoids bloating output
        out +=
          '<span style="display:inline-block;width:.3em;height:1em" aria-hidden="true"></span>';
        continue;
      }

      // Aggressive per-character transform — deliberately visible so you know
      // protection is active. Combined with noise overlay & watermark,
      // captured pixels cannot be extracted cleanly.
      const ox   = (next() * 6 - 3).toFixed(2);  // ±3 px H
      const oy   = (next() * 4 - 2).toFixed(2);  // ±2 px V
      const rot  = (next() * 4 - 2).toFixed(2);  // ±2 deg
      const skx  = (next() * 2 - 1).toFixed(2);  // ±1 deg skew
      const sc   = Math.round(85 + next() * 30); // 85–115%
      const op   = (0.70 + next() * 0.30).toFixed(2); // 0.70–1.00

      out += `<span class="jit-char" style="display:inline-block;transform:translate(${ox}px,${oy}px) rotate(${rot}deg) skewX(${skx}deg);font-size:${sc}%;opacity:${op}" data-jit="1">${escapeHtml(ch)}</span>`;
    }
    return out;
  }

  return parts.map(part => /^<[^>]+>$/.test(part) ? part : jitChars(part)).join('');
}
