import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Runs the real Sentry SDK with the CLI's own configuration; only the
// detached sender is replaced. exitWithError() calls captureError() and then
// process.exit() at once, so the envelope must be queued before captureError()
// returns. An integration that processes events asynchronously (Context, or
// Modules since @sentry/node 11.28) breaks that and silently loses reports, and
// tests that mock the SDK cannot notice.
const queueTelemetry = vi.fn();

async function load() {
  vi.resetModules();
  vi.doMock('../../src/utils/telemetry-config.js', () => ({
    isTelemetryDisabled: () => false,
  }));
  vi.doMock('../../src/utils/telemetry-sender.js', () => ({ queueTelemetry }));
  return import('../../src/utils/telemetry.js');
}

beforeEach(() => {
  queueTelemetry.mockClear();
  process.env.TIGRIS_SENTRY_DSN = 'https://key@o1.ingest.sentry.io/1';
});

afterEach(() => {
  delete process.env.TIGRIS_SENTRY_DSN;
  vi.doUnmock('../../src/utils/telemetry-config.js');
  vi.doUnmock('../../src/utils/telemetry-sender.js');
});

describe('captureError with the real SDK', () => {
  it('queues a handled error before returning', async () => {
    const telemetry = await load();
    telemetry.initTelemetry();
    // Let the SDK finish loading, as it has by the time a command fails.
    await telemetry.flushTelemetry();

    telemetry.captureError(new Error('handled failure'), {
      category: 'general',
      exitCode: 1,
    });

    // Checked synchronously: nothing may be left for a later tick.
    expect(queueTelemetry).toHaveBeenCalledTimes(1);
    expect(queueTelemetry.mock.calls[0][0].body).toContain('handled failure');
  });
});
