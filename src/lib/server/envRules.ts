// Checks for environment variables, used by src/env.ts (so no SvelteKit imports here).

/** HS256 keys shorter than the 256-bit hash output are easier to brute-force from a stolen token. */
export const MIN_JWT_SECRET_LENGTH = 32

export const jwtSecret = (value: string | undefined): string => {
  if (!value || value.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters (try: openssl rand -base64 48)`
    )
  }
  return value
}
