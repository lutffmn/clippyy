import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { store, validSlug } from '$lib/server/store';

export const GET: RequestHandler = async ({ params }) => {
  if (!validSlug(params.slug)) error(404, 'No slip here.');

  const paste = await store.find(params.slug);
  if (!paste) error(404, 'No slip here.');
  if (paste.expiresAt <= Date.now()) error(410, 'This slip has expired.');
  if (paste.antiCopy) error(403, 'Raw source is disabled for this slip.');

  return new Response(paste.content, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'content-disposition': 'inline',
      'cache-control': 'no-store'
    }
  });
};
