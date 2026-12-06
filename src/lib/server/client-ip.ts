// Netlify sets x-nf-client-connection-ip itself; the other headers are fallbacks
// for local development and non-Netlify hosts.
export function clientIp(request: Request): string {
  return (
    request.headers.get('x-nf-client-connection-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}
