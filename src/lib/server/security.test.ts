import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';
import {
  checkbox,
  createSchema,
  editSchema,
  hashEditKey,
  newEditKey,
  verifyEditKey
} from './security';
import { rateLimit } from './rate-limit';
import { newSlug, store } from './store';

describe('markdown sanitization', () => {
  it('renders common markdown', () => {
    const html = renderMarkdown('# Title\n\n- one\n- two\n\n```js\nconst x = 1;\n```');
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<li>one</li>');
    expect(html).toContain('<pre>');
    expect(html).toContain('const x = 1;');
  });

  it('drops scripts, handlers, javascript and data URLs', () => {
    const html = renderMarkdown(
      '<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n' +
        '[click](javascript:alert(1)) [data](data:text/html,<script>alert(1)</script>)'
    );
    expect(html).not.toContain('<script');
    expect(html).not.toMatch(/<[^>]*onerror/i);
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('data:');
  });

  it('does not emit raw html from a paste', () => {
    const html = renderMarkdown('<iframe src="https://example.com"></iframe>');
    expect(html).not.toContain('<iframe');
  });
});

describe('edit keys', () => {
  it('verifies a matching key and rejects lookalikes', () => {
    const key = newEditKey();
    const hash = hashEditKey(key);
    expect(key).toMatch(/^[A-Za-z0-9_-]{32,64}$/);
    expect(verifyEditKey(key, hash)).toBe(true);
    expect(verifyEditKey(`${key}x`, hash)).toBe(false);
    expect(verifyEditKey(key, hash.replace(/^[0-9a-f]/, '0'))).toBe(false);
  });

  it('rejects malformed keys before comparison', () => {
    expect(verifyEditKey('${ne: null}', hashEditKey('short'))).toBe(false);
    expect(verifyEditKey('../../etc/passwd', hashEditKey('short'))).toBe(false);
  });
});

describe('input schemas', () => {
  it('rejects unknown fields and operator-shaped values', () => {
    expect(createSchema.safeParse({ content: 'x', $where: '1' }).success).toBe(false);
    expect(createSchema.safeParse({ content: 'x', retention: { $ne: null } }).success).toBe(false);
    expect(editSchema.safeParse({ key: 'short', content: 'x' }).success).toBe(false);
  });
});

describe('expiry', () => {
  it('refuses to update an expired paste and sweeps it', async () => {
    const slug = newSlug();
    await store.create({
      slug,
      title: 'old',
      content: 'old',
      createdAt: Date.now() - 2000,
      expiresAt: Date.now() - 1000,
      retention: '1h',
      editKeyHash: 'hash'
    });
    expect(await store.update(slug, 'new', 'new', Date.now())).toBe(false);
    await store.sweep(Date.now());
    expect(await store.find(slug)).toBeNull();
  });
});

describe('reading guards', () => {
  it('reads checkbox values and rejects raw strings in the schema', () => {
    expect(checkbox('on')).toBe(true);
    expect(checkbox(null)).toBe(false);
    expect(createSchema.safeParse({ content: 'x', antiCopy: 'on' }).success).toBe(false);
    expect(createSchema.safeParse({ content: 'x', antiCopy: true, antiOcr: true }).success).toBe(true);
    expect(createSchema.safeParse({ content: 'x', isCode: true }).success).toBe(true);
    expect(createSchema.safeParse({ content: 'x', isCode: 'on' }).success).toBe(false);
  });
});

describe('rate limit', () => {
  it('allows up to the limit in a window', () => {
    expect(rateLimit('test-bucket', 2, 1000, 0)).toBe(true);
    expect(rateLimit('test-bucket', 2, 1000, 10)).toBe(true);
    expect(rateLimit('test-bucket', 2, 1000, 20)).toBe(false);
    expect(rateLimit('test-bucket', 2, 1000, 1100)).toBe(true);
  });
});
