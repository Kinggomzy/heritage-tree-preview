import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '../../../../payload.config';
import { auth } from '@/lib/auth/server';

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Feedback and suggestions from signed-in members, read by administrators in the CMS. */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return refuse(401, 'Sign in to send feedback.');
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  const rating = Number(body?.rating) || null;
  const kind = body?.kind === 'problem' ? 'Problem' : body?.kind === 'praise' ? 'Praise' : 'Idea';
  if (message.length < 5 || message.length > 4000)
    return refuse(422, 'Write between 5 and 4000 characters.');
  if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5))
    return refuse(422, 'Choose a rating from 1 to 5.');
  try {
    const payload = await getPayload({ config });
    const email = session.user.email.toLowerCase();
    const recent = await payload.count({
      collection: 'feedback',
      overrideAccess: true,
      where: {
        and: [
          { email: { equals: email } },
          { createdAt: { greater_than: new Date(Date.now() - 60_000).toISOString() } },
        ],
      },
    });
    if (recent.totalDocs) return refuse(429, 'Please wait a minute before sending more.');
    await payload.create({
      collection: 'feedback',
      overrideAccess: true,
      data: {
        title: `${kind}: ${message.slice(0, 60)}`,
        email,
        message,
        rating,
        page: typeof body?.page === 'string' ? body.page.slice(0, 200) : '',
        source: '/app/feedback',
        status: 'new',
      },
    });
    return NextResponse.json({ sent: true }, { status: 201 });
  } catch (error) {
    console.error('Feedback could not be stored', error);
    return refuse(503, 'Your feedback could not be saved. Please try again.');
  }
}
