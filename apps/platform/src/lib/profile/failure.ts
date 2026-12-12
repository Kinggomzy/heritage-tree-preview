import { NextResponse } from 'next/server';

export function profileFailure(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  const reply = (status: number, text: string) => NextResponse.json({ error: text }, { status });
  if (message === 'AUTH_REQUIRED') return reply(401, 'Sign in to view this tree.');
  if (message === 'TREE_ACCESS_DENIED') return reply(403, 'You do not have access to this tree.');
  if (message === 'ACCOUNT_SUSPENDED') return reply(403, 'This account is suspended.');
  if (message === 'TREE_BROKER_NOT_READY') return reply(409, 'This tree is still being prepared.');
  if (/Gramps request failed: (403|404)/.test(message))
    return reply(404, 'This record is unavailable.');
  console.error('Profile operation failed', error);
  return reply(502, 'The profile service is unavailable.');
}
