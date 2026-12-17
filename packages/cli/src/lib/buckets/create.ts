import { getStorageConfig } from '@auth/provider.js';
import type {
  BucketLocations,
  BucketSoftDelete,
  StorageClass,
} from '@tigrisdata/storage';
import { createBucket } from '@tigrisdata/storage';
import {
  failWithError,
  getSuccessNextActions,
  printNextActions,
} from '@utils/exit.js';
import { requireInteractive } from '@utils/interactive.js';
import { parseLocations, promptLocations } from '@utils/locations.js';
import { msg, printStart, printSuccess } from '@utils/messages.js';
import { getFormat, getOption } from '@utils/options.js';
import { buildPromptChoices, getArgumentSpec } from '@utils/specs.js';
import enquirer from 'enquirer';

const { prompt } = enquirer;

const context = msg('buckets', 'create');

const SOFT_DELETE_MIN_RETENTION_DAYS = 7;
const SOFT_DELETE_MAX_RETENTION_DAYS = 90;

export default async function create(options: Record<string, unknown>) {
  printStart(context);

  const format = getFormat(options);

  let name = getOption<string>(options, ['name']);
  const isPublic = getOption<boolean>(options, ['public']);
  let access = isPublic
    ? 'public'
    : getOption<string>(options, ['access', 'a', 'A']);
  let enableSnapshots = getOption<boolean>(options, [
    'enable-snapshots',
    'enableSnapshots',
    's',
    'S',
  ]);
  const allowObjectAcl = getOption<boolean>(options, [
    'allow-object-acl',
    'allowObjectAcl',
  ]);
  const enableDirectoryListing = getOption<boolean>(options, [
    'enable-directory-listing',
    'enableDirectoryListing',
  ]);
  const globalUserMetadata = getOption<boolean>(options, [
    'global-user-metadata',
    'globalUserMetadata',
  ]);
  const softDeleteFlag = getOption<boolean>(options, [
    'soft-delete',
    'softDelete',
  ]);
  const retentionDays = getOption<string | number>(options, [
    'retention-days',
    'retentionDays',
  ]);
  const enableObjectLock = getOption<boolean>(options, [
    'enable-object-lock',
    'enableObjectLock',
  ]);
  let defaultTier = getOption<string>(options, ['default-tier', 't', 'T']);
  const locations = getOption<string>(options, ['locations', 'l', 'L']);
  const forkOf = getOption<string>(options, ['fork-of', 'forkOf', 'fork']);
  const sourceSnapshot = getOption<string>(options, [
    'source-snapshot',
    'sourceSnapshot',
    'source-snap',
  ]);

  // Interactive mode: prompt for all values when no name is provided.
  const interactive = !name;

  let parsedLocations: BucketLocations | undefined;

  if (interactive) {
    requireInteractive('Provide --name to skip interactive mode');

    const accessSpec = getArgumentSpec('buckets', 'access', 'create');
    const accessChoices = buildPromptChoices(accessSpec!);
    const accessDefault = accessChoices?.findIndex(
      (c) => c.value === accessSpec?.default
    );

    const tierSpec = getArgumentSpec('buckets', 'default-tier', 'create');
    const tierChoices = buildPromptChoices(tierSpec!);
    const tierDefault = tierChoices?.findIndex(
      (c) => c.value === tierSpec?.default
    );

    const responses = await prompt<{
      name: string;
      access: string;
      defaultTier: string;
      enableSnapshots: boolean;
    }>([
      {
        type: 'input',
        name: 'name',
        message: 'Bucket name:',
        required: true,
      },
      {
        type: 'select',
        name: 'access',
        message: 'Access level:',
        choices: accessChoices || [],
        initial:
          accessDefault !== undefined && accessDefault >= 0 ? accessDefault : 0,
      },
      {
        type: 'select',
        name: 'defaultTier',
        message: 'Default storage tier:',
        choices: tierChoices || [],
        initial:
          tierDefault !== undefined && tierDefault >= 0 ? tierDefault : 0,
      },
      {
        type: 'confirm',
        name: 'enableSnapshots',
        message: 'Enable snapshots?',
        initial: true,
      },
    ]);

    name = responses.name;
    access = responses.access;
    defaultTier = responses.defaultTier;
    enableSnapshots = responses.enableSnapshots;

    try {
      parsedLocations = await promptLocations();
    } catch (err) {
      failWithError(context, err);
    }
  }

  if (!name) {
    failWithError(context, 'Bucket name is required');
  }

  if (enableObjectLock && forkOf) {
    failWithError(
      context,
      '--enable-object-lock cannot be used with --fork-of'
    );
  }

  if (sourceSnapshot && !forkOf) {
    failWithError(context, '--source-snapshot requires --fork-of');
  }

  if (retentionDays !== undefined && !softDeleteFlag) {
    failWithError(
      context,
      '--retention-days can only be used with --soft-delete'
    );
  }

  let softDelete: BucketSoftDelete | undefined;
  if (softDeleteFlag) {
    if (retentionDays === undefined) {
      failWithError(context, '--retention-days is required with --soft-delete');
    }
    const days = Number(retentionDays);
    if (
      !Number.isInteger(days) ||
      days < SOFT_DELETE_MIN_RETENTION_DAYS ||
      days > SOFT_DELETE_MAX_RETENTION_DAYS
    ) {
      failWithError(
        context,
        `--retention-days must be a whole number between ${SOFT_DELETE_MIN_RETENTION_DAYS} and ${SOFT_DELETE_MAX_RETENTION_DAYS}`
      );
    }
    softDelete = { enabled: true, retentionDays: days };
  }

  const { error } = await createBucket(name, {
    defaultTier: (defaultTier ?? 'STANDARD') as StorageClass,
    enableSnapshot: enableSnapshots === true,
    allowObjectAcl: allowObjectAcl === true,
    enableDirectoryListing: enableDirectoryListing === true,
    enableGlobalUserMetadata: globalUserMetadata === true,
    softDelete,
    ...(enableObjectLock ? { enableObjectLock: true } : {}),
    access: (access ?? 'private') as 'public' | 'private',
    locations: parsedLocations ?? parseLocations(locations ?? 'global'),
    ...(forkOf ? { sourceBucketName: forkOf } : {}),
    ...(sourceSnapshot ? { sourceBucketSnapshot: sourceSnapshot } : {}),
    config: await getStorageConfig(),
  });

  if (error) {
    failWithError(context, error);
  }

  if (format === 'json') {
    const nextActions = getSuccessNextActions(context, { name });
    const output: Record<string, unknown> = {
      action: 'created',
      name,
      ...(forkOf ? { forkOf } : {}),
    };
    if (nextActions.length > 0) output.nextActions = nextActions;
    console.log(JSON.stringify(output));
  }

  printSuccess(context, { name });
  printNextActions(context, { name });
}
