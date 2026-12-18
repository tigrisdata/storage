import { getStorageConfig } from '@auth/provider.js';
import {
  type BucketObjectLockDefaultRetention,
  getBucketObjectLock,
  setBucketDefaultRetention,
} from '@tigrisdata/storage';
import { failWithError } from '@utils/exit.js';
import { msg, printStart, printSuccess } from '@utils/messages.js';
import {
  confirmCompliance,
  parseLockMode,
  parsePositiveInt,
} from '@utils/object-lock.js';
import { getFormat, getOption } from '@utils/options.js';

const context = msg('buckets object-lock', 'set');

export default async function set(options: Record<string, unknown>) {
  printStart(context);

  const name = getOption<string>(options, ['name']);
  const modeArg = getOption<string>(options, ['mode', 'm']);
  const daysArg = getOption<string | number>(options, ['days', 'd']);
  const yearsArg = getOption<string | number>(options, ['years']);
  const force = !!getOption<boolean>(options, ['yes', 'y', 'force']);
  const format = getFormat(options);

  if (!name) {
    failWithError(context, 'Bucket name is required');
  }

  if (!modeArg) {
    failWithError(
      context,
      '--mode is required (governance, compliance, or none)'
    );
  }

  const clear = modeArg.trim().toLowerCase() === 'none';
  let defaultRetention: BucketObjectLockDefaultRetention | undefined;

  if (clear) {
    if (daysArg !== undefined || yearsArg !== undefined) {
      failWithError(
        context,
        '--days and --years cannot be used with --mode none'
      );
    }
  } else {
    const mode = parseLockMode(modeArg);
    if (!mode) {
      failWithError(context, '--mode must be governance, compliance, or none');
    }
    if ((daysArg === undefined) === (yearsArg === undefined)) {
      failWithError(
        context,
        `Pass exactly one of --days or --years with --mode ${modeArg}`
      );
    }
    if (daysArg !== undefined) {
      const days = parsePositiveInt(daysArg, 36_500);
      if (days === undefined) {
        failWithError(
          context,
          '--days must be a whole number between 1 and 36500'
        );
      }
      defaultRetention = { mode, days };
    } else {
      const years = parsePositiveInt(yearsArg, 100);
      if (years === undefined) {
        failWithError(
          context,
          '--years must be a whole number between 1 and 100'
        );
      }
      defaultRetention = { mode, years };
    }
  }

  const config = await getStorageConfig();

  // The SDK refuses too, but checking here means a COMPLIANCE confirmation is
  // never asked for a request that would fail, and the hint names the command.
  const { data: current, error: readError } = await getBucketObjectLock(name, {
    config,
  });

  if (readError) {
    failWithError(context, readError);
  }

  if (!current.enabled) {
    failWithError(
      context,
      `Object Lock is not enabled on '${name}'. Enable it first with "tigris buckets object-lock enable ${name}"`
    );
  }

  if (defaultRetention?.mode === 'COMPLIANCE') {
    const period =
      defaultRetention.days !== undefined
        ? `${defaultRetention.days} day(s)`
        : `${defaultRetention.years} year(s)`;
    const confirmed = await confirmCompliance(
      `Every new version written to '${name}' will be locked for ${period}`,
      force
    );
    if (!confirmed) {
      if (format !== 'json') console.log('Aborted');
      return;
    }
  }

  const { error } = await setBucketDefaultRetention(
    name,
    defaultRetention ?? null,
    { config }
  );

  if (error) {
    failWithError(context, error);
  }

  if (format === 'json') {
    console.log(
      JSON.stringify({
        action: clear ? 'default-cleared' : 'default-set',
        name,
        ...(defaultRetention ? { defaultRetention } : {}),
      })
    );
  }

  printSuccess(context, {
    name,
    retention: defaultRetention
      ? `${defaultRetention.mode} for ${
          defaultRetention.days !== undefined
            ? `${defaultRetention.days} day(s)`
            : `${defaultRetention.years} year(s)`
        }`
      : 'none',
  });
}
