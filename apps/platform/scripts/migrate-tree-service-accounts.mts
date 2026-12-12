import config from '../payload.config.ts';
import { getPayload } from 'payload';
import { createAccountsForExistingTree } from '../src/lib/gramps/provisioning.ts';
import { sealTreeCredential } from '../src/lib/gramps/credentials.ts';

const payload = await getPayload({ config });
let migrated = 0;
for (let page = 1; ; page++) {
  const trees = await payload.find({
    collection: 'family-trees',
    page,
    limit: 50,
    sort: 'id',
    overrideAccess: true,
  });
  for (const tree of trees.docs) {
    if (tree.grampsServiceCredentials) continue;
    const accounts = await createAccountsForExistingTree(tree.grampsTreeId);
    await payload.update({
      collection: 'family-trees',
      id: tree.id,
      data: { grampsServiceCredentials: sealTreeCredential(JSON.stringify(accounts)) },
      overrideAccess: true,
    });
    migrated++;
  }
  if (!trees.hasNextPage) break;
}
console.log(
  `Migrated ${migrated} tree service account bundle(s). Existing user credentials were not changed.`,
);
await payload.destroy();
