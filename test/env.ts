// Vitest alias for SvelteKit's private env module. Tests never set Atlas credentials.
export const MONGODB_URI = process.env.MONGODB_URI;
export const MONGODB_DB = process.env.MONGODB_DB ?? 'clippyy';
export const EDIT_KEY_PEPPER = process.env.EDIT_KEY_PEPPER ?? 'clippyy-prototype-pepper';
