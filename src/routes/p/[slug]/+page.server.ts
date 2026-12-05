import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { retentionLabel } from '$lib/retention';
import { renderMarkdown } from '$lib/server/markdown';
import { renderOcrSvg } from '$lib/server/ocr';
import { store, validSlug } from '$lib/server/store';

export const load: PageServerLoad = async ({ params, url }) => {
  if (!validSlug(params.slug)) error(404, 'No slip here.');

  const paste = await store.find(params.slug);
  const now = Date.now();
  if (!paste) error(404, 'No slip here.');
  if (paste.expiresAt <= now) error(410, 'This slip has expired.');

  return {
    slug: paste.slug,
    title: paste.title || 'Untitled slip',
    html: paste.antiOcr ? '' : renderMarkdown(paste.content),
    svg: paste.antiOcr ? renderOcrSvg(paste.content) : '',
    antiCopy: Boolean(paste.antiCopy),
    antiOcr: Boolean(paste.antiOcr),
    createdAt: new Date(paste.createdAt).toUTCString(),
    expiresAt: new Date(paste.expiresAt).toUTCString(),
    retention: retentionLabel(paste.retention),
    edited: url.searchParams.get('edited') === '1'
  };
};
