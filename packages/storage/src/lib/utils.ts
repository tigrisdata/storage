export const addRandomSuffix = (path: string) => {
  const pathParts = path.split('.');
  const extension = pathParts.length > 1 ? pathParts.pop() : '';
  const baseName = pathParts.join('.');
  return `${baseName}-${Date.now().toString(36) + Math.random().toString(36).substring(2, 8)}${extension ? `.${extension}` : ''}`;
};

/**
 * The error to return when an AWS SDK call fails. The message stays
 * `<context> <server message>`, as before. `cause` is the error the AWS SDK
 * threw, so callers can show the server's own message.
 */
export function toS3OperationError(context: string, error: unknown): Error {
  const message = error instanceof Error ? error.message : '';
  const wrapped = new Error(message ? `${context} ${message}` : context);

  // Hidden (non-enumerable) like a built-in `cause`, which the ES2020 lib this
  // package targets cannot pass to the Error constructor.
  Object.defineProperty(wrapped, 'cause', {
    value: error,
    enumerable: false,
    writable: true,
    configurable: true,
  });

  return wrapped;
}
