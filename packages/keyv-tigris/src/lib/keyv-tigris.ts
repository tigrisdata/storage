import { get, head, list, put, remove } from '@tigrisdata/storage';
import { Hookified } from 'hookified';
import type { KeyvStorageAdapter, KeyvStorageEntry } from 'keyv';

export interface KeyvTigrisOptions {
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  endpoint?: string;
}

type InternalOpts = KeyvTigrisOptions & { url: string };

// Keyv 6 hands the namespace to any adapter that exposes a `namespace`
// property and stops prefixing keys itself, so the adapter owns the prefix.
// The `namespace:` shape matches what Keyv 5 wrote, so existing objects stay
// readable under the same namespace.
const SEPARATOR = ':';

export class KeyvTigris extends Hookified implements KeyvStorageAdapter {
  opts: InternalOpts;
  // Keyv 6 has no default namespace and keeps the adapter's when it has none
  // of its own. Defaulting to Keyv 5's `keyv` keeps existing keys readable and
  // stops a bare `clear()` from emptying the whole bucket.
  namespace?: string = 'keyv';

  constructor(options: KeyvTigrisOptions = {}) {
    super();
    this.opts = { url: '', ...options };
  }

  private prefix(): string | undefined {
    return this.namespace ? `${this.namespace}${SEPARATOR}` : undefined;
  }

  private objectKey(key: string): string {
    return `${this.prefix() ?? ''}${key}`;
  }

  async get<T>(key: string): Promise<T | undefined> {
    try {
      const { data, error } = await get(this.objectKey(key), 'string', {
        config: this.opts,
      });

      if (error) {
        this.emit('error', error);
      }

      if (error || !data) {
        return undefined;
      }

      return data as T;
    } catch {
      return undefined;
    }
  }

  async getMany<T>(keys: string[]): Promise<Array<T | undefined>> {
    return Promise.all(keys.map((k) => this.get<T>(k)));
  }

  // Keyv checks expiry itself from the `expires` it stores inside the value,
  // so the relative ttl the bridge passes here is not needed.
  async set(key: string, value: unknown, _ttl?: number): Promise<boolean> {
    const { error } = await put(this.objectKey(key), value as string, {
      config: this.opts,
      contentType: 'application/json',
    });

    if (error) {
      this.emit('error', error);
      return false;
    }

    return true;
  }

  async setMany<T>(entries: KeyvStorageEntry<T>[]): Promise<boolean[]> {
    return Promise.all(
      entries.map(({ key, value, expires }) => this.set(key, value, expires))
    );
  }

  async delete(key: string): Promise<boolean> {
    // Check if key exists first
    const exists = await this.has(key);
    if (!exists) {
      return false;
    }

    const { error } = await remove(this.objectKey(key), {
      config: this.opts,
    });

    if (error) {
      this.emit('error', error);
      return false;
    }

    return true;
  }

  async deleteMany(keys: string[]): Promise<boolean[]> {
    return Promise.all(keys.map((k) => this.delete(k)));
  }

  async clear(): Promise<void> {
    const prefix = this.prefix();

    let paginationToken: string | undefined;

    do {
      const { data, error } = await list({
        config: this.opts,
        prefix,
        paginationToken,
      });

      if (error || !data) {
        this.emit('error', error || new Error('Failed to list objects'));
        return;
      }

      await Promise.all(
        data.items.map((item) => remove(item.name, { config: this.opts }))
      );

      paginationToken = data.paginationToken;
    } while (paginationToken);
  }

  async has(key: string): Promise<boolean> {
    const { data, error } = await head(this.objectKey(key), {
      config: this.opts,
    });

    if (error) {
      this.emit('error', error);
      return false;
    }

    if (!data) {
      return false;
    }

    return true;
  }

  async hasMany(keys: string[]): Promise<boolean[]> {
    return Promise.all(keys.map((k) => this.has(k)));
  }

  async *iterator<Value>(): AsyncGenerator<
    Array<string | Awaited<Value> | undefined>,
    void
  > {
    const prefix = this.prefix();

    let paginationToken: string | undefined;

    do {
      const { data, error } = await list({
        config: this.opts,
        prefix,
        paginationToken,
      });

      if (error) {
        this.emit('error', error);
      }

      if (error || !data) {
        return;
      }

      for (const item of data.items) {
        const { data: valueData } = await get(item.name, 'string', {
          config: this.opts,
        });
        // Keyv expects the keys it handed in, without the namespace prefix.
        const key = prefix ? item.name.slice(prefix.length) : item.name;
        yield [key, valueData as Awaited<Value> | undefined];
      }

      paginationToken = data.paginationToken;
    } while (paginationToken);
  }

  async disconnect(): Promise<void> {
    // No persistent connection to close for Tigris storage
  }
}
