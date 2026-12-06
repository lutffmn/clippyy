import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';
import { clientIp } from '$lib/server/client-ip';
import { RETENTION } from '$lib/retention';
import { rateLimit } from '$lib/server/rate-limit';
import {
  byteLength,
  checkbox,
  createSchema,
  hashEditKey,
  MAX_CONTENT_BYTES,
  MAX_OCR_CHARS,
  newEditKey
} from '$lib/server/security';
import { newSlug, store } from '$lib/server/store';

export const actions: Actions = {
  default: async ({ request, url }) => {
    if (!rateLimit(`create:${clientIp(request)}`, 10, 60_000)) {
      return fail(429, { message: 'Too many slips in a minute. Try again shortly.' });
    }

    const declared = Number(request.headers.get('content-length') ?? 0);
    if (declared > MAX_CONTENT_BYTES + 4096) {
      return fail(413, { message: 'That slip is too large. The limit is 1 MB.' });
    }

    const submitted = await request.formData();
    const parsed = createSchema.safeParse({
      title: submitted.get('title') ?? '',
      content: submitted.get('content') ?? '',
      retention: submitted.get('retention') ?? '24h',
      antiCopy: checkbox(submitted.get('antiCopy')),
      antiOcr: checkbox(submitted.get('antiOcr')),
      isCode: checkbox(submitted.get('isCode'))
    });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return fail(400, {
        message: issue?.path[0] === 'content' ? 'Add some content first.' : 'Check the fields and try again.',
        title: String(submitted.get('title') ?? '').slice(0, 200),
        content: String(submitted.get('content') ?? '').slice(0, 1000),
        retention: String(submitted.get('retention') ?? '24h'),
        antiCopy: checkbox(submitted.get('antiCopy')),
        antiOcr: checkbox(submitted.get('antiOcr')),
        isCode: checkbox(submitted.get('isCode'))
      });
    }

    if (byteLength(parsed.data.content) > MAX_CONTENT_BYTES) {
      return fail(413, { message: 'That slip is too large. The limit is 1 MB.' });
    }

    if (parsed.data.antiOcr && Array.from(parsed.data.content).length > MAX_OCR_CHARS) {
      return fail(400, {
        message: `Anti-OCR slips are limited to ${MAX_OCR_CHARS} characters.`
      });
    }

    const now = Date.now();
    const editKey = newEditKey();
    const base = {
      title: parsed.data.title,
      content: parsed.data.content,
      retention: parsed.data.retention,
      antiCopy: parsed.data.antiCopy,
      antiOcr: parsed.data.antiOcr,
      isCode: parsed.data.isCode,
      createdAt: now,
      expiresAt: now + RETENTION[parsed.data.retention],
      editKeyHash: hashEditKey(editKey)
    };

    try {
      let slug = '';
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const candidate = newSlug();
        try {
          await store.create({ ...base, slug: candidate });
          slug = candidate;
          break;
        } catch (error) {
          if (attempt === 2) throw error;
        }
      }
      if (!slug) throw new Error('could not allocate a slug');

      return {
        slug,
        editKey,
        antiCopy: parsed.data.antiCopy,
        antiOcr: parsed.data.antiOcr,
        url: `${url.origin}/p/${slug}`
      };
    } catch {
      return fail(503, { message: 'Storage is unavailable right now. Nothing was saved.' });
    }
  }
};
