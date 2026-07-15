import { Request, Response } from 'express';

import Merchant from '../models/Merchant.js';
import env from '../config/env.js';
import jwt from 'jsonwebtoken';

// Helper: Generate JWT Token
const generateToken = (id: string): string => {
  return jwt.sign({ id }, env.JWT_SECRET, { expiresIn: '30d' });
};

// @desc    Register a new merchant
// @route   POST /api/auth/register
export const registerMerchant = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phoneNumber, password, businessName } = req.body;

    const merchantExists = await Merchant.findOne({ phoneNumber });
    if (merchantExists) {
      res.status(400).json({ message: 'Phone number already registered' });
      return;
    }

    const merchant = await Merchant.create({ phoneNumber, password, businessName });

    res.status(201).json({
      status: 'success',
      token: generateToken(merchant._id.toString()),
      data: { id: merchant._id, businessName: merchant.businessName },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};

// @desc    Auth merchant & get token
// @route   POST /api/auth/login
export const loginMerchant = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phoneNumber, password } = req.body;

    const merchant = await Merchant.findOne({ phoneNumber });
    if (merchant && (await merchant.matchPassword(password))) {
      res.status(200).json({
        status: 'success',
        token: generateToken(merchant._id.toString()),
        data: { id: merchant._id, businessName: merchant.businessName },
      });
    } else {
      res.status(401).json({ message: 'Invalid phone number or password' });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};