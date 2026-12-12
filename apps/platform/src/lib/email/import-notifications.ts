import { createHash, randomUUID } from 'node:crypto';
import type { Payload, TaskConfig } from 'payload';
import { openTreeCredential, sealTreeCredential } from '../gramps/credentials';
import { TreeServiceGrampsBroker, type TreeAccess } from '../gramps/broker';
import { grampsRequest } from '../gramps/client';
import {
  parseTreeServiceCredentials,
  registerTreeServiceCredentials,
} from '../gramps/service-login';
import { transferSummary } from '../gramps/transfer-jobs';
import { renderTemplateEmail } from './templates';
import { deliverEmail, escapeEmailHtml, prepareEmail, type PreparedEmail } from './transport';

type Notification = {
  purpose: 'import-notification-v1';
  userId: string;
  treeId: string;
  taskId?: string;
  queuedAt: number;
  eventKey: string;
  message: PreparedEmail;
};

/** Called only after an authorized, confirmed import has been accepted. */
export async function queueImportNotification(
  payload: Payload,
  access: TreeAccess,
  to: string,
  taskId?: string,
) {
  if (taskId && !/^[a-f0-9-]{36}$/.test(taskId)) throw new Error('Invalid native import task.');
  const tree = await payload.findByID({
    collection: 'family-trees',
    id: access.productTreeId,
    overrideAccess: true,
  });
  const url = new URL(
    `/app/tree/${encodeURIComponent(access.productTreeId)}/tree`,
    process.env.APP_URL,
  ).href;
  const message = prepareEmail(
    await renderTemplateEmail(
      payload,
      'gedcom-import-complete',
      to,
      { treeName: tree.name, url },
      {
        subject: `GEDCOM import completed for ${tree.name}`,
        html: `<p>Your GEDCOM import for <strong>${escapeEmailHtml(tree.name)}</strong> has completed. <a href="${escapeEmailHtml(url)}">Open the tree</a>.</p>`,
        text: `Your GEDCOM import for ${tree.name} has completed. Open the tree: ${url}`,
      },
    ),
  );
  const eventKey = createHash('sha256')
    .update(`${access.userId}\0${access.productTreeId}\0${taskId || randomUUID()}`)
    .digest('hex');
  const notification: Notification = {
    purpose: 'import-notification-v1',
    userId: access.userId,
    treeId: access.productTreeId,
    taskId,
    queuedAt: Date.now(),
    eventKey,
    message,
  };
  await payload.jobs.queue({
    task: 'gedcom-import-notification',
    queue: 'notifications',
    input: { sealed: sealTreeCredential(JSON.stringify(notification)) },
  });
}

export const importNotificationTask: TaskConfig<{
  input: { sealed: string };
  output: { outcome: string };
}> = {
  slug: 'gedcom-import-notification',
  inputSchema: [{ name: 'sealed', type: 'textarea', required: true, admin: { hidden: true } }],
  outputSchema: [{ name: 'outcome', type: 'text', required: true }],
  retries: { attempts: 360, backoff: { delay: 60_000, type: 'fixed' } },
  handler: async ({ input, req }) => {
    const value = JSON.parse(openTreeCredential(input.sealed)) as Notification;
    if (
      value.purpose !== 'import-notification-v1' ||
      !Number.isFinite(value.queuedAt) ||
      !/^[a-f0-9]{64}$/.test(value.eventKey)
    )
      throw new Error('Invalid notification payload.');
    // Stop before the provider's 24-hour idempotency retention ends. Operators
    // can review expired jobs; retrying them must never send a second message.
    if (Date.now() - value.queuedAt >= 23 * 3_600_000)
      return { output: { outcome: 'expired-review-required' } };
    const payload = req.payload;
    const { auth } = await import('../auth/server');
    const context = await auth.$context;
    const user = await context.internalAdapter.findUserById(value.userId);
    if (!user?.emailVerified || user.email !== value.message.to)
      return { output: { outcome: 'recipient-unavailable' } };
    const tree = await payload.findByID({
      collection: 'family-trees',
      id: value.treeId,
      overrideAccess: true,
      disableErrors: true,
    });
    if (!tree || tree.status !== 'active') return { output: { outcome: 'tree-unavailable' } };
    const member = await context.adapter.findOne({
      model: 'member',
      where: [
        { field: 'userId', value: value.userId },
        { field: 'organizationId', value: tree.organizationId },
      ],
    });
    const [account, preferences] = await Promise.all([
      payload.find({
        collection: 'product-access',
        where: { userId: { equals: value.userId } },
        limit: 1,
        overrideAccess: true,
      }),
      payload.find({
        collection: 'notification-preferences',
        where: { userId: { equals: value.userId } },
        limit: 1,
        overrideAccess: true,
      }),
    ]);
    if (
      !member ||
      account.docs[0]?.status === 'suspended' ||
      preferences.docs[0]?.importCompletion === false
    )
      return { output: { outcome: 'suppressed' } };
    if (value.taskId) {
      const access: TreeAccess = {
        userId: value.userId,
        productTreeId: value.treeId,
        grampsTreeId: tree.grampsTreeId,
        role: 'owner',
      };
      if (tree.grampsServiceCredentials)
        registerTreeServiceCredentials(
          access,
          parseTreeServiceCredentials(openTreeCredential(tree.grampsServiceCredentials)).owner,
        );
      const broker = new TreeServiceGrampsBroker(async () =>
        tree.grampsSyncToken ? openTreeCredential(tree.grampsSyncToken) : '',
      );
      const task = await broker.withTreeSession(access, (token) =>
        grampsRequest<{ state?: string; status?: string; result_object?: Record<string, unknown> }>(
          `/api/tasks/${encodeURIComponent(value.taskId!)}`,
          token,
        ),
      );
      if (
        ['FAILURE', 'REVOKED'].includes(task.state || '') ||
        ['failed', 'lost'].includes(task.status || '')
      )
        return { output: { outcome: 'import-failed' } };
      if (task.state !== 'SUCCESS') throw new Error('Import completion is pending.');
      if (!task.result_object || !Object.keys(transferSummary(task.result_object).counts).length)
        return { output: { outcome: 'import-result-unavailable' } };
    }
    await deliverEmail(value.message, `gedcom-import/${value.eventKey}`);
    return { output: { outcome: 'provider-accepted' } };
  },
};
