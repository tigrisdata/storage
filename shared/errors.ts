/**
 * Attach `cause` hidden (non-enumerable), like a built-in one, which the
 * ES2020 lib these packages target cannot pass to the Error constructor.
 */
export function withCause(error: Error, cause: unknown): Error {
  Object.defineProperty(error, 'cause', {
    value: cause,
    enumerable: false,
    writable: true,
    configurable: true,
  });
  return error;
}

export function rootCause(error: unknown): unknown {
  const cause = (error as { cause?: unknown } | undefined | null)?.cause;
  return cause instanceof Error && '$metadata' in cause ? cause : error;
}

export class TigrisHttpError extends Error {
  readonly $metadata: { httpStatusCode: number };
  readonly body: string;

  constructor(
    message: string,
    reply: { status: number; body: string; code?: string }
  ) {
    super(message);
    this.name = reply.code || 'Error';
    this.$metadata = { httpStatusCode: reply.status };
    this.body = reply.body;
  }
}

type StatusReply = {
  status: number;
  data?: { status?: string; message?: string };
};

export function replyError(response: StatusReply, fallback: string): Error {
  const { status, data } = response;
  const message = data?.message ?? fallback;
  const body = typeof data === 'string' ? data : JSON.stringify(data ?? {});
  return withCause(
    new Error(message),
    new TigrisHttpError(message, { status, body })
  );
}

export function checkSuccess(
  response: StatusReply,
  fallback: string
): Error | undefined {
  return response.data?.status === 'success'
    ? undefined
    : replyError(response, fallback);
}
