export type PlanLimits = { treeLimit: number; collaboratorLimit: number };

export function canCreateTree(limits: PlanLimits, existingTrees: number): boolean {
  return existingTrees < limits.treeLimit;
}

export function canInviteCollaborator(limits: PlanLimits, existingCollaborators: number): boolean {
  return existingCollaborators < limits.collaboratorLimit;
}

export type SubscriptionChange = {
  planId: string;
  billingPeriod: 'monthly' | 'annual';
  action: 'upgrade' | 'downgrade' | 'cancel';
};
