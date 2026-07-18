import { Request, Response } from 'express';

import Customer from '../models/Customer.js';

// @desc    Create a new customer profile
// @route   POST /api/customers
// @access  Private (Requires Auth Token)
export const createCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, phoneNumber } = req.body;

    if (!name || !phoneNumber) {
      res.status(400).json({ message: 'Please provide both name and phone number' });
      return;
    }

    // req.merchant is available because of our Auth Middleware
    const customer = await Customer.create({
      merchantId: req.merchant!._id,
      name,
      phoneNumber,
    });

    res.status(201).json({
      status: 'success',
      data: customer,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};