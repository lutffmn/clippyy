import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { clientIp } from '$lib/server/client-ip';
import { rateLimit } from '$lib/server/rate-limit';
import { byteLength, editSchema, MAX_CONTENT_BYTES, verifyEditKey } from '$lib/server/security';
import { store, validSlug } from '$lib/server/store';

export const load: PageServerLoad = async ({ params }) => {
  if (!validSlug(params.slug)) error(404, 'No slip here.');

  const paste = await store.find(params.slug);
  if (!paste) error(404, 'No slip here.');
  if (paste.expiresAt <= Date.now()) error(410, 'This slip has expired.');

  return {
    slug: paste.slug,
    title: paste.title,
    content: paste.content,
    expiresAt: new Date(paste.expiresAt).toUTCString()
  };
};

export const actions: Actions = {
  save: async ({ request, params }) => {
    if (!validSlug(params.slug)) error(404, 'No slip here.');

    const declared = Number(request.headers.get('content-length') ?? 0);
    if (declared > MAX_CONTENT_BYTES + 8192) {
      return fail(413, { message: 'That slip is too large. The limit is 1 MB.' });
    }

    const submitted = await request.formData();
    const parsed = editSchema.safeParse({
      key: submitted.get('key') ?? '',
      title: submitted.get('title') ?? '',
      content: submitted.get('content') ?? ''
    });

    if (!parsed.success) {
      return fail(400, {
        message: 'Enter your private key and some content.',
        title: String(submitted.get('title') ?? '').slice(0, 200),
        content: String(submitted.get('content') ?? '').slice(0, 1000)
      });
    }

    if (byteLength(parsed.data.content) > MAX_CONTENT_BYTES) {
      return fail(413, { message: 'That slip is too large. The limit is 1 MB.' });
    }

    if (!rateLimit(`edit:${clientIp(request)}:${params.slug}`, 10, 900_000)) {
      return fail(429, { message: 'Too many attempts on this slip. Try again later.' });
    }

    const paste = await store.find(params.slug);
    const now = Date.now();
    if (!paste) error(404, 'No slip here.');
    if (paste.expiresAt <= now) error(410, 'This slip has expired.');

    if (!verifyEditKey(parsed.data.key, paste.editKeyHash)) {
      return fail(403, {
        message: 'That key did not match this slip.',
        title: parsed.data.title,
        content: parsed.data.content
      });
    }

    const updated = await store.update(params.slug, parsed.data.title, parsed.data.content, now);
    if (!updated) error(410, 'This slip has expired.');

    redirect(303, `/p/${params.slug}?edited=1`);
  }
};
