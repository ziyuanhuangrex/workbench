import { Controller, Get } from '@nestjs/common'
import { CurrentUser } from './decorators/current-user.decorator'
import type { CurrentUser as CurrentUserView } from './interfaces/current-user.interface'

@Controller('auth')
export class AuthController {
  @Get('me')
  getMe(@CurrentUser() currentUser: CurrentUserView): CurrentUserView {
    return currentUser
  }
}
