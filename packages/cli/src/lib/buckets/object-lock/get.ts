import { getStorageConfig } from '@auth/provider.js';
import { getBucketObjectLock } from '@tigrisdata/storage';
import { failWithError } from '@utils/exit.js';
import { formatOutput } from '@utils/format.js';
import { msg, printStart, printSuccess } from '@utils/messages.js';
import { getFormat, getOption } from '@utils/options.js';

const context = msg('buckets object-lock', 'get');

export default async function get(options: Record<string, unknown>) {
  printStart(context);

  const name = getOption<string>(options, ['name']);
  const format = getFormat(options);

  if (!name) {
    failWithError(context, 'Bucket name is required');
  }

  const { data, error } = await getBucketObjectLock(name, {
    config: await getStorageConfig(),
  });

  if (error) {
    failWithError(context, error);
  }

  const retention = data.defaultRetention;
  const period = retention
    ? retention.days !== undefined
      ? `${retention.days} day(s)`
      : `${retention.years} year(s)`
    : undefined;

  if (format === 'json') {
    console.log(
      JSON.stringify({
        name,
        enabled: data.enabled,
        ...(retention ? { defaultRetention: retention } : {}),
      })
    );
  } else {
    const rows = [
      { setting: 'Object Lock', value: data.enabled ? 'enabled' : 'disabled' },
      { setting: 'Default mode', value: retention?.mode ?? '-' },
      { setting: 'Default period', value: period ?? '-' },
    ];
    console.log(
      formatOutput(rows, format!, 'object-lock', 'setting', [
        { key: 'setting', header: 'Setting' },
        { key: 'value', header: 'Value' },
      ])
    );
  }

  printSuccess(context, { name });
}
