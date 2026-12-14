import { describe, expect, it } from 'vitest'
import {
  displayNameError,
  mergeMeta,
  passwordError,
  userChangeError,
  usernameError
} from './userAdmin.js'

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
  it('requires 8 characters and at most the 72 bytes bcrypt uses', () => {
    expect(passwordError(undefined)).not.toBeNull()
    expect(passwordError('1234567')).not.toBeNull()
    expect(passwordError('12345678')).toBeNull()
    expect(passwordError('x'.repeat(72))).toBeNull()
    expect(passwordError('x'.repeat(73))).not.toBeNull()
    expect(passwordError('ก'.repeat(24))).toBeNull()
    expect(passwordError('ก'.repeat(25))).not.toBeNull()
  })
})

describe('mergeMeta', () => {
  it('keeps keys it does not manage', () => {
    expect(
      mergeMeta({ isAdmin: false, role: 'user', live: false, note: 'x' }, { live: true })
    ).toEqual({ isAdmin: false, role: 'user', live: true, note: 'x' })
  })
  it('sets role with the admin flag but keeps other roles on demote', () => {
    expect(mergeMeta({ role: 'user' }, { isAdmin: true })).toEqual({ isAdmin: true, role: 'admin' })
    expect(mergeMeta({ role: 'admin' }, { isAdmin: false })).toEqual({
      isAdmin: false,
      role: 'user'
    })
    expect(mergeMeta({ role: 'teacher' }, { isAdmin: false })).toEqual({
      isAdmin: false,
      role: 'teacher'
    })
  })
  it('starts from an empty object for malformed meta', () => {
    expect(mergeMeta(null, { live: true })).toEqual({ live: true })
    expect(mergeMeta([1], { live: true })).toEqual({ live: true })
  })
})

describe('usernameError', () => {
  it.each(['dek_01', 'abc', 'a.b-c_d', 'x'.repeat(32)])('accepts %s', (u) =>
    expect(usernameError(u)).toBeNull()
  )
  it.each([undefined, '', 'ab', 'x'.repeat(33), 'Upper', 'มีไทย', 'a b', 'a<i>', 'a@b'])(
    'rejects %s',
    (u) => expect(usernameError(u)).not.toBeNull()
  )
})

describe('displayNameError', () => {
  it('accepts up to 100 characters, Thai and punctuation included', () => {
    expect(displayNameError('สมชาย ใจดี (ม.4)')).toBeNull()
    expect(displayNameError('ก'.repeat(100))).toBeNull()
  })
  it.each([undefined, '', 'ก'.repeat(101), 'tab\there', 'line\nbreak'])('rejects %j', (n) =>
    expect(displayNameError(n)).not.toBeNull()
  )
})
