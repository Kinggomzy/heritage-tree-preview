export type TransactionalEmail = { to: string; subject: string; html: string; text: string };
export type PreparedEmail = TransactionalEmail & { from: string };

export function prepareEmail(message: TransactionalEmail): PreparedEmail {
  const address = process.env.EMAIL_FROM_ADDRESS;
  const name = process.env.EMAIL_FROM_NAME?.trim();
  if (!address && process.env.NODE_ENV === 'production')
    throw new Error('EMAIL_FROM_ADDRESS is required to send email.');
  return {
    ...message,
    from: name
      ? `${name} <${address || 'development@localhost'}>`
      : address || 'development@localhost',
  };
}

export async function deliverEmail(message: PreparedEmail, idempotencyKey?: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === 'production')
      throw new Error('RESEND_API_KEY is required to send production email.');
    console.info('Development email', {
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
    return;
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify({ ...message, to: [message.to] }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Email provider rejected delivery (${response.status}).`);
}

export async function sendTransactionalEmail(message: TransactionalEmail) {
  return deliverEmail(prepareEmail(message));
}

export function escapeEmailHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!,
  );
}
