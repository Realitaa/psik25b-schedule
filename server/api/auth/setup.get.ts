import { authService } from '../../services/auth.service'
import { defineApiHandler } from '../../utils/handler'

export default defineApiHandler(async () => await authService.getSetupStatus())
