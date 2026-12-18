import { getStorageConfig } from '@auth/provider.js';
import {
  enableBucketObjectLock,
  getBucketObjectLock,
} from '@tigrisdata/storage';
import { failWithError } from '@utils/exit.js';
import { confirm, requireInteractive } from '@utils/interactive.js';
import { msg, printStart, printSuccess } from '@utils/messages.js';
import { getFormat, getOption } from '@utils/options.js';

const context = msg('buckets object-lock', 'enable');

export default async function enable(options: Record<string, unknown>) {
  printStart(context);

  const name = getOption<string>(options, ['name']);
  const force = getOption<boolean>(options, ['yes', 'y', 'force']);
  const format = getFormat(options);

  if (!name) {
    failWithError(context, 'Bucket name is required');
  }

  const config = await getStorageConfig();

  // Read first so an already-locked bucket gets no confirmation prompt.
  const { data: current, error: readError } = await getBucketObjectLock(name, {
    config,
  });

  if (readError) {
    failWithError(context, readError);
  }

  if (current.enabled) {
    if (format === 'json') {
      console.log(JSON.stringify({ action: 'unchanged', name, enabled: true }));
    } else {
      console.log(`Object Lock is already enabled on '${name}'`);
    }
    return;
  }

  if (!force) {
    requireInteractive('Use --yes to skip confirmation');
    const confirmed = await confirm(
      `Enable Object Lock on '${name}'? It cannot be disabled afterwards.`
    );
    if (!confirmed) {
      if (format !== 'json') console.log('Aborted');
      return;
    }
  }

  const { error } = await enableBucketObjectLock(name, { config });

  if (error) {
    failWithError(context, error);
  }

  if (format === 'json') {
    console.log(JSON.stringify({ action: 'enabled', name, enabled: true }));
  }

  printSuccess(context, { name });
}
