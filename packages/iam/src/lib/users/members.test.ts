import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listTeams } from '../team/list';
import { inviteUser } from './invite';
import { removeUser } from './remove';
import { updateUserRole } from './update-role';

const config = { sessionToken: 'tok', organizationId: 'org' };
const fetchMock = vi.fn<typeof fetch>();

const members = {
  users: [
    { userId: 'owner', role: 'admin', is_org_owner: true },
    { userId: 'member', role: 'admin', is_org_owner: false },
  ],
  invitations: [],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

function answerWith(reply: unknown, status?: number) {
  fetchMock.mockImplementation(async (_url, init) =>
    init?.method === 'GET' ? json(members) : json(reply, status)
  );
}

const sentMethods = () => fetchMock.mock.calls.map(([, init]) => init?.method);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  answerWith({ status: 'success', result: {} });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('owner check', () => {
  it('looks up the owner before removing a member', async () => {
    expect(await removeUser(['member'], { config })).toEqual({
      data: undefined,
    });
    expect(sentMethods()).toEqual(['GET', 'PATCH']);
  });

  it('refuses to remove the owner', async () => {
    const { error } = await removeUser(['member', 'owner'], { config });

    expect(error?.message).toBe(
      'Cannot remove organization owner (owner) from the organization'
    );
    expect(sentMethods()).toEqual(['GET']);
  });

  it('refuses to demote the owner', async () => {
    const { error } = await updateUserRole(
      [
        { userId: 'member', role: 'member' },
        { userId: 'owner', role: 'member' },
      ],
      { config }
    );

    expect(error?.message).toBe(
      'Cannot demote organization owner (owner) from admin'
    );
    expect(sentMethods()).toEqual(['GET']);
  });

  it('needs no lookup for a promotion', async () => {
    await updateUserRole([{ userId: 'owner', role: 'admin' }], { config });
    expect(sentMethods()).toEqual(['PATCH']);
  });

  it('changes nothing when the lookup fails', async () => {
    fetchMock.mockImplementation(async () =>
      json({ status: 'error', message: 'no access' }, 403)
    );

    const removal = await removeUser(['member'], { config });
    const demotion = await updateUserRole(
      [{ userId: 'member', role: 'member' }],
      { config }
    );

    expect(removal.error?.message).toBe('no access');
    expect(demotion.error?.message).toBe('no access');
    expect(sentMethods()).toEqual(['GET', 'GET']);
  });

  it('is skipped on request, with the same change sent', async () => {
    const options = { skipOwnerCheck: true, config };

    expect(await removeUser(['owner'], options)).toEqual({ data: undefined });
    expect(
      await updateUserRole([{ userId: 'owner', role: 'member' }], options)
    ).toEqual({ data: undefined });

    expect(sentMethods()).toEqual(['PATCH', 'PATCH']);
    const bodies = fetchMock.mock.calls.map(([, init]) =>
      JSON.parse(String(init?.body))
    );
    expect(bodies).toEqual([
      { updated_user_roles: {}, removed_users: ['owner'] },
      { updated_user_roles: { owner: 'member' }, removed_users: [] },
    ]);
  });
});

describe.each([
  [
    'inviteUser',
    () => inviteUser([{ email: 'a@example.com', role: 'member' }], { config }),
    'Failed to invite users',
  ],
  [
    'updateUserRole',
    () => updateUserRole([{ userId: 'member', role: 'admin' }], { config }),
    'Failed to update user roles',
  ],
  [
    'removeUser',
    () => removeUser(['member'], { config, skipOwnerCheck: true }),
    'Failed to remove user',
  ],
])('%s', (_name, call, fallback) => {
  it('succeeds when the server says success', async () => {
    expect(await call()).toEqual({ data: undefined });
  });

  it.each([{}, { status: 'pending' }, { status: 'error' }])(
    'fails when a 200 reply is %j',
    async (reply) => {
      answerWith(reply);
      const { error } = await call();

      expect(error?.message).toBe(fallback);
      expect((error as Error & { cause?: unknown }).cause).toMatchObject({
        $metadata: { httpStatusCode: 200 },
        body: JSON.stringify(reply),
      });
    }
  );

  it("keeps the server's message, status and reply on a refusal", async () => {
    const reply = { status: 'error', message: 'not an admin' };
    answerWith(reply, 403);
    const { error } = await call();

    expect(error?.message).toBe('not an admin');
    expect((error as Error & { cause?: unknown }).cause).toMatchObject({
      message: 'not an admin',
      $metadata: { httpStatusCode: 403 },
      body: JSON.stringify(reply),
    });
  });
});

describe('listTeams', () => {
  it('asks for JSON and returns the teams', async () => {
    fetchMock.mockImplementation(async () =>
      json({
        status: 'success',
        result: {
          teams: [{ id: 't', name: 'n', members: [{ user_id: 'u' }] }],
        },
      })
    );

    const { data } = await listTeams({ config });

    expect(data?.teams).toMatchObject([{ id: 't', name: 'n', members: ['u'] }]);
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({
      Accept: 'application/json',
    });
  });

  it('fails instead of returning no teams when the reply is not a success', async () => {
    fetchMock.mockImplementation(async () => json({}));
    const { error } = await listTeams({ config });
    expect(error?.message).toBe('Failed to list teams');
  });
});
