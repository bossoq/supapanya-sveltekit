// Guards for the admin users page, kept pure so they can be unit tested.
import { MAX_DISPLAY_NAME, USERNAME_PATTERN } from '../userRules.js'

export type UserChange =
  'promote' | 'demote' | 'activate' | 'deactivate' | 'liveOn' | 'liveOff' | 'password' | 'rename'

export interface Target {
  id: number
  isAdmin: boolean
  authorised: boolean
}

/**
 * Returns a Thai error message when the change isn't allowed, or null. Admins can't demote,
 * deactivate or reset the password of their own account here (that would lock them out mid-click;
 * /account changes their own password), and the last active admin can never be removed.
 */
export const userChangeError = (
  actorId: number,
  target: Target,
  change: UserChange,
  activeAdmins: number
): string | null => {
  const self = actorId === target.id
  if (self && (change === 'demote' || change === 'deactivate')) {
    return 'ไม่สามารถลดสิทธิ์หรือปิดบัญชีของตัวเองได้'
  }
  if (self && change === 'password') {
    return 'เปลี่ยนรหัสผ่านของตัวเองได้ที่หน้า "บัญชีของฉัน"'
  }
  const removesAdmin =
    target.isAdmin && target.authorised && (change === 'demote' || change === 'deactivate')
  if (removesAdmin && activeAdmins <= 1) {
    return 'ต้องมีผู้ดูแลระบบอย่างน้อยหนึ่งคน'
  }
  return null
}

export const MIN_PASSWORD_LENGTH = 8
// bcrypt only uses the first 72 bytes; a Thai character takes 3, so check bytes, not characters
const MAX_PASSWORD_BYTES = 72
export const usernameError = (username: string | undefined) =>
  username && new RegExp(`^${USERNAME_PATTERN}$`).test(username)
    ? null
    : 'ชื่อผู้ใช้ต้องมี 3–32 ตัว ใช้ได้เฉพาะ a-z, 0-9, จุด (.), ขีดล่าง (_) และขีด (-)'

export const displayNameError = (displayName: string | undefined) =>
  !displayName || displayName.length > MAX_DISPLAY_NAME || /\p{Cc}/u.test(displayName)
    ? `กรุณากรอกชื่อที่แสดง (ไม่เกิน ${MAX_DISPLAY_NAME} ตัวอักษร)`
    : null

export const passwordError = (password: string | undefined) =>
  !password || password.length < MIN_PASSWORD_LENGTH
    ? `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`
    : new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES
      ? 'รหัสผ่านยาวเกินไป (ภาษาอังกฤษไม่เกิน 72 ตัว หรือภาษาไทยไม่เกิน 24 ตัว)'
      : null

/**
 * Applies a change to the stored meta JSON without dropping keys this app doesn't know about.
 * Demoting an admin sets role back to 'user' but leaves any other role (e.g. a teacher) alone.
 */
export const mergeMeta = (
  raw: unknown,
  patch: { live?: boolean; isAdmin?: boolean }
): Record<string, unknown> => {
  const meta = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {}
  const out: Record<string, unknown> = { ...meta }
  if (patch.live !== undefined) out.live = patch.live
  if (patch.isAdmin !== undefined) {
    out.isAdmin = patch.isAdmin
    if (patch.isAdmin) out.role = 'admin'
    else if (out.role === 'admin' || typeof out.role !== 'string') out.role = 'user'
  }
  return out
}
