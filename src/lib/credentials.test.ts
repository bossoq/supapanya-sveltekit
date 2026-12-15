import { describe, expect, it } from 'vitest'
import { credentialsMessage } from './credentials.js'

const c = { displayName: 'สมชาย ใจดี', username: 'somchai', password: 'Ab3dEf7hJk9m' }

describe('credentialsMessage', () => {
  it('lists the login page, username and temporary password', () => {
    const m = credentialsMessage(c, 'https://supapanya.com/login')
    expect(m.split('\n')).toEqual([
      'บัญชีผู้ใช้ สถาบันศุภปัญญาไอ.เค.',
      'ชื่อ: สมชาย ใจดี',
      'เข้าสู่ระบบที่: https://supapanya.com/login',
      'ชื่อผู้ใช้: somchai',
      'รหัสผ่านชั่วคราว: Ab3dEf7hJk9m',
      'เมื่อเข้าสู่ระบบครั้งแรก ระบบจะให้ตั้งรหัสผ่านใหม่ของตัวเอง',
      'รหัสผ่านชั่วคราวนี้ใช้ได้ 7 วัน'
    ])
  })

  it('has its own heading for a reset', () => {
    expect(credentialsMessage(c, 'x', true).split('\n')[0]).toBe(
      'รหัสผ่านใหม่ สถาบันศุภปัญญาไอ.เค.'
    )
  })
})
