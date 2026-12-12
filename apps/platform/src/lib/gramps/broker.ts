import {
  forgetServiceSession,
  serviceAccessToken,
  serviceCredentialsFor,
  tokenClaims,
} from './service-login';
import { canViewPrivateRecords } from '../auth/capabilities';

export type TreeRole = 'owner' | 'administrator' | 'editor' | 'contributor' | 'viewer' | 'guest';

export type TreeAccess = {
  productTreeId: string;
  grampsTreeId: string;
  userId: string;
  role: TreeRole;
};

/** Server-only boundary. Gramps credentials must never reach the browser. */
export interface GrampsBroker {
  assertAccess(input: TreeAccess): Promise<void>;
  withTreeSession<T>(input: TreeAccess, operation: (accessToken: string) => Promise<T>): Promise<T>;
}

type SyncTokenResponse = { access_token: string };

/**
 * Uses attached tree-scoped service credentials for fresh sessions. Legacy owner
 * contexts can still exchange a sync token while stored credentials are migrated.
 * Neither login material nor access tokens are returned to the browser.
 */
export class TreeServiceGrampsBroker implements GrampsBroker {
  private readonly resolveSyncToken: (access: TreeAccess) => Promise<string>;
  private readonly apiUrl: string | undefined;
  constructor(
    resolveSyncToken: (access: TreeAccess) => Promise<string>,
    apiUrl = process.env.GRAMPS_API_URL,
  ) {
    this.resolveSyncToken = resolveSyncToken;
    this.apiUrl = apiUrl;
  }

  async assertAccess(access: TreeAccess): Promise<void> {
    if (!access.productTreeId || !access.grampsTreeId || !access.userId)
      throw new Error('A complete authorized tree context is required.');
    if (!serviceCredentialsFor(access)) await this.resolveSyncToken(access);
  }

  async withTreeSession<T>(
    access: TreeAccess,
    operation: (accessToken: string) => Promise<T>,
  ): Promise<T> {
    if (!this.apiUrl) throw new Error('GRAMPS_API_URL is not configured.');
    await this.assertAccess(access);
    const credentials = serviceCredentialsFor(access);
    if (credentials) {
      const token = await serviceAccessToken(credentials, this.apiUrl);
      const claims = tokenClaims(token);
      if (claims.tree !== access.grampsTreeId) throw new Error('TREE_SERVICE_CONTEXT_MISMATCH');
      if (
        !canViewPrivateRecords(access.role) &&
        (!Array.isArray(claims.permissions) || claims.permissions.includes('ViewPrivate'))
      )
        throw new Error('TREE_SERVICE_CONTEXT_MISMATCH');
      try {
        return await operation(token);
      } catch (error) {
        if (error instanceof Error && /(?:401|403)/.test(error.message))
          forgetServiceSession(credentials, this.apiUrl);
        throw error;
      }
    }
    if (!canViewPrivateRecords(access.role)) throw new Error('TREE_BROKER_NOT_READY');
    const syncToken = await this.resolveSyncToken(access);
    const response = await fetch(`${this.apiUrl}/api/token/sync/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: syncToken }),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`Gramps tree session failed: ${response.status}`);
    const session = (await response.json()) as SyncTokenResponse;
    if (!session.access_token)
      throw new Error('Gramps tree session did not return an access token.');
    if (tokenClaims(session.access_token).tree !== access.grampsTreeId)
      throw new Error('TREE_SERVICE_CONTEXT_MISMATCH');
    return operation(session.access_token);
  }
}

// Compatibility for existing routes while the integration moves beyond sync-only access.
export { TreeServiceGrampsBroker as SyncTokenGrampsBroker };
