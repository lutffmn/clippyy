import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import css from 'highlight.js/lib/languages/css';
import diff from 'highlight.js/lib/languages/diff';
import go from 'highlight.js/lib/languages/go';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import rust from 'highlight.js/lib/languages/rust';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import sanitizeHtml from 'sanitize-html';

for (const [name, language] of Object.entries({
  bash,
  c,
  cpp,
  css,
  diff,
  go,
  java,
  javascript,
  json,
  python,
  rust,
  sql,
  typescript,
  xml,
  yaml
})) {
  hljs.registerLanguage(name, language);
}

// Auto-detection is quadratic in registered languages, so very large slips
// skip it and fall back to escaped plain text.
const MAX_HIGHLIGHT_CHARS = 100_000;

export function renderCode(content: string): { html: string; language: string } {
  if (content.length > MAX_HIGHLIGHT_CHARS) {
    return { html: escapeCode(content), language: 'text' };
  }

  const result = hljs.highlightAuto(content);
  const html = sanitizeHtml(result.value, {
    allowedTags: ['span'],
    allowedAttributes: { span: ['class'] },
    allowedClasses: { span: [/^hljs-[\w-]+$/] },
    disallowedTagsMode: 'discard'
  });
  const language = result.language ?? '';
  return { html, language: /^[a-z0-9+#-]+$/i.test(language) ? language : 'text' };
}

function escapeCode(value: string): string {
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
