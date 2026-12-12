import config from '../../../payload.config';
import { getPayload } from 'payload';

export function recordProductActivity(input: {
  action: string;
  targetType: string;
  targetId?: string;
  actorUserId: string;
  treeId?: string;
  metadata?: Record<string, unknown>;
}) {
  void getPayload({ config })
    .then((payload) =>
      payload.create({ collection: 'admin-activities', data: input, overrideAccess: true }),
    )
    .catch((error: unknown) => console.error('Product activity recording failed', error));
}
