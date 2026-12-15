// Replacing a password the user just proved they know, without SvelteKit imports so it can be
// unit tested.

type Db = {
  userTable: {
    updateMany(args: {
      where: { id: number | bigint; userPassword: string }
      data: { userPassword: string; mustChangePassword: false; passwordIssuedAt: null }
    }): Promise<{ count: number }>
  }
}

/**
 * Stores `newHash` only if the account still has `verifiedHash`, the hash the current password
 * was checked against. If an admin reset the password in between, nothing is written and this
 * returns false, so a self-service change can't silently undo the reset (and clear its
 * must-change flag).
 */
export const replacePasswordIfUnchanged = async (
  db: Db,
  id: number | bigint,
  verifiedHash: string,
  newHash: string
): Promise<boolean> => {
  const { count } = await db.userTable.updateMany({
    where: { id, userPassword: verifiedHash },
    data: { userPassword: newHash, mustChangePassword: false, passwordIssuedAt: null }
  })
  return count === 1
}
