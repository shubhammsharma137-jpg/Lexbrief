import type { Access, FieldAccess, PayloadRequest } from 'payload'

type StaffUser = { id: number | string; role?: 'admin' | 'reviewer'; collection?: string }

const staffUser = (req: PayloadRequest): StaffUser | null => {
  const user = req.user as StaffUser | null
  return user && user.collection === 'staff' ? user : null
}

export const isAdmin: Access = ({ req }) => staffUser(req)?.role === 'admin'

export const isAdminFieldLevel: FieldAccess = ({ req }) => staffUser(req)?.role === 'admin'

export const isStaff: Access = ({ req }) => Boolean(staffUser(req))

/** Admins see every staff record; a reviewer sees only their own. */
export const isAdminOrSelf: Access = ({ req }) => {
  const user = staffUser(req)
  if (!user) return false
  if (user.role === 'admin') return true
  return { id: { equals: user.id } }
}
