// Account field rules shared by the register form (as HTML attributes) and the server checks in
// src/lib/server/userAdmin.ts.

/** Usernames: what every existing account already uses (lowercase letters, digits, . _ -). */
export const USERNAME_PATTERN = '[a-z0-9._\\-]{3,32}'

export const MAX_DISPLAY_NAME = 100
