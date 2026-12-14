/** A tree opened with its own service account, for work no signed-in member is driving. */
import { openTreeCredential } from './credentials';
import { TreeServiceGrampsBroker, type TreeAccess } from './broker';
import { GenealogyOperations } from './operations';
import { parseTreeServiceCredentials, registerTreeServiceCredentials } from './service-login';

export type ServiceTree = {
  ownerUserId: string;
  grampsTreeId: string;
  grampsSyncToken?: string | null;
  grampsServiceCredentials?: string | null;
};

export function serviceOperations(tree: ServiceTree, treeId: string) {
  const access: TreeAccess = {
    userId: tree.ownerUserId,
    productTreeId: treeId,
    grampsTreeId: tree.grampsTreeId,
    role: 'owner',
  };
  if (tree.grampsServiceCredentials)
    registerTreeServiceCredentials(
      access,
      parseTreeServiceCredentials(openTreeCredential(tree.grampsServiceCredentials)).owner,
    );
  const operations = new GenealogyOperations(
    new TreeServiceGrampsBroker(async () =>
      tree.grampsSyncToken ? openTreeCredential(tree.grampsSyncToken) : '',
    ),
  );
  return { access, operations };
}
