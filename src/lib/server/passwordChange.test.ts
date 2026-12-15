import { describe, expect, it } from 'vitest'
import { replacePasswordIfUnchanged } from './passwordChange.js'

// an in-memory userTable with just enough of updateMany
const fakeDb = (row: { id: number; userPassword: string; mustChangePassword: boolean }) => ({
  row,
  userTable: {
    async updateMany({
      where,
      data
    }: {
      where: { id: number | bigint; userPassword: string }
      data: { userPassword: string; mustChangePassword: false }
    }) {
      if (Number(where.id) !== row.id || where.userPassword !== row.userPassword)
        return { count: 0 }
      Object.assign(row, data)
      return { count: 1 }
    }
  }
})

describe('replacePasswordIfUnchanged', () => {
  it('replaces the password and clears the must-change flag', async () => {
    const db = fakeDb({ id: 7, userPassword: 'old', mustChangePassword: true })
    expect(await replacePasswordIfUnchanged(db, 7, 'old', 'new')).toBe(true)
    expect(db.row).toEqual({ id: 7, userPassword: 'new', mustChangePassword: false })
  })

  it('writes nothing when an admin reset the password after it was checked', async () => {
    const db = fakeDb({ id: 7, userPassword: 'old', mustChangePassword: false })
    // the user's request has verified "old"; meanwhile the admin's reset lands
    Object.assign(db.row, { userPassword: 'admin-reset', mustChangePassword: true })
    expect(await replacePasswordIfUnchanged(db, 7, 'old', 'new')).toBe(false)
    expect(db.row).toEqual({ id: 7, userPassword: 'admin-reset', mustChangePassword: true })
  })
})
