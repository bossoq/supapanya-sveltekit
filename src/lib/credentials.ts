// The message an admin copies and sends to a student after creating an account or resetting its
// password (/register, /users).

export interface Credentials {
  displayName: string
  username: string
  password: string
}

export const credentialsMessage = (c: Credentials, loginUrl: string, reset = false) =>
  [
    reset ? 'รหัสผ่านใหม่ สถาบันศุภปัญญาไอ.เค.' : 'บัญชีผู้ใช้ สถาบันศุภปัญญาไอ.เค.',
    `ชื่อ: ${c.displayName}`,
    `เข้าสู่ระบบที่: ${loginUrl}`,
    `ชื่อผู้ใช้: ${c.username}`,
    `รหัสผ่านชั่วคราว: ${c.password}`,
    'เมื่อเข้าสู่ระบบครั้งแรก ระบบจะให้ตั้งรหัสผ่านใหม่ของตัวเอง',
    'รหัสผ่านชั่วคราวนี้ใช้ได้ 7 วัน'
  ].join('\n')
