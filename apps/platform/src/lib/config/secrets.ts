const MIN_SECRET_LENGTH = 32;

/**
 * Returns a required signing secret. Production runtime refuses to start with a
 * missing or short value; builds and development keep working without one.
 */
export function requireSecret(name: string): string | undefined {
  const value = process.env[name];
  const building = process.env.NEXT_PHASE === 'phase-production-build';
  if (process.env.NODE_ENV === 'production' && !building) {
    if (!value || value.length < MIN_SECRET_LENGTH)
      throw new Error(`${name} must be set to at least ${MIN_SECRET_LENGTH} characters.`);
  }
  return value || undefined;
}
