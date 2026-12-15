import { describe, expect, it } from 'vitest'
import { replacePasswordIfUnchanged } from './passwordChange.js'

// an in-memory userTable with just enough of updateMany
type Row = {
  id: number
  userPassword: string
  mustChangePassword: boolean
  passwordIssuedAt: Date | null
}
const issued = new Date('2026-12-15T00:00:00Z')
const fakeDb = (row: Row) => ({
  row,
  userTable: {
    async updateMany({
      where,
      data
    }: {
      where: { id: number | bigint; userPassword: string }
      data: { userPassword: string; mustChangePassword: false; passwordIssuedAt: null }
    }) {
      if (Number(where.id) !== row.id || where.userPassword !== row.userPassword)
        return { count: 0 }
      Object.assign(row, data)
      return { count: 1 }
    }
  }
})

describe('replacePasswordIfUnchanged', () => {
  it('replaces the password and clears the must-change flag and issue time', async () => {
    const db = fakeDb({
      id: 7,
      userPassword: 'old',
      mustChangePassword: true,
      passwordIssuedAt: issued
    })
    expect(await replacePasswordIfUnchanged(db, 7, 'old', 'new')).toBe(true)
    expect(db.row).toEqual({
      id: 7,
      userPassword: 'new',
      mustChangePassword: false,
      passwordIssuedAt: null
    })
  })

  it('writes nothing when an admin reset the password after it was checked', async () => {
    const db = fakeDb({
      id: 7,
      userPassword: 'old',
      mustChangePassword: false,
      passwordIssuedAt: null
    })
    // the user's request has verified "old"; meanwhile the admin's reset lands
    Object.assign(db.row, {
      userPassword: 'admin-reset',
      mustChangePassword: true,
      passwordIssuedAt: issued
    })
    expect(await replacePasswordIfUnchanged(db, 7, 'old', 'new')).toBe(false)
    expect(db.row).toEqual({
      id: 7,
      userPassword: 'admin-reset',
      mustChangePassword: true,
      passwordIssuedAt: issued
    })
  })
})
