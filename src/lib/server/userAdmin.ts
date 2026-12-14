// Guards for the admin users page, kept pure so they can be unit tested.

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
export const passwordError = (password: string | undefined) =>
  !password || password.length < MIN_PASSWORD_LENGTH
    ? `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`
    : password.length > 200
      ? 'รหัสผ่านยาวเกินไป'
      : null
