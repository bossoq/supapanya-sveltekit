import { describe, expect, it } from 'vitest'
import { passwordError, userChangeError } from './userAdmin.js'

const admin = { id: 1, isAdmin: true, authorised: true }
const otherAdmin = { id: 2, isAdmin: true, authorised: true }
const student = { id: 3, isAdmin: false, authorised: true }

describe('userChangeError', () => {
  it('stops admins demoting, deactivating or resetting themselves', () => {
    expect(userChangeError(1, admin, 'demote', 2)).not.toBeNull()
    expect(userChangeError(1, admin, 'deactivate', 2)).not.toBeNull()
    expect(userChangeError(1, admin, 'password', 2)).not.toBeNull()
    expect(userChangeError(1, admin, 'rename', 2)).toBeNull()
    expect(userChangeError(1, admin, 'liveOff', 2)).toBeNull()
  })

  it('never removes the last active admin', () => {
    expect(userChangeError(9, otherAdmin, 'demote', 1)).not.toBeNull()
    expect(userChangeError(9, otherAdmin, 'deactivate', 1)).not.toBeNull()
    expect(userChangeError(1, otherAdmin, 'demote', 2)).toBeNull()
  })

  it('lets admins manage students', () => {
    for (const change of ['promote', 'deactivate', 'activate', 'liveOn', 'password'] as const) {
      expect(userChangeError(1, student, change, 1)).toBeNull()
    }
  })

  it('ignores inactive admins when counting', () => {
    const inactiveAdmin = { id: 4, isAdmin: true, authorised: false }
    expect(userChangeError(1, inactiveAdmin, 'demote', 1)).toBeNull()
  })
})

describe('passwordError', () => {
  it('requires 8 to 200 characters', () => {
    expect(passwordError(undefined)).not.toBeNull()
    expect(passwordError('1234567')).not.toBeNull()
    expect(passwordError('12345678')).toBeNull()
    expect(passwordError('x'.repeat(201))).not.toBeNull()
  })
})
