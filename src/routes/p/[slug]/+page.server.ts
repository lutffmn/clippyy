import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { retentionLabel } from '$lib/retention';
import { renderCode } from '$lib/server/code';
import { renderMarkdown } from '$lib/server/markdown';
import { renderOcrSvg } from '$lib/server/ocr';
import { store, validSlug } from '$lib/server/store';

export const load: PageServerLoad = async ({ params, url }) => {
  if (!validSlug(params.slug)) error(404, 'No slip here.');

  const paste = await store.find(params.slug);
  const now = Date.now();
  if (!paste) error(404, 'No slip here.');
  if (paste.expiresAt <= now) error(410, 'This slip has expired.');

  const code = !paste.antiOcr && paste.isCode ? renderCode(paste.content) : null;

  return {
    slug: paste.slug,
    title: paste.title || 'Untitled slip',
    html: paste.antiOcr || code ? '' : renderMarkdown(paste.content),
    svg: paste.antiOcr ? renderOcrSvg(paste.content) : '',
    code: code?.html ?? '',
    language: code?.language ?? '',
    isCode: Boolean(paste.isCode),
    antiCopy: Boolean(paste.antiCopy),
    antiOcr: Boolean(paste.antiOcr),
    createdAt: new Date(paste.createdAt).toUTCString(),
    expiresAt: new Date(paste.expiresAt).toUTCString(),
    retention: retentionLabel(paste.retention),
    edited: url.searchParams.get('edited') === '1'
  };
};
