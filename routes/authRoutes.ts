import { forgotPassword, resetPassword, verifyResetToken } from '../controllers/merchantController.js';
import { loginMerchant, registerMerchant, verifyOTP } from '../controllers/authController.js';

import { Router } from 'express';

const router = Router();

router.post('/register', registerMerchant);
router.post('/login', loginMerchant);
router.post('/verify-otp', verifyOTP);
router.post('/forgot-password', forgotPassword);
router.get('/reset-password/:token', verifyResetToken);
router.patch('/reset-password/:token', resetPassword);


export default router;