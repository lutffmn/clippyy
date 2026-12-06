import adapter from '@sveltejs/adapter-netlify';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const origins = [process.env.ORIGIN, process.env.URL, process.env.DEPLOY_PRIME_URL, process.env.DEPLOY_URL].filter(
  (value): value is string => Boolean(value)
);
const siteOrigin = process.env.ORIGIN ?? process.env.URL ?? process.env.DEPLOY_PRIME_URL;

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter({ nodeVersion: 'nodejs22.x' }),
      alias: { $lib: 'src/lib' },
      paths: siteOrigin ? { origin: siteOrigin } : {},
      csrf: { trustedOrigins: origins },
      csp: {
          mode: 'hash',
          directives: {
            'default-src': ['self'],
            'script-src': ['self'],
            'style-src': ['self', 'unsafe-inline'],
            'img-src': ['self', 'data:'],
            'connect-src': ['self'],
            'font-src': ['self'],
            'frame-ancestors': ['none'],
            'object-src': ['none'],
            'base-uri': ['none'],
            'form-action': ['self']
          }
      }
    })
  ]
});
