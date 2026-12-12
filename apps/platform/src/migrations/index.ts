import * as migration_20261130_073719_initial_cms from './20261130_073719_initial_cms';
import * as migration_20261202_101035_person_merge_receipts from './20261202_101035_person_merge_receipts';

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
];
