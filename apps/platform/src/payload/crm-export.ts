import type { Endpoint } from 'payload';
import { isActiveSuperadmin } from './access';

const crmCollections = new Set([
  'leads',
  'contacts',
  'enquiries',
  'support-records',
  'feedback',
  'subscribers',
]);

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const raw = typeof value === 'string' ? value : JSON.stringify(value);
  // Spreadsheet applications can execute formulas even inside quoted CSV cells.
  const text = /^[\s]*[=+@-]|^[\t\r\n]/.test(raw) ? `'${raw}` : raw;
  return `"${text.replaceAll('"', '""')}"`;
}

export const crmExportEndpoint: Endpoint = {
  path: '/crm-export/:collection',
  method: 'get',
  handler: async (req) => {
    if (!isActiveSuperadmin(req.user))
      return Response.json({ error: 'Superadmin access is required.' }, { status: 403 });
    const collection = String(req.routeParams?.collection ?? '');
    if (!crmCollections.has(collection))
      return Response.json({ error: 'Unknown CRM collection.' }, { status: 404 });
    const columns = [
      'id',
      'title',
      'email',
      ...(collection === 'enquiries' ? ['contactName', 'message'] : []),
      'status',
      'source',
      'tags',
      'internalNotes',
      'followUpAt',
      'assignedAdmin',
      'createdAt',
      'updatedAt',
    ];
    const latest = await req.payload.find({
      collection,
      limit: 1,
      depth: 0,
      sort: '-id',
      overrideAccess: true,
    });
    const upperId = latest.docs[0]?.id;
    if (upperId !== undefined && (typeof upperId !== 'number' || !Number.isSafeInteger(upperId)))
      return Response.json(
        { error: 'This collection cannot be exported with the configured identifier type.' },
        { status: 500 },
      );
    const encoder = new TextEncoder();
    let cursor = 0,
      canceled = false;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(`\uFEFF${columns.join(',')}\n`));
      },
      async pull(controller) {
        try {
          if (upperId === undefined || cursor >= upperId) {
            controller.close();
            return;
          }
          const result = await req.payload.find({
            collection,
            limit: 500,
            depth: 0,
            sort: 'id',
            where: {
              and: [{ id: { greater_than: cursor } }, { id: { less_than_equal: upperId } }],
            },
            overrideAccess: true,
          });
          if (canceled) return;
          if (!result.docs.length) {
            controller.close();
            return;
          }
          const lastId = result.docs.at(-1)!.id;
          if (typeof lastId !== 'number' || !Number.isSafeInteger(lastId) || lastId <= cursor)
            throw new Error('Invalid CSV export cursor');
          cursor = lastId;
          controller.enqueue(
            encoder.encode(
              result.docs
                .map((document) => columns.map((column) => csvCell(document[column])).join(','))
                .join('\n') + '\n',
            ),
          );
        } catch (error) {
          if (!canceled) {
            console.error('CRM export stream failed', error);
            controller.error(error);
          }
        }
      },
      cancel() {
        canceled = true;
      },
    });
    return new Response(stream, {
      headers: {
        'Content-Disposition': `attachment; filename="${collection}.csv"`,
        'Content-Type': 'text/csv; charset=utf-8',
        'Cache-Control': 'private, no-store',
      },
    });
  },
};
