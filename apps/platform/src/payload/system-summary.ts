/**
 * Values safe to display in the superadmin UI. Secrets and connection strings
 * are deliberately represented only by configuration state.
 */
export function getSafeSystemSummary() {
  return {
    environment: process.env.NODE_ENV ?? 'development',
    appUrlConfigured: Boolean(process.env.APP_URL),
    payloadDatabaseConfigured: Boolean(process.env.DATABASE_URL),
    grampsApiConfigured: Boolean(process.env.GRAMPS_API_URL),
    grampsWebConfigured: Boolean(process.env.GRAMPS_WEB_URL),
    brokerConfigured: Boolean(process.env.GRAMPS_BROKER_KEY),
    emailConfigured: Boolean(process.env.EMAIL_FROM),
  };
}
