export type RegistrationState = 'open' | 'closed' | 'unavailable';

/** Read current policy per request. Never cache a permission across CMS changes. */
export async function getRegistrationState(): Promise<RegistrationState> {
  try {
    // Resolve lazily: Payload endpoints also import Better Auth's server instance.
    const [{ getPayload }, { default: config }] = await Promise.all([
      import('payload'),
      import('../../../payload.config'),
    ]);
    const payload = await getPayload({ config });
    const settings = await payload.findGlobal({
      slug: 'site-settings',
      depth: 0,
      overrideAccess: true,
    });
    return settings.allowRegistration === false ? 'closed' : 'open';
  } catch {
    return 'unavailable';
  }
}
