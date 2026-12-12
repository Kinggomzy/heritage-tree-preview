import { grampsRequest } from './client';
import { randomUUID } from 'node:crypto';
import { serviceAccessToken, type TreeServiceCredentials } from './service-login';

export type TreeProvisionInput = {
  name: string;
  ownerUserId: string;
  organizationId: string;
  mediaQuotaBytes?: number;
  peopleQuota?: number;
};
export type ProvisionedTree = TreeProvisionInput & {
  grampsTreeId: string;
  grampsSyncToken: string;
  grampsServiceCredentials: TreeServiceCredentials;
  status: 'active';
};

type GrampsTree = { id: string; name: string; enabled: boolean };

type GrampsSyncToken = { token: string };
export async function getProvisioningAccessToken(): Promise<string> {
  const username = process.env.GRAMPS_SERVICE_USERNAME;
  const password = process.env.GRAMPS_SERVICE_PASSWORD;
  if (username && password) return serviceAccessToken({ username, password });
  throw new Error(
    'Fresh Gramps provisioning credentials are required: GRAMPS_SERVICE_USERNAME and GRAMPS_SERVICE_PASSWORD.',
  );
}

export async function createTreeServiceToken(
  treeId: string,
): Promise<{ syncToken: string; credentials: TreeServiceCredentials }> {
  const baseUrl = process.env.GRAMPS_API_URL;
  if (!baseUrl) throw new Error('GRAMPS_API_URL is not configured.');

  const credentials = await createAccountsForExistingTree(treeId);
  const accessToken = await serviceAccessToken(credentials.owner, baseUrl);

  const syncResponse = await fetch(`${baseUrl}/api/users/-/access-tokens/sync/tokens/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ label: 'platform-broker' }),
    cache: 'no-store',
  });
  if (!syncResponse.ok)
    throw new Error(`Gramps tree service-token creation failed: ${syncResponse.status}`);
  const sync = (await syncResponse.json()) as GrampsSyncToken;
  if (!sync.token) throw new Error('Gramps tree service-token response was empty.');
  return { syncToken: sync.token, credentials };
}

export async function provisionTree(input: TreeProvisionInput): Promise<ProvisionedTree> {
  const token = await getProvisioningAccessToken();
  const tree = await grampsRequest<GrampsTree>('/api/trees/', token, {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      ...(input.mediaQuotaBytes === undefined ? {} : { quota_media: input.mediaQuotaBytes }),
      ...(input.peopleQuota === undefined ? {} : { quota_people: input.peopleQuota }),
    }),
  });
  if (!tree.id || !tree.enabled) throw new Error('Gramps did not return an enabled tree.');
  const service = await createTreeServiceToken(tree.id);
  return {
    ...input,
    grampsTreeId: tree.id,
    grampsSyncToken: service.syncToken,
    grampsServiceCredentials: service.credentials,
    status: 'active',
  };
}

/**
 * Disabling a tree needs a server-level permission that tree owners do not hold,
 * so it runs as the provisioning account after the product has checked ownership.
 */
export async function disableTree(grampsTreeId: string): Promise<void> {
  const token = await getProvisioningAccessToken();
  await grampsRequest(`/api/trees/${encodeURIComponent(grampsTreeId)}/disable`, token, {
    method: 'POST',
  });
}

/** Adds dedicated accounts to an existing tree without changing existing users. */
export async function createAccountsForExistingTree(
  treeId: string,
): Promise<TreeServiceCredentials> {
  const token = await getProvisioningAccessToken();
  const suffix = randomUUID().replace(/-/g, '').slice(0, 12);
  const owner = {
    username: `platform_owner_${suffix}`,
    password: `${randomUUID()}-${randomUUID()}`,
  };
  const publicAccount = {
    username: `platform_public_${suffix}`,
    password: `${randomUUID()}-${randomUUID()}`,
  };
  for (const [account, role] of [
    [owner, 4],
    [publicAccount, 0],
  ] as const) {
    await grampsRequest(`/api/users/${encodeURIComponent(account.username)}/`, token, {
      method: 'POST',
      body: JSON.stringify({
        email: `${account.username}@internal.invalid`,
        full_name: 'Platform tree service',
        password: account.password,
        role,
        tree: treeId,
      }),
    });
  }
  return { owner, public: publicAccount };
}
