import { getStorageConfig } from '@auth/provider.js';
import { setObjectRetention } from '@tigrisdata/storage';
import { failWithError } from '@utils/exit.js';
import { formatOutput } from '@utils/format.js';
import { msg, printStart, printSuccess } from '@utils/messages.js';
import { confirmCompliance, parseRetention } from '@utils/object-lock.js';
import { getFormat, getOption } from '@utils/options.js';
import { resolveObjectArgs } from '@utils/path.js';

const context = msg('objects', 'set-retention');

export default async function setRetention(options: Record<string, unknown>) {
  printStart(context);

  const format = getFormat(options);
  const bucketArg = getOption<string>(options, ['bucket']);
  const keyArg = getOption<string>(options, ['key']);
  const versionId = getOption<string>(options, ['version-id', 'versionId']);
  const bypassGovernance = !!getOption<boolean>(options, [
    'bypass-governance',
    'bypassGovernance',
  ]);
  const force = !!getOption<boolean>(options, ['yes', 'y', 'force']);

  if (!bucketArg) {
    failWithError(context, 'Bucket name or path is required');
  }

  const { bucket, key } = resolveObjectArgs(bucketArg, keyArg);

  if (!key) {
    failWithError(context, 'Object key is required');
  }

  const parsed = parseRetention({
    mode: getOption<string>(options, ['mode', 'm']),
    until: getOption<string>(options, ['until', 'u']),
    days: getOption<string | number>(options, ['days', 'd']),
    flags: { mode: '--mode', until: '--until', days: '--days' },
  });

  if ('error' in parsed) {
    failWithError(context, parsed.error);
  }

  const { retention } = parsed;
  const until = retention.retainUntil.toISOString();

  if (retention.mode === 'COMPLIANCE') {
    const confirmed = await confirmCompliance(
      `'${key}'${versionId ? ` (version ${versionId})` : ''} will be locked until ${until}`,
      force
    );
    if (!confirmed) {
      if (format !== 'json') console.log('Aborted');
      return;
    }
  }

  const config = await getStorageConfig();

  const { error } = await setObjectRetention(key, retention, {
    ...(versionId ? { versionId } : {}),
    ...(bypassGovernance ? { bypassGovernance } : {}),
    config: { ...config, bucket },
  });

  if (error) {
    failWithError(context, error);
  }

  const result = [
    {
      key,
      versionId: versionId ?? '-',
      mode: retention.mode,
      retainUntil: until,
    },
  ];

  console.log(
    formatOutput(result, format!, 'retention', 'object', [
      { key: 'key', header: 'Key' },
      { key: 'versionId', header: 'Version' },
      { key: 'mode', header: 'Mode' },
      { key: 'retainUntil', header: 'Retain Until' },
    ])
  );
  printSuccess(context, { key, bucket, mode: retention.mode, until });
}
