import { rootCause, withCause } from '@shared/errors';

export const addRandomSuffix = (path: string) => {
  const pathParts = path.split('.');
  const extension = pathParts.length > 1 ? pathParts.pop() : '';
  const baseName = pathParts.join('.');
  return `${baseName}-${Date.now().toString(36) + Math.random().toString(36).substring(2, 8)}${extension ? `.${extension}` : ''}`;
};

/**
 * The error to return when a request fails. The message stays
 * `<context> <server message>`, as before. `cause` is the original
 * failure, so callers can show the server's own message.
 */
export function toOperationError(context: string, error: unknown): Error {
  const message = error instanceof Error ? error.message : '';

  return withCause(
    new Error(message ? `${context} ${message}` : context),
    rootCause(error)
  );
}
