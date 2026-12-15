// The admin audit log's actions and how /users shows them. Shared by the server (which writes the
// entries, src/lib/server/audit.ts) and the page, so it has no server imports.
import type { UserChange } from './server/userAdmin.js'

export type AuditAction =
  | 'create'
  | 'password_reset'
  | 'promote'
  | 'demote'
  | 'live_on'
  | 'live_off'
  | 'activate'
  | 'deactivate'
  | 'rename'

/** The log entry for each change the /users page can make. */
export const auditActionFor: Record<UserChange, AuditAction> = {
  password: 'password_reset',
  promote: 'promote',
  demote: 'demote',
  liveOn: 'live_on',
  liveOff: 'live_off',
  activate: 'activate',
  deactivate: 'deactivate',
  rename: 'rename'
}

const labels: Record<AuditAction, string> = {
  create: 'สร้างบัญชี',
  password_reset: 'สร้างรหัสผ่านใหม่ให้',
  promote: 'ตั้งเป็นผู้ดูแลระบบ',
  demote: 'ยกเลิกสิทธิ์ผู้ดูแลระบบของ',
  live_on: 'เปิดสิทธิ์ห้องเรียนออนไลน์ให้',
  live_off: 'ปิดสิทธิ์ห้องเรียนออนไลน์ของ',
  activate: 'เปิดใช้งานบัญชี',
  deactivate: 'ปิดใช้งานบัญชี',
  rename: 'เปลี่ยนชื่อ'
}

/** e.g. "เปลี่ยนชื่อ" or, for an action the page doesn't know (a newer deploy), the raw name. */
export const auditLabel = (action: string) => labels[action as AuditAction] ?? action

/** The extra words after the target, from the entry's detail. */
export const auditDetail = (action: string, detail: unknown): string => {
  if (!detail || typeof detail !== 'object') return ''
  const d = detail as Record<string, unknown>
  if (action === 'rename' && typeof d.from === 'string' && typeof d.to === 'string') {
    return `จาก "${d.from}" เป็น "${d.to}"`
  }
  if (action === 'create') {
    const extras = [d.isAdmin === true && 'ผู้ดูแลระบบ', d.live === true && 'ห้องเรียนออนไลน์']
    const on = extras.filter(Boolean)
    return on.length ? `(${on.join(', ')})` : ''
  }
  return ''
}
