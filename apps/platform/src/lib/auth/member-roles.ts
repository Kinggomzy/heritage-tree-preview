export const assignableMemberRoles = ['viewer', 'contributor', 'editor', 'admin'] as const;
export type AssignableMemberRole = (typeof assignableMemberRoles)[number];
export function memberRole(value: unknown): AssignableMemberRole | undefined {
  if (value === 'member') return 'viewer';
  return assignableMemberRoles.includes(value as AssignableMemberRole)
    ? (value as AssignableMemberRole)
    : undefined;
}
export function memberRoleLabel(value: string) {
  return (
    {
      owner: 'Owner',
      admin: 'Administrator',
      editor: 'Editor',
      contributor: 'Contributor',
      viewer: 'Viewer',
      member: 'Viewer',
    }[value] ?? 'Unknown role'
  );
}
export function grantsPrivateAccess(value: string) {
  return ['admin', 'editor', 'contributor'].includes(value);
}
