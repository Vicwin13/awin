import { Router } from 'express';
import { ping } from '../controllers/pingController.js';

const router = Router();

// Ping route - returns instant "OK" response for health checks
router.get('/', ping);

export default router;