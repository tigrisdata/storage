import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as iam from '../index';

const config = { sessionToken: 'tok', organizationId: 'org' };
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const calls: Array<[string, () => Promise<{ error?: Error }>]> = [
  ['createAccessKey', () => iam.createAccessKey('k', { config })],
  ['getAccessKey', () => iam.getAccessKey('k', { config })],
  ['listAccessKeys', () => iam.listAccessKeys({ config })],
  ['removeAccessKey', () => iam.removeAccessKey('k', { config })],
  ['renameAccessKey', () => iam.renameAccessKey('k', 'n', { config })],
  ['rotateAccessKey', () => iam.rotateAccessKey('k', { config })],
  [
    'setAccessKeyScope',
    () => iam.setAccessKeyScope('k', 'standard', { config }),
  ],
  ['revokeAllBucketRoles', () => iam.revokeAllBucketRoles('k', { config })],
  [
    'attachPolicyToAccessKey',
    () => iam.attachPolicyToAccessKey('k', 'arn', { config }),
  ],
  [
    'detachPolicyFromAccessKey',
    () => iam.detachPolicyFromAccessKey('k', 'arn', { config }),
  ],
  ['deletePolicy', () => iam.deletePolicy('arn', { config })],
  ['listPolicies', () => iam.listPolicies({ config })],
  ['listOrganizations', () => iam.listOrganizations({ config })],
  ['createOrganization', () => iam.createOrganization('o', { config })],
  ['deleteOrganization', () => iam.deleteOrganization('o', { config })],
  ['getUsage', () => iam.getUsage({ config })],
  ['listTeams', () => iam.listTeams({ config })],
  ['createTeam', () => iam.createTeam({ name: 't' }, { config })],
  ['editTeam', () => iam.editTeam('t', { name: 't' }, { config })],
  ['deleteTeam', () => iam.deleteTeam('t', { config })],
  ['listUsers', () => iam.listUsers({ config })],
  ['inviteUser', () => iam.inviteUser([], { config })],
  ['revokeInvitation', () => iam.revokeInvitation(['i'], { config })],
  ['removeUser', () => iam.removeUser(['u'], { config })],
  [
    'updateUserRole',
    () => iam.updateUserRole([{ userId: 'u', role: 'admin' }], { config }),
  ],
];

describe('a refused request', () => {
  it.each(calls)(
    "%s keeps the server's answer as the cause",
    async (_name, call) => {
      const body = JSON.stringify({
        Error: { Code: 'AccessDenied', Message: 'not yours' },
      });
      fetchMock.mockImplementation(
        async () => new Response(body, { status: 403, statusText: 'Forbidden' })
      );

      const { error } = await call();

      expect(error?.message).toBe('not yours');
      expect(error?.name).toBe('Error');
      expect((error as Error & { cause?: unknown }).cause).toMatchObject({
        name: 'AccessDenied',
        message: 'not yours',
        $metadata: { httpStatusCode: 403 },
        body,
      });
    }
  );
});
