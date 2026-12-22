# Tigris Adapter for Keyv

A [Tigris Storage](https://www.tigrisdata.com/) adapter for [Keyv](https://keyv.org/).

Why use object storage as a key–value store? Tigris excels at handling small objects. Here’s a detailed write-up and benchmark: [Benchmarking Small Objects](https://www.tigrisdata.com/blog/benchmark-small-objects/)

## Installation

```bash
npm install @tigrisdata/keyv-tigris keyv
```

Requires Node.js 22.19.0 or newer and Keyv 6 (`keyv@^6.2.0`), installed alongside this adapter as a peer dependency. For Keyv 5, use `@tigrisdata/keyv-tigris@1`.

## Configuration

Create an account and set up bucket at [storage.new](https://storage.new)

Set up your Tigris credentials using environment variables (you can also use `.env` file).

```bash
TIGRIS_STORAGE_BUCKET=your-bucket-name
TIGRIS_STORAGE_ACCESS_KEY_ID=your-access-key
TIGRIS_STORAGE_SECRET_ACCESS_KEY=your-secret-key
TIGRIS_STORAGE_ENDPOINT=https://t3.storage.dev  # optional, defaults to this
```

```typescript
import Keyv from 'keyv';
import { KeyvTigris } from '@tigrisdata/keyv-tigris';

const store = new KeyvTigris();

// Or pass the configuration directly:

const store = new KeyvTigris({
  bucket: 'your-bucket-name',
  accessKeyId: 'your-access-key',
  secretAccessKey: 'your-secret-key',
  endpoint: 'https://t3.storage.dev',
});

const keyv = new Keyv({ store });
```

## Usage

### Basic Operations

```typescript
import Keyv from 'keyv';
import { KeyvTigris } from '@tigrisdata/keyv-tigris';

const keyv = new Keyv({ store: new KeyvTigris() });

// Set a value
await keyv.set('foo', 'bar');

// Get a value
const value = await keyv.get('foo'); // 'bar'

// Delete a key
await keyv.delete('foo');

// Clear all keys in the namespace
await keyv.clear();

// Check if key exists
await keyv.has('foo'); // false
```

### Using Namespaces

Namespaces allow you to isolate different sets of keys. The adapter stores each key as an object named `<namespace>:<key>`, and `clear()` deletes only the objects under the current namespace:

```typescript
const users = new Keyv({
  store: new KeyvTigris(),
  namespace: 'users',
});

const sessions = new Keyv({
  store: new KeyvTigris(),
  namespace: 'sessions',
});

// These don't conflict
await users.set('123', { name: 'Alice' });
await sessions.set('123', { token: 'abc' });
```

Without a namespace of your own, keys go in the `keyv` namespace (objects named `keyv:<key>`), the same default as Keyv 5. Keyv 6 itself has no default namespace, so the adapter sets one to keep `clear()` from reaching other objects in the bucket.

> [!WARNING]
> Setting `keyv.namespace = undefined` removes the prefix: keys are stored under their own names, and `clear()` deletes **every object in the bucket**. Only do this with a bucket used for nothing else.

### Iterating Over Keys

```typescript
const keyv = new Keyv({ store: new KeyvTigris() });

await keyv.set('key1', 'value1');
await keyv.set('key2', 'value2');

for await (const [key, value] of keyv.iterator()) {
  console.log(key, value);
}
```

### Batch Operations

```typescript
// Get multiple values
const values = await keyv.get(['key1', 'key2', 'key3']);

// Delete multiple keys
await keyv.delete(['key1', 'key2']);
```

### Error Handling

```typescript
const store = new KeyvTigris();

store.on('error', (error) => {
  console.error('Storage error:', error);
});

const keyv = new Keyv({ store });
```

## API

### Constructor Options (`TigrisStorageCoreConfig`)

| Option            | Type     | Description                                             |
| ----------------- | -------- | ------------------------------------------------------- |
| `bucket`          | `string` | Tigris bucket name                                      |
| `accessKeyId`     | `string` | Tigris access key ID                                    |
| `secretAccessKey` | `string` | Tigris secret access key                                |
| `endpoint`        | `string` | Tigris endpoint URL (default: `https://t3.storage.dev`) |

## Upgrading from 1.x

Version 2 requires Node.js 22.19.0 or newer and supports Keyv 6 only. Upgrade `keyv` to `^6.2.0` alongside this package.

Existing data stays readable: objects keep the `<namespace>:<key>` names that Keyv 5 wrote, including the default `keyv` namespace. Values keep Keyv's `{ value, expires }` JSON format, and Keyv 6 reads them as before.

Keyv 6 itself changed in ways that may affect your code, such as removing the `throwOnErrors` and `emitErrors` options. See Keyv's [v5 to v6 migration guide](https://keyv.org/docs/migration/v5-to-v6/).

## License

MIT
