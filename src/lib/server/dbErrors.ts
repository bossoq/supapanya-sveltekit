// Recognises "the database can't be reached right now" errors, so the app can answer 503 with an
// outage page instead of a generic 500 (src/hooks.server.ts handleError). No SvelteKit imports.

/** Prisma codes for connection, authentication, timeout and pool problems. */
const PRISMA_CODES = new Set([
  'P1000', // authentication failed
  'P1001', // can't reach the server
  'P1002', // server reached but timed out
  'P1003', // database does not exist
  'P1008', // operation timed out
  'P1011', // TLS connection error
  'P1017', // server closed the connection
  'P2024', // timed out waiting for a pool connection
  'P2037' // too many database connections
])

/** `meta.driverAdapterError.cause.kind` from @prisma/adapter-pg */
const ADAPTER_KINDS = new Set([
  'DatabaseNotReachable',
  'DatabaseDoesNotExist',
  'AuthenticationFailed',
  'ConnectionClosed',
  'SocketTimeout',
  'TooManyConnections',
  'TlsConnectionError'
])

// Node socket errors, which Prisma passes through as the error's code once a pool has connected
const NETWORK_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE'
])

// Postgres SQLSTATEs: connection exceptions (08xxx), too many connections, shutdown / starting up
const PG_STATE = /^(08...|53300|57P0[123])$/

// pg / pg-pool errors that reach us unwrapped, e.g. the pool's connect timeout
const MESSAGES =
  /Connection terminated|timeout exceeded when trying to connect|Query read timeout|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN/

type Shape = {
  code?: unknown
  errorCode?: unknown
  message?: unknown
  cause?: unknown
  meta?: { driverAdapterError?: { cause?: { kind?: unknown; originalCode?: unknown } } }
}

export const isDatabaseUnavailable = (error: unknown): boolean => {
  let e = error
  // follow `cause` a few levels: libraries wrap the driver error
  for (let depth = 0; depth < 4 && e && typeof e === 'object'; depth++) {
    const s = e as Shape
    const code = typeof s.code === 'string' ? s.code : s.errorCode
    if (
      typeof code === 'string' &&
      (PRISMA_CODES.has(code) || NETWORK_CODES.has(code) || PG_STATE.test(code))
    ) {
      return true
    }
    const cause = s.meta?.driverAdapterError?.cause
    if (typeof cause?.kind === 'string' && ADAPTER_KINDS.has(cause.kind)) return true
    if (typeof cause?.originalCode === 'string' && PG_STATE.test(cause.originalCode)) return true
    if (typeof s.message === 'string' && MESSAGES.test(s.message)) return true
    e = s.cause
  }
  return false
}

export const OUTAGE_MESSAGE = 'ระบบฐานข้อมูลขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้งในอีกสักครู่'
