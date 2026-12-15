import * as migration_20261130_073719_initial_cms from './20261130_073719_initial_cms';
import * as migration_20261202_101035_person_merge_receipts from './20261202_101035_person_merge_receipts';
import * as migration_20261212_124623_person_profiles from './20261212_124623_person_profiles';
import * as migration_20261214_180341_family_shradh from './20261214_180341_family_shradh';
import * as migration_20261215_174120_public_trees from './20261215_174120_public_trees';
import * as migration_20261215_182545_feature_requests from './20261215_182545_feature_requests';

export const migrations = [
  {
    up: migration_20261130_073719_initial_cms.up,
    down: migration_20261130_073719_initial_cms.down,
    name: '20261130_073719_initial_cms',
  },
  {
    up: migration_20261202_101035_person_merge_receipts.up,
    down: migration_20261202_101035_person_merge_receipts.down,
    name: '20261202_101035_person_merge_receipts',
  },
  {
    up: migration_20261212_124623_person_profiles.up,
    down: migration_20261212_124623_person_profiles.down,
    name: '20261212_124623_person_profiles',
  },
  {
    up: migration_20261214_180341_family_shradh.up,
    down: migration_20261214_180341_family_shradh.down,
    name: '20261214_180341_family_shradh',
  },
  {
    up: migration_20261215_174120_public_trees.up,
    down: migration_20261215_174120_public_trees.down,
    name: '20261215_174120_public_trees',
  },
  {
    up: migration_20261215_182545_feature_requests.up,
    down: migration_20261215_182545_feature_requests.down,
    name: '20261215_182545_feature_requests',
  },
];
