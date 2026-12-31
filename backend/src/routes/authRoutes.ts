import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { issueCsrfToken } from '../middleware/csrf.js';
import { loginLimiter, passwordLimiter, registerLimiter } from '../middleware/security.js';

export const authRoutes = Router()
  .get('/csrf', issueCsrfToken)
  .post('/send-otp', registerLimiter, auth.sendOtp)
  .post('/register', registerLimiter, auth.register)
  .post('/login', loginLimiter, auth.login)
  .post('/forgot-password', passwordLimiter, auth.forgotPassword)
  .post('/reset-password', passwordLimiter, auth.resetPassword)
  .post('/logout', auth.logout)
  .get('/me', auth.me);

export const profileRoutes = Router()
  .patch('/', passwordLimiter, auth.updateProfile)
  .put('/password', passwordLimiter, auth.changePassword);
