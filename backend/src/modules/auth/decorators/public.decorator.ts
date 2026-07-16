import { SetMetadata } from '@nestjs/common'
import { IS_PUBLIC_ROUTE } from '../auth.constants'

export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_ROUTE, true)
