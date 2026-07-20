import { Request, Response } from 'express';

import Customer from '../models/Customer.js';
import {IMerchant} from '../models/Merchant.js';
import Transaction from '../models/Transactions.js';

interface AuthenticatedRequest extends Request {
  merchant?: IMerchant;
}

// @desc    Create a new customer profile
// @route   POST /api/customers
// @access  Private (Requires Auth Token)
export const createCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, phoneNumber, notes } = req.body;

    if (!name || !phoneNumber) {
      res.status(400).json({ message: 'Please provide both name and phone number' });
      return;
    }

    const cleanPhone = phoneNumber.trim(); // Remove non-digit characters

    // req.merchant is available because of our Auth Middleware
    const customerExists = await Customer.findOne({
      merchantId: req.merchant!._id,
      phoneNumber: cleanPhone,
    });
    
if(customerExists) {
res.status(400).json({ message: 'Customer with this name and phone number already exists for this merchant' });
return;
}

const customer = await Customer.create({
      merchantId: req.merchant!._id,
      name: name.trim(),
      phoneNumber: cleanPhone,
      notes: notes?.trim() || '',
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

// @desc    Update customer details (Name, Phone, or Notes)
// @route   PUT /api/customers/:id
// @access  Private
export const updateCustomer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, phoneNumber, notes } = req.body;
    // FIX: Changed from destructuring format to reading the raw route string property parameter directly
    const customerId = req.params.id;

    // FIX: Kept this database query inside the try catch block
    const customer = await Customer.findOne({ _id: customerId, merchantId: req.merchant!._id });

    if (!customer) {
      res.status(404).json({ message: 'Customer not found' });
      return;
    }

    if (phoneNumber && phoneNumber.trim() !== customer.phoneNumber) {
      const phoneClash = await Customer.findOne({
        merchantId: req.merchant!._id,
        phoneNumber: phoneNumber.trim(),
        _id: { $ne: customerId }
      });

      // FIX: Aligned matching query variable names
      if (phoneClash) {
        res.status(400).json({ message: 'Another customer with this phone number already exists for this merchant' });
        return;
      }
      customer.phoneNumber = phoneNumber.trim();
    }

    if (name) customer.name = name.trim();
    if (notes !== undefined) customer.notes = notes.trim();

    await customer.save();

    res.status(200).json({
      status: 'success',
      message: 'Customer profile updated successfully',
      data: customer,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};




  // @desc    Remove/Delete customer completely from account
// @route   DELETE /api/customers/:id
// @access  Private
export const deleteCustomer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const customerId = req.params.id;

    const customer = await Customer.findOne({ _id: customerId, merchantId: req.merchant!._id });
    if (!customer) {
      res.status(404).json({ message: 'Customer profile not found or access denied' });
      return;
    }

    // Clean out the database entry
    await Customer.deleteOne({ _id: customerId });
    
    // Optional architectural best practice: Wipe their transaction history ledger records too
    await Transaction.deleteMany({ customerId });

    res.status(200).json({
      status: 'success',
      message: 'Customer profile and associated ledger logs removed successfully'
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};

// @desc    Show single customer complete transaction history ledger logs
// @route   GET /api/customers/:id/transactions
// @access  Private
export const getCustomerTransactionHistory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const customerId = req.params.id;

    // Validate customer profile profile permissions first
    const customer = await Customer.findOne({ _id: customerId, merchantId: req.merchant!._id });
    if (!customer) {
      res.status(404).json({ message: 'Customer profile not found or access denied' });
      return;
    }

    // Query transaction records pointing to this customer, sorted latest first
    const transactions = await Transaction.find({ customerId })
      .sort({ transactionDate: -1 });

    res.status(200).json({
      status: 'success',
      data: {
        customer,
        history: transactions
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};


// @desc    Get all customers belonging to the logged-in merchant
// @route   GET /api/customers
// @access  Private (Requires Auth Token)
export const getAllCustomers = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.merchant) {
      res.status(401).json({ message: 'Not authorized, merchant missing' });
      return;
    }

    // Query database for customers belonging ONLY to this merchant, sorted alphabetically
    const customers = await Customer.find({ merchantId: req.merchant._id })
      .sort({ name: 1 });

    res.status(200).json({
      status: 'success',
      results: customers.length,
      data: customers,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};

