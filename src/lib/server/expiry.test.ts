import { describe, expect, it } from 'vitest';
import { load } from '../../routes/p/[slug]/+page.server';
import { newSlug, store } from './store';

function context(slug: string) {
  return { params: { slug }, url: new URL(`http://localhost/p/${slug}`) } as never;
}

async function seed(expiresAt: number) {
  const slug = newSlug();
  await store.create({
    slug,
    title: 'Expiry check',
    content: '# Keep me\n\nBody',
    createdAt: Date.now() - 2000,
    expiresAt,
    retention: '1h',
    editKeyHash: 'hash'
  });
  return slug;
}

describe('paste read expiry', () => {
  it('serves a live paste as sanitized HTML', async () => {
    const slug = await seed(Date.now() + 60_000);
    const result = await load(context(slug));
    expect(result).toMatchObject({ slug, title: 'Expiry check' });
    expect(result && 'html' in result ? result.html : '').toContain('<h1>Keep me</h1>');
  });

  it('returns 410 for an expired paste', async () => {
    const slug = await seed(Date.now() - 1000);
    await expect(load(context(slug))).rejects.toMatchObject({ status: 410 });
  });

  it('returns 404 for an unknown slug', async () => {
    await expect(load(context('AAAAAAAAAAAA'))).rejects.toMatchObject({ status: 404 });
  });
});
