import express, { Router } from 'express';

import { createTransaction } from '../controllers/transactionController';
import { protect } from '../middleware/authMiddleware';

const router: Router = express.Router();

// Enforce security token layers across the transaction pipeline routes
router.post('/', protect as express.RequestHandler, createTransaction as express.RequestHandler);

export default router;
