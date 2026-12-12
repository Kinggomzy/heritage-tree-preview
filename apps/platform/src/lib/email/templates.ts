import type { Payload } from 'payload';
import { escapeEmailHtml, type TransactionalEmail } from './transport';

export async function renderTemplateEmail(
  payload: Payload,
  key: string,
  to: string,
  variables: Record<string, string>,
  fallback: Omit<TransactionalEmail, 'to'>,
): Promise<TransactionalEmail> {
  const result = await payload.find({
    collection: 'email-templates',
    where: { key: { equals: key } },
    limit: 1,
    overrideAccess: true,
  });
  const template = result.docs[0];
  const render = (value: string, html = false) =>
    value.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_match, name: string) =>
      html ? escapeEmailHtml(variables[name] ?? '') : (variables[name] ?? ''),
    );
  return {
    to,
    subject: template ? render(template.subject) : fallback.subject,
    html: template ? render(template.html, true) : fallback.html,
    text: template?.text ? render(template.text) : fallback.text,
  };
}
