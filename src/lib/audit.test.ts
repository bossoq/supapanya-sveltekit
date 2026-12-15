import { describe, expect, it } from 'vitest'
import { auditActionFor, auditDetail, auditLabel } from './audit.js'
import type { UserChange } from './server/userAdmin.js'

describe('audit labels', () => {
  it('has an action and a Thai label for every /users change', () => {
    const changes: UserChange[] = [
      'promote',
      'demote',
      'activate',
      'deactivate',
      'liveOn',
      'liveOff',
      'password',
      'rename'
    ]
    for (const c of changes) expect(auditLabel(auditActionFor[c])).not.toBe(auditActionFor[c])
    expect(auditLabel('create')).toBe('สร้างบัญชี')
    expect(auditLabel('something_new')).toBe('something_new')
  })

  it('describes renames and new accounts from the detail', () => {
    expect(auditDetail('rename', { from: 'ก', to: 'ข' })).toBe('จาก "ก" เป็น "ข"')
    expect(auditDetail('create', { isAdmin: false, live: true })).toBe('(ห้องเรียนออนไลน์)')
    expect(auditDetail('create', { isAdmin: false, live: false })).toBe('')
    expect(auditDetail('promote', {})).toBe('')
    expect(auditDetail('rename', null)).toBe('')
  })
})
