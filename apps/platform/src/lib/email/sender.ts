import config from '../../../payload.config';
import { getPayload } from 'payload';
import { renderTemplateEmail } from './templates';
import { escapeEmailHtml, sendTransactionalEmail, type TransactionalEmail } from './transport';
export { sendTransactionalEmail } from './transport';

async function sendTemplateEmail(
  key: string,
  to: string,
  variables: Record<string, string>,
  fallback: Omit<TransactionalEmail, 'to'>,
) {
  const payload = await getPayload({ config });
  return sendTransactionalEmail(await renderTemplateEmail(payload, key, to, variables, fallback));
}

export async function sendVerificationEmail(to: string, url: string) {
  return sendTemplateEmail(
    'verification',
    to,
    { url },
    {
      subject: 'Verify your email address',
      html: `<p>Verify your email address by opening <a href="${escapeEmailHtml(url)}">this secure link</a>.</p>`,
      text: `Verify your email address: ${url}`,
    },
  );
}

export async function sendPasswordResetEmail(to: string, url: string) {
  return sendTemplateEmail(
    'password-reset',
    to,
    { url },
    {
      subject: 'Reset your password',
      html: `<p>Reset your password by opening <a href="${escapeEmailHtml(url)}">this secure link</a>.</p>`,
      text: `Reset your password: ${url}`,
    },
  );
}

export async function sendTreeInvitationEmail(to: string, treeName: string, url: string) {
  return sendTemplateEmail(
    'tree-invitation',
    to,
    { treeName, url },
    {
      subject: `You are invited to ${treeName}`,
      html: `<p>You are invited to <strong>${escapeEmailHtml(treeName)}</strong>. <a href="${escapeEmailHtml(url)}">Accept invitation</a>.</p>`,
      text: `You are invited to ${treeName}: ${url}`,
    },
  );
}

export async function sendGedcomImportCompleteEmail(to: string, treeName: string, url: string) {
  return sendTemplateEmail(
    'gedcom-import-complete',
    to,
    { treeName, url },
    {
      subject: `GEDCOM import completed for ${treeName}`,
      html: `<p>Your GEDCOM import for <strong>${escapeEmailHtml(treeName)}</strong> has completed. <a href="${escapeEmailHtml(url)}">Open the tree</a>.</p>`,
      text: `Your GEDCOM import for ${treeName} has completed. Open the tree: ${url}`,
    },
  );
}
