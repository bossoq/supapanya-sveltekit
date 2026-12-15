import { describe, expect, it } from 'vitest'
import { isDatabaseUnavailable } from './dbErrors.js'

// shapes copied from what Prisma 7 + @prisma/adapter-pg threw against a stopped / wrong database
const known = (code: string, cause?: object) =>
  Object.assign(new Error('prisma'), {
    code,
    meta: cause ? { driverAdapterError: { name: 'DriverAdapterError', cause } } : undefined
  })

describe('isDatabaseUnavailable', () => {
  it('recognises unreachable, refused, auth and timeout errors', () => {
    expect(isDatabaseUnavailable(known('P1001', { kind: 'DatabaseNotReachable' }))).toBe(true)
    expect(isDatabaseUnavailable(known('P1000', { kind: 'AuthenticationFailed' }))).toBe(true)
    expect(isDatabaseUnavailable(known('P2024'))).toBe(true)
    expect(
      isDatabaseUnavailable(new Error('Connection terminated due to connection timeout'))
    ).toBe(true)
    expect(isDatabaseUnavailable({ errorCode: 'P1001', message: "Can't reach" })).toBe(true)
    expect(isDatabaseUnavailable(new Error('Query read timeout'))).toBe(true) // pool query_timeout
    // what a page load got from a warm pool after the database stopped
    const refused = Object.assign(new Error('Invalid `prisma.postTable.findMany()` invocation:'), {
      code: 'ECONNREFUSED',
      meta: { modelName: 'postTable' }
    })
    expect(isDatabaseUnavailable(refused)).toBe(true)
  })

  it('looks at adapter kinds, Postgres states and wrapped causes', () => {
    expect(isDatabaseUnavailable(known('P2010', { kind: 'TooManyConnections' }))).toBe(true)
    expect(isDatabaseUnavailable(known('P2010', { originalCode: '57P03' }))).toBe(true)
    expect(
      isDatabaseUnavailable(new Error('wrap', { cause: new Error('connect ECONNREFUSED') }))
    ).toBe(true)
  })

  it('leaves ordinary errors alone', () => {
    expect(isDatabaseUnavailable(known('P2002'))).toBe(false) // unique constraint
    expect(isDatabaseUnavailable(known('P2025'))).toBe(false) // record not found
    expect(isDatabaseUnavailable(known('P2010', { originalCode: '23505' }))).toBe(false)
    expect(isDatabaseUnavailable(new TypeError('x is undefined'))).toBe(false)
    expect(isDatabaseUnavailable(null)).toBe(false)
    expect(isDatabaseUnavailable('P1001')).toBe(false)
  })
})
