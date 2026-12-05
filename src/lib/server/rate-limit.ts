const buckets = new Map<string, number[]>();

/** In-memory for the prototype; use a shared store for multi-instance deployments. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const previous = buckets.get(key) ?? [];
  const recent = previous.filter((timestamp) => timestamp > now - windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  return true;
}
