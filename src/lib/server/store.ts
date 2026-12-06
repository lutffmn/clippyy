import { randomBytes } from 'node:crypto';
import { MONGODB_DB, MONGODB_URI } from '$app/env/private';
import { MongoClient, type Collection } from 'mongodb';
import type { Retention } from '$lib/retention';

export interface Paste {
  slug: string;
  title: string;
  content: string;
  createdAt: number;
  expiresAt: number;
  retention: Retention;
  editKeyHash: string;
  antiCopy?: boolean;
  antiOcr?: boolean;
  isCode?: boolean;
}

export interface PasteStore {
  create(paste: Paste): Promise<void>;
  find(slug: string): Promise<Paste | null>;
  update(slug: string, title: string, content: string, now: number): Promise<boolean>;
  sweep(now: number): Promise<void>;
}

const SLUG_RE = /^[A-Za-z0-9_-]{8,64}$/;

export function validSlug(value: string): boolean {
  return SLUG_RE.test(value);
}

export function newSlug(): string {
  return randomBytes(9).toString('base64url');
}

class MemoryStore implements PasteStore {
  private pastes = new Map<string, Paste>();

  async create(paste: Paste) {
    if (this.pastes.has(paste.slug)) throw new Error('slug collision');
    this.pastes.set(paste.slug, { ...paste });
  }

  async find(slug: string) {
    return this.pastes.get(slug) ?? null;
  }

  async update(slug: string, title: string, content: string, now: number) {
    const paste = this.pastes.get(slug);
    if (!paste || paste.expiresAt <= now) return false;
    this.pastes.set(slug, { ...paste, title, content });
    return true;
  }

  async sweep(now: number) {
    for (const [slug, paste] of this.pastes) {
      if (paste.expiresAt <= now) this.pastes.delete(slug);
    }
  }
}

class MongoStore implements PasteStore {
  private collectionPromise: Promise<Collection<Paste>> | null = null;

  constructor(private uri: string, private database: string) {}

  // Defer the connection until a real request needs it. Route analysis during
  // `vite build` must not try to reach Atlas.
  private get collection(): Promise<Collection<Paste>> {
    return (this.collectionPromise ??= (async () => {
      const client = new MongoClient(this.uri);
      await client.connect();
      const collection = client.db(this.database).collection<Paste>('pastes');
      await collection.createIndex({ slug: 1 }, { unique: true });
      await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      return collection;
    })());
  }

  async create(paste: Paste) {
    const collection = await this.collection;
    await collection.insertOne(paste);
  }

  async find(slug: string) {
    const collection = await this.collection;
    return collection.findOne({ slug });
  }

  async update(slug: string, title: string, content: string, now: number) {
    const collection = await this.collection;
    const result = await collection.updateOne(
      { slug, expiresAt: { $gt: now } },
      { $set: { title, content } }
    );
    return result.matchedCount === 1;
  }

  async sweep() {
    // MongoDB's TTL monitor handles physical deletion when MONGODB_URI is configured.
  }
}

const uri = MONGODB_URI;
export const store: PasteStore = uri
  ? new MongoStore(uri, MONGODB_DB)
  : new MemoryStore();

export const usingAtlas = Boolean(uri);
console.info(`[clippyy] storage: ${usingAtlas ? 'mongodb atlas' : 'in-memory'}`);

if (!usingAtlas) {
  const timer = setInterval(() => {
    void store.sweep(Date.now()).catch(() => {});
  }, 30_000);
  timer.unref();
}
