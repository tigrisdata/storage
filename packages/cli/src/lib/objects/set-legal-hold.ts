import { getStorageConfig } from '@auth/provider.js';
import { setObjectLegalHold } from '@tigrisdata/storage';
import { failWithError } from '@utils/exit.js';
import { formatOutput } from '@utils/format.js';
import { msg, printStart, printSuccess } from '@utils/messages.js';
import { getFormat, getOption } from '@utils/options.js';
import { resolveObjectArgs } from '@utils/path.js';

const context = msg('objects', 'set-legal-hold');

export default async function setLegalHold(options: Record<string, unknown>) {
  printStart(context);

  const format = getFormat(options);
  const bucketArg = getOption<string>(options, ['bucket']);
  const keyArg = getOption<string>(options, ['key']);
  const statusArg = getOption<string>(options, ['status']);
  const versionId = getOption<string>(options, ['version-id', 'versionId']);

  if (!bucketArg) {
    failWithError(context, 'Bucket name or path is required');
  }

  // With a t3:// path the key is part of the first argument, so what the
  // parser took for the key is really the status.
  const combined = resolveObjectArgs(bucketArg);
  const bucket = combined.bucket;
  const key = combined.key || keyArg;
  const status = (combined.key ? keyArg : statusArg)?.trim().toLowerCase();

  if (!key) {
    failWithError(context, 'Object key is required');
  }

  if (status !== 'on' && status !== 'off') {
    failWithError(context, 'Legal hold status must be on or off');
  }

  const legalHold = status === 'on';
  const config = await getStorageConfig();

  const { error } = await setObjectLegalHold(key, legalHold, {
    ...(versionId ? { versionId } : {}),
    config: { ...config, bucket },
  });

  if (error) {
    failWithError(context, error);
  }

  console.log(
    formatOutput(
      [{ key, versionId: versionId ?? '-', legalHold: status.toUpperCase() }],
      format!,
      'legal-hold',
      'object',
      [
        { key: 'key', header: 'Key' },
        { key: 'versionId', header: 'Version' },
        { key: 'legalHold', header: 'Legal Hold' },
      ]
    )
  );
  printSuccess(context, { key, bucket, status: status.toUpperCase() });
}
