export type TreeStatus = 'active' | 'archived' | 'suspended';
export type TreeLifecycleCommand =
  | { action: 'rename'; name: string }
  | { action: 'archive' }
  | { action: 'delete'; ownerConfirmed: boolean }
  | { action: 'transfer-owner'; newOwnerUserId: string };

export function validateTreeLifecycleCommand(command: TreeLifecycleCommand): void {
  if (
    command.action === 'rename' &&
    (!command.name.trim() ||
      command.name.trim().length > 100 ||
      !/[\p{L}\p{N}]/u.test(command.name))
  )
    throw new Error('Enter a tree name of up to 100 characters, including a letter or number.');
  if (command.action === 'delete' && !command.ownerConfirmed)
    throw new Error('Owner confirmation is required to delete a tree.');
  if (command.action === 'transfer-owner' && !command.newOwnerUserId)
    throw new Error('A new owner is required.');
}
