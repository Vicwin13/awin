import { loginMerchant, registerMerchant } from '../controllers/authController.js';

import { Router } from 'express';

const router = Router();

router.post('/register', registerMerchant);
router.post('/login', loginMerchant);

export default router;