import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  MONGODB_URI: {
    schema: (value) => value || undefined,
    description: 'MongoDB Atlas connection string. Without it the prototype uses an in-memory store.'
  },
  MONGODB_DB: {
    schema: (value) => value ?? 'clippyy',
    description: 'Atlas database name.'
  },
  EDIT_KEY_PEPPER: {
    schema: (value) => value ?? 'clippyy-prototype-pepper',
    description: 'Secret used to HMAC edit keys.'
  }
});
