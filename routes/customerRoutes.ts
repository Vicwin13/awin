import { Router } from 'express';
import { createCustomer } from '../controllers/customerController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

// The "protect" function executes first. If it passes, createCustomer executes.
router.post('/', protect, createCustomer);

export default router;