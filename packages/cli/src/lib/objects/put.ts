import { createReadStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { getStorageConfig } from '@auth/provider.js';
import { type ObjectRetention, put } from '@tigrisdata/storage';
import { failWithError, printNextActions } from '@utils/exit.js';
import { formatOutput, formatSize } from '@utils/format.js';
import { msg, printStart, printSuccess } from '@utils/messages.js';
import { getContentType } from '@utils/mime.js';
import { confirmCompliance, parseRetention } from '@utils/object-lock.js';
import { getFormat, getOption } from '@utils/options.js';
import { resolveObjectArgs } from '@utils/path.js';
import { calculateUploadParams } from '@utils/upload.js';

const context = msg('objects', 'put');

export default async function putObject(options: Record<string, unknown>) {
  printStart(context);

  const bucketArg = getOption<string>(options, ['bucket']);
  const keyArg = getOption<string>(options, ['key']);
  const fileArg = getOption<string>(options, ['file']);
  const access = getOption<string>(options, ['access', 'a', 'A'], 'private');
  const contentType = getOption<string>(options, [
    'content-type',
    'contentType',
    't',
    'T',
  ]);
  const cacheControl = getOption<string>(options, [
    'cache-control',
    'cacheControl',
  ]);
  // Commander parses `--no-overwrite` as `overwrite: false`.
  const noOverwrite =
    getOption<boolean>(options, ['overwrite']) === false ||
    !!getOption<boolean>(options, ['no-overwrite', 'noOverwrite']);
  const retentionMode = getOption<string>(options, [
    'retention-mode',
    'retentionMode',
  ]);
  const retainUntil = getOption<string>(options, [
    'retain-until',
    'retainUntil',
  ]);
  const retainDays = getOption<string | number>(options, [
    'retain-days',
    'retainDays',
  ]);
  const legalHold = !!getOption<boolean>(options, ['legal-hold', 'legalHold']);
  const force = !!getOption<boolean>(options, ['yes', 'y', 'force']);
  const format = getFormat(options);

  if (!bucketArg) {
    failWithError(context, 'Bucket name or path is required');
  }

  const combined = resolveObjectArgs(bucketArg);
  const bucket = combined.bucket;
  const key = combined.key || keyArg;
  const file = combined.key ? keyArg || fileArg : fileArg;

  if (!key) {
    failWithError(context, 'Object key is required');
  }

  let retention: ObjectRetention | undefined;
  if (
    retentionMode !== undefined ||
    retainUntil !== undefined ||
    retainDays !== undefined
  ) {
    const parsed = parseRetention({
      mode: retentionMode,
      until: retainUntil,
      days: retainDays,
      flags: {
        mode: '--retention-mode',
        until: '--retain-until',
        days: '--retain-days',
      },
    });
    if ('error' in parsed) {
      failWithError(context, parsed.error);
    }
    retention = parsed.retention;
  }

  if (retention?.mode === 'COMPLIANCE') {
    const confirmed = await confirmCompliance(
      `'${key}' will be locked until ${retention.retainUntil.toISOString()}`,
      force
    );
    if (!confirmed) {
      if (format !== 'json') console.log('Aborted');
      return;
    }
  }

  // Check for stdin or file input
  const hasStdin = !process.stdin.isTTY;

  if (!file && !hasStdin) {
    failWithError(context, 'File path is required (or pipe data via stdin)');
  }

  let body: ReadableStream;
  let fileSize: number | undefined;

  if (file) {
    // Read from file
    try {
      const stats = statSync(file);
      fileSize = stats.size;
    } catch {
      failWithError(context, `File not found: ${file}`);
    }
    const fileStream = createReadStream(file);
    body = Readable.toWeb(fileStream) as ReadableStream;
  } else {
    // Read from stdin
    body = Readable.toWeb(process.stdin) as ReadableStream;
  }

  const config = await getStorageConfig({ withCredentialProvider: true });

  // For stdin (no file), always use multipart since we don't know the size
  const uploadParams = file
    ? calculateUploadParams(fileSize)
    : { multipart: true, partSize: 5 * 1024 * 1024, queueSize: 8 };

  // --content-type wins; otherwise infer from the file extension when
  // we have a path. Stdin uploads have no extension to infer from, so
  // we leave it unset and let the server default apply.
  const resolvedContentType =
    contentType ?? (file ? getContentType(file) : undefined);

  // Progress is for people watching a terminal. Piped or --json output
  // must stay machine-readable, so leave stdout alone there.
  const showProgress = process.stdout.isTTY === true && format !== 'json';

  const { data, error } = await put(key, body, {
    access: access === 'public' ? 'public' : 'private',
    contentType: resolvedContentType,
    cacheControl,
    ...(noOverwrite ? { allowOverwrite: false } : {}),
    ...(retention ? { retention } : {}),
    ...(legalHold ? { legalHold } : {}),
    ...uploadParams,
    onUploadProgress: ({ loaded, percentage }) => {
      if (!showProgress) return;
      if (fileSize !== undefined && fileSize > 0) {
        process.stdout.write(
          `\rUploading: ${formatSize(loaded)} / ${formatSize(fileSize)} (${percentage}%)`
        );
      } else {
        process.stdout.write(`\rUploading: ${formatSize(loaded)}`);
      }
    },
    config: {
      ...config,
      bucket,
    },
  });

  // Clear the progress line
  if (showProgress) {
    process.stdout.write(`\r${' '.repeat(60)}\r`);
  }

  if (error) {
    failWithError(
      context,
      noOverwrite && error.message === 'File already exists'
        ? `t3://${bucket}/${key} already exists (--no-overwrite)`
        : error
    );
  }

  const result = [
    {
      path: data.path,
      size: formatSize(data.size ?? fileSize ?? 0),
      contentType: data.contentType || '-',
      cacheControl: data.cacheControl || '-',
      modified: data.modified,
      ...(data.versionId ? { versionId: data.versionId } : {}),
      ...(retention
        ? {
            retention: `${retention.mode} until ${retention.retainUntil.toISOString()}`,
          }
        : {}),
      ...(legalHold ? { legalHold: 'ON' } : {}),
    },
  ];

  const output = formatOutput(result, format!, 'objects', 'object', [
    { key: 'path', header: 'Path' },
    { key: 'size', header: 'Size' },
    { key: 'contentType', header: 'Content-Type' },
    { key: 'cacheControl', header: 'Cache-Control' },
    { key: 'modified', header: 'Modified' },
    ...(data.versionId ? [{ key: 'versionId', header: 'Version' }] : []),
    ...(retention ? [{ key: 'retention', header: 'Retention' }] : []),
    ...(legalHold ? [{ key: 'legalHold', header: 'Legal Hold' }] : []),
  ]);

  console.log(output);
  printSuccess(context, { key, bucket });
  printNextActions(context, { key, bucket });
}
