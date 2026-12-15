// Writes the admin audit log (adminAudit). Call it inside the same transaction as the change, so
// an entry exists exactly when the change happened.
import type { Prisma } from '@prisma/client'
import type { AuditAction } from '../audit.js'

type Tx = { adminAudit: { create(args: { data: Prisma.adminAuditUncheckedCreateInput }): unknown } }

export const recordAudit = (
  tx: Tx,
  entry: {
    actorId: number | bigint
    targetId: number | bigint
    action: AuditAction
    detail?: Prisma.InputJsonObject
  }
) =>
  tx.adminAudit.create({
    data: {
      actorId: BigInt(entry.actorId),
      targetId: BigInt(entry.targetId),
      action: entry.action,
      detail: entry.detail ?? {}
    }
  })
