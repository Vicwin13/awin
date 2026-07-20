import { Request, Response } from 'express';

import Customer from '../models/Customer';
import { IMerchant } from '../models/Merchant';
import Transaction from '../models/Transactions';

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

        if(!customerId || !type || !amount || !paymentDueDate) {
            res.status(400).json({ message: 'Missing required fields: customerId, type, amount, paymentDueDate' });
            return;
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
            paymentDueDate,
        });

        const mathAdjustment = type === 'credit' ? Number(amount) : -Number(amount);

        const updatedCustomer = await Customer.findByIdAndUpdate(
            customerId,
            { $inc: { totalDebtBalance: mathAdjustment } },
            { returnDocument: 'after' }
        );

        res.status(201).json(transaction);
    } catch (error) {
        res.status(500).json({ message: 'Error creating transaction', error });
        console.error('Error creating transaction:', error);
    }
}

