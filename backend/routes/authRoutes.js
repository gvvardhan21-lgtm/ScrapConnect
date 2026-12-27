import { Router } from 'express'
import { changePasswordAccount, currentAccount, customerRegistration, dealerRegistration, loginAccount, logoutAccount } from '../controllers/authController.js'
import authenticate from '../middleware/authenticate.js'
import authorizeRoles from '../middleware/authorizeRoles.js'
import {
  changePasswordRateLimiter,
  customerRegistrationRateLimiter,
  dealerRegistrationRateLimiter,
  loginRateLimiter,
} from '../middleware/rateLimit.js'
import validate from '../middleware/validate.js'
import { changePasswordSchema, customerRegistrationSchema, dealerRegistrationSchema, loginSchema } from '../validation/authValidation.js'

const router = Router()

router.post('/register/customer', customerRegistrationRateLimiter, validate(customerRegistrationSchema), customerRegistration)
router.post('/register/dealer', dealerRegistrationRateLimiter, validate(dealerRegistrationSchema), dealerRegistration)
router.post('/login', loginRateLimiter, validate(loginSchema), loginAccount)
router.patch('/change-password', authenticate, changePasswordRateLimiter, validate(changePasswordSchema), changePasswordAccount)
router.get('/me', authenticate, currentAccount)
router.get('/customer/me', authenticate, authorizeRoles('customer'), currentAccount)
router.get('/dealer/me', authenticate, authorizeRoles('dealer'), currentAccount)
router.get('/admin/me', authenticate, authorizeRoles('admin'), currentAccount)
router.post('/logout', authenticate, logoutAccount)

export default router
