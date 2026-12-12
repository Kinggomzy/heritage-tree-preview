import { NextResponse } from 'next/server';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { grampsRequest } from '@/lib/gramps/client';
import { chartError, resolvePrivateChartAccess } from '@/lib/gramps/chart-access';
import { fanFilename, issueReportTicket, readReportTicket } from '@/lib/gramps/report-tickets';

type Context = { params: Promise<{ treeId: string }> };
type ReportResult = { task?: { id?: string }; file_name?: string; file_type?: string };
const noStore = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request, context: Context) {
  try {
    const access = await resolvePrivateChartAccess((await context.params).treeId);
    const body = await request.json().catch(() => null);
    if (
      typeof body?.person !== 'string' ||
      !body.person ||
      body.person.length > 200 ||
      !Number.isInteger(body.generations) ||
      body.generations < 2 ||
      body.generations > 6
    )
      return NextResponse.json(
        { error: 'Choose a person and between two and six generations.' },
        { status: 422 },
      );
    const result = await new SyncTokenGrampsBroker(async () => access.syncToken).withTreeSession(
      access,
      async (token) => {
        const person = await grampsRequest<{ gramps_id?: string }>(
          `/api/people/${encodeURIComponent(body.person)}/`,
          token,
        );
        if (!person.gramps_id) throw new Error('The selected person has no report identifier.');
        const options = new URLSearchParams({
          options: JSON.stringify({ pid: person.gramps_id, maxgen: body.generations, off: 'svg' }),
          locale: 'en',
        });
        return grampsRequest<ReportResult>(`/api/reports/fan_chart/file?${options}`, token, {
          method: 'POST',
        });
      },
    );
    if (result.task?.id && /^[a-f0-9-]{36}$/.test(result.task.id))
      return NextResponse.json(
        { ticket: issueReportTicket(access, { kind: 'task', taskId: result.task.id }) },
        { status: 202, headers: noStore },
      );
    if (result.file_name && fanFilename.test(result.file_name))
      return NextResponse.json(
        { ticket: issueReportTicket(access, { kind: 'file', filename: result.file_name }) },
        { status: 201, headers: noStore },
      );
    throw new Error('The report service returned no usable chart reference.');
  } catch (error) {
    return chartError(error);
  }
}

export async function GET(request: Request, context: Context) {
  try {
    const access = await resolvePrivateChartAccess((await context.params).treeId);
    const query = new URL(request.url).searchParams;
    let ticket;
    try {
      ticket = readReportTicket(access, query.get('ticket') || '');
    } catch {
      return NextResponse.json(
        { error: 'This chart link has expired or is unavailable. Generate the chart again.' },
        { status: 403 },
      );
    }
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    if (ticket.kind === 'task') {
      const taskId = ticket.taskId;
      const task = await broker.withTreeSession(access, (token) =>
        grampsRequest<{ state?: string; status?: string; result_object?: { file_name?: string } }>(
          `/api/tasks/${encodeURIComponent(taskId)}`,
          token,
        ),
      );
      if (task.state === 'SUCCESS') {
        const filename = task.result_object?.file_name;
        if (!filename || !fanFilename.test(filename))
          throw new Error('The report task returned an invalid file.');
        return NextResponse.json(
          { status: 'ready', ticket: issueReportTicket(access, { kind: 'file', filename }) },
          { headers: noStore },
        );
      }
      if (
        ['FAILURE', 'REVOKED'].includes(task.state || '') ||
        ['failed', 'lost'].includes(task.status || '')
      )
        return NextResponse.json(
          {
            error:
              'The fan chart could not be generated. Try fewer generations or check the selected person.',
          },
          { status: 422 },
        );
      return NextResponse.json({ status: 'processing' }, { headers: noStore });
    }
    if (query.get('download') !== '1')
      return NextResponse.json(
        { status: 'ready', ticket: query.get('ticket') },
        { headers: noStore },
      );
    const filename = ticket.filename;
    return await broker.withTreeSession(access, async (token) => {
      const response = await fetch(
        `${process.env.GRAMPS_API_URL}/api/reports/fan_chart/file/processed/${encodeURIComponent(filename)}`,
        { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' },
      );
      if (!response.ok || !response.headers.get('content-type')?.includes('image/svg+xml'))
        throw new Error('The generated fan chart is unavailable.');
      return new Response(await response.arrayBuffer(), {
        headers: {
          ...noStore,
          'Content-Type': 'image/svg+xml',
          'Content-Disposition': 'attachment; filename="family-fan-chart.svg"',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'",
        },
      });
    });
  } catch (error) {
    return chartError(error);
  }
}
