import { createCustomer, deleteCustomer, getAllCustomers, getCustomerTransactionHistory, updateCustomer } from '../controllers/customerController.js';
import express, { Router } from 'express';

import { protect } from '../middleware/authMiddleware.js';

const router: Router = express.Router();

// The "protect" function executes first. If it passes, createCustomer executes.
router.use(protect as express.RequestHandler); // Apply the protect middleware to all routes in this router
router.post('/',  createCustomer as express.RequestHandler);
router.put('/:id',  updateCustomer as express.RequestHandler);
router.delete('/:id',deleteCustomer as express.RequestHandler);
router.get('/:id/transactions', getCustomerTransactionHistory as express.RequestHandler);
router.get('/', getAllCustomers as express.RequestHandler);

export default router;