import { describe, expect, it } from 'vitest';
import { renderCode } from './code';

describe('code rendering', () => {
  it('highlights a known language', () => {
    const { html, language } = renderCode('const answer = 42;');
    expect(html).toMatch(/class="hljs-[\w-]+"/);
    expect(html).toContain('answer');
    expect(language).toBeTruthy();
  });

  it('escapes scripts and drops unsafe attributes', () => {
    const { html } = renderCode('<script>alert(1)</script><img src=x onerror="alert(1)">');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;');
    const text = html.replace(/<[^>]*>/g, '');
    expect(text).toContain('&lt;script&gt;');
    expect(text).toContain('&lt;img');
    expect(text).not.toContain('<img');
    expect(text).not.toContain('<script');
  });

  it('keeps only allowlisted hljs classes', () => {
    const { html } = renderCode('const x = 1;');
    const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((match) =>
      match[1].split(/\s+/)
    );
    expect(classes.length).toBeGreaterThan(0);
    for (const name of classes) expect(name).toMatch(/^hljs-[\w-]+$/);
  });
});
