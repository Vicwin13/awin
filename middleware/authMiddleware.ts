import { NextFunction, Request, Response } from 'express';

import Merchant from '../models/Merchant.js';
import env from '../config/env.js';
import jwt from 'jsonwebtoken';

// @desc    Protect routes — verify JWT and attach merchant to req
export const protect = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  let token: string | undefined;

  if (req.headers.authorization?.startsWith('Bearer')) {
    try {
      // Get token from "Bearer <token>"
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, env.JWT_SECRET) as { id: string };

      // Attach merchant (without password) to request object
      req.merchant = await Merchant.findById(decoded.id).select('-password');

      if (!req.merchant) {
        res.status(401).json({ message: 'Not authorized, merchant not found' });
        return;
      }

      // Block access until the merchant has verified their email via OTP
      if (!req.merchant.isVerified) {
        res.status(403).json({ message: 'Please verify your email first. Check your inbox for the OTP code.' });
        return;
      }

      next();
    } catch {
      res.status(401).json({ message: 'Not authorized, token failed' });
      return;
    }
  }

  if (!token) {
    res.status(401).json({ message: 'Not authorized, no token' });
  }
};