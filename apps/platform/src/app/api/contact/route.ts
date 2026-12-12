import { NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '../../../../payload.config';
import { validateContact, type ContactValues } from '@/lib/contact/validation';
import { clientAddress, isRateLimited } from '@/lib/contact/rate-limit';

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(process.env.APP_URL ?? request.url).origin)
    return NextResponse.json(
      { error: 'Send your enquiry from the contact page.' },
      { status: 403 },
    );
  if (Number(request.headers.get('content-length') ?? 0) > 16000)
    return NextResponse.json({ error: 'Your message is too long.' }, { status: 413 });
  if (isRateLimited(clientAddress(request)))
    return NextResponse.json(
      { error: 'Too many enquiries. Please try again later.' },
      { status: 429, headers: { 'Retry-After': '600' } },
    );
  const text = await request.text().catch(() => '');
  if (text.length > 16000)
    return NextResponse.json({ error: 'Your message is too long.' }, { status: 413 });
  const body = (() => {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  })();
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return NextResponse.json({ error: 'Enter your contact details and message.' }, { status: 422 });
  if (body.website) return NextResponse.json({ ok: true });
  const values = Object.fromEntries(
    ['name', 'email', 'subject', 'message'].map((key) => [
      key,
      typeof body[key] === 'string' ? body[key].trim() : '',
    ]),
  ) as ContactValues;
  const errors = validateContact(values);
  if (Object.keys(errors).length)
    return NextResponse.json({ error: 'Check the highlighted fields.', errors }, { status: 422 });
  try {
    const payload = await getPayload({ config });
    const recent = await payload.count({
      collection: 'enquiries',
      overrideAccess: true,
      where: {
        and: [
          { email: { equals: values.email.toLowerCase() } },
          { createdAt: { greater_than: new Date(Date.now() - 60000).toISOString() } },
        ],
      },
    });
    const lastHour = await payload.count({
      collection: 'enquiries',
      overrideAccess: true,
      where: { createdAt: { greater_than: new Date(Date.now() - 3600000).toISOString() } },
    });
    if (lastHour.totalDocs >= 200)
      return NextResponse.json(
        { error: 'Enquiries are temporarily unavailable. Please try again later.' },
        { status: 429, headers: { 'Retry-After': '3600' } },
      );
    if (recent.totalDocs)
      return NextResponse.json(
        { error: 'Please wait a minute before sending another enquiry.' },
        { status: 429, headers: { 'Retry-After': '60' } },
      );
    await payload.create({
      collection: 'enquiries',
      overrideAccess: true,
      data: {
        title: values.subject,
        email: values.email.toLowerCase(),
        contactName: values.name,
        message: values.message,
        source: '/contact',
        status: 'new',
      },
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    console.error('Contact enquiry could not be stored.');
    return NextResponse.json(
      { error: 'Your message could not be saved. Please try again.' },
      { status: 503 },
    );
  }
}
