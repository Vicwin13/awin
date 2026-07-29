import { Request, Response } from 'express';

import Customer from '../models/Customer.js';
import { IMerchant } from '../models/Merchant.js';
import Transaction from '../models/Transactions.js';
import { notifyPaymentReceived } from './transactionControllers.js';

interface AuthenticatedRequest extends Request {
  merchant?: IMerchant;
}

// @desc    Record a new credit sale or customer repayment
// @route   POST /api/transactions
// @access  Private (Requires Auth Token)

export const createTransaction = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
        const { customerId, type, amount, itemDescription, notes, paymentDueDate } = req.body;

        if(!req.merchant) {
            res.status(401).json({ message: 'Unauthorized: Merchant not authenticated' });
            return;
        }

        // Validate common required fields (paymentDueDate is NOT always required — see below)
        if(!customerId || !type || !amount) {
            res.status(400).json({ message: 'Missing required fields: customerId, type, amount' });
            return;
        }

        // paymentDueDate is required only for credit sales; repayments don't need one
        if(type === 'credit' && !paymentDueDate) {
            res.status(400).json({ message: 'Payment due date is required for credit sales' });
            return;
        }

        // Block past due dates (credit sales only — compared at midnight to ignore time-of-day)
        if(type === 'credit' && paymentDueDate) {
            const startOfToday = new Date();
            startOfToday.setHours(0, 0, 0, 0);

            if(new Date(paymentDueDate) < startOfToday) {
                res.status(400).json({ message: 'Payment due date cannot be in the past' });
                return;
            }
        }

        const customer = await Customer.findOne({ _id: customerId, merchantId: req.merchant._id });
        if(!customer) {
            res.status(404).json({ message: 'Customer not found for this merchant' });
            return;
        }

        const transaction = await Transaction.create({
            merchantId: req.merchant._id,
            customerId,
            type,
            amount: Number(amount),
            itemDescription: itemDescription?.trim() || '',
            notes: notes?.trim() || '',
            // Store due date only when provided (credit sales); omit for repayments
            ...(paymentDueDate ? { paymentDueDate } : {}),
        });

        const mathAdjustment = type === 'credit' ? Number(amount) : -Number(amount);

        const updatedCustomer = await Customer.findByIdAndUpdate(
            customerId,
            { $inc: { totalDebtBalance: mathAdjustment } },
            { returnDocument: 'after' }
        );

        // Fire a non-blocking "payment received" notification when a customer repays debt.
        // notifyPaymentReceived swallows its own errors so this never breaks the request.
        if (type === 'repayment' && customer && updatedCustomer) {
            await notifyPaymentReceived(
                req.merchant._id,
                { _id: customer._id, name: customer.name },
                { _id: transaction._id, amount: transaction.amount }
            );
        }

        res.status(201).json(transaction);
    } catch (error) {
        res.status(500).json({ message: 'Error creating transaction', error });
        console.error('Error creating transaction:', error);
    }
}

