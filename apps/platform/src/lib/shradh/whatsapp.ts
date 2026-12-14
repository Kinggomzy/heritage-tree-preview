/**
 * WhatsApp Business (Meta Cloud API). Business-initiated messages need a template approved by
 * Meta with one body variable, which receives the whole reminder on one line.
 */
export const whatsappReady = () =>
  Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN &&
    process.env.WHATSAPP_PHONE_NUMBER_ID &&
    process.env.WHATSAPP_TEMPLATE_NAME,
  );

export const phoneNumber = (value: string) => {
  const digits = value.replace(/[\s()-]/g, '');
  return /^\+?[1-9]\d{7,14}$/.test(digits) ? digits.replace('+', '') : null;
};

export async function sendWhatsApp(to: string, lines: string[]) {
  if (!whatsappReady()) {
    if (process.env.NODE_ENV !== 'production')
      console.info('Development WhatsApp', { to, text: lines.join(' | ') });
    return false;
  }
  const response = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(process.env.WHATSAPP_PHONE_NUMBER_ID!)}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: process.env.WHATSAPP_TEMPLATE_NAME,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en' },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: lines.join(' • ').slice(0, 1000) }],
            },
          ],
        },
      }),
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (!response.ok) throw new Error(`WhatsApp rejected the message (${response.status}).`);
  return true;
}
