import type { Request } from 'express'
import type { CurrentUser } from './current-user.interface'

export interface RequestWithCurrentUser extends Request {
  currentUser?: CurrentUser
}
