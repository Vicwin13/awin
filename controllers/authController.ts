import { Request, Response } from 'express';

import Merchant from '../models/Merchant.js';
import crypto from 'crypto';
import env from '../config/env.js';
import jwt from 'jsonwebtoken';
import { sendOTPEmail } from '../config/emailService.js';

// Generates a cryptographically secure 6-digit OTP
const generateOTPCode = (): string => crypto.randomInt(100000, 1000000).toString();

// Helper: Generate JWT Token
const generateToken = (id: string): string => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET configuration missing');
  return jwt.sign({ id }, env.JWT_SECRET, { expiresIn: '30d' });
};

// @desc    Register a new merchant
// @route   POST /api/auth/register
// @body    firstName, lastName, email, phoneNumber, password, confirmPassword
export const registerMerchant = async (req: Request, res: Response): Promise<void> => {
  try {
    const { firstName, lastName, email, phoneNumber, password, confirmPassword } = req.body;

    // Validate required fields
    if (!firstName || !lastName || !email || !phoneNumber || !password) {
      res.status(400).json({ message: 'First name, last name, email, phone number, and password are required' });
      return;
    }

    // Confirm passwords match
    if (password !== confirmPassword) {
      res.status(400).json({ message: 'Passwords do not match' });
      return;
    }

    // Check for existing phone number
    const merchantExists = await Merchant.findOne({ phoneNumber });
    if (merchantExists) {
      res.status(400).json({ message: 'Phone number already registered' });
      return;
    }

    const verificationOtp = generateOTPCode();
    const otpExpiry = new Date(Date.now() + 5 * 60 * 1000); // OTP valid for 5 minutes


    const merchant = await Merchant.create({ firstName, lastName, email, phoneNumber, password, isVerified: false });


    const emailResponse = await sendOTPEmail(email, verificationOtp);

    if (!emailResponse.success) {
      res.status(502).json({
        message: 'Account created, but email OTP routing failed.',
        error: emailResponse.error 
      });
     return
    }

    merchant.otpCode = verificationOtp;
    merchant.otpExpires = otpExpiry;
    await merchant.save();

    res.status(201).json({
      status: 'success',
      message: 'Account created. Please check your email for the OTP code to verify your account.',
      data: {
        id: merchant._id,
        firstName: merchant.firstName,
        lastName: merchant.lastName,
        email: merchant.email,
        phoneNumber: merchant.phoneNumber,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};


// @desc    Verify incoming email OTP
// @route   POST /api/auth/verify-otp
export const verifyOTP = async (req: Request, res: Response): Promise<any> => {
  try {
    const { email, otpCode } = req.body;

    if (!email || !otpCode) {
      return res.status(400).json({ message: 'Email and OTP code are required' });
    }

    const merchant = await Merchant.findOne({ email: email.toLowerCase().trim() });
    if (!merchant) {
      return res.status(404).json({ message: 'Merchant record not found' });
    }

    if (merchant.otpCode !== String(otpCode) || !merchant.otpExpires || new Date() > merchant.otpExpires) {
      return res.status(400).json({ message: 'Invalid or expired OTP authentication code' });
    }

    merchant.isVerified = true;
    merchant.otpCode = undefined; 
    merchant.otpExpires = undefined;
    await merchant.save();

    const token = generateToken(merchant._id.toString());

    res.status(200).json({
      status: 'success',
      message: 'Account verified successfully!',
      token,
      data: { id: merchant._id, firstName: merchant.firstName, lastName: merchant.lastName }
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};



// @desc    Auth merchant & get token
// @route   POST /api/auth/login
// @body    phoneNumber, password
export const loginMerchant = async (req: Request, res: Response): Promise<any> => {
  try {
    const { phoneNumber, password } = req.body;

    if (!phoneNumber || !password) {
      res.status(400).json({ message: 'Phone number and password are required' });
      return;
    }

    const merchant = await Merchant.findOne({ phoneNumber });

    if (!merchant) {
      return res.status(404).json({ message: 'Merchant not found' });
    }

    if (!merchant.isVerified) {
      return res.status(403).json({ 
        message: 'Please verify your email first. Check your inbox for the OTP code.' 
      });
    }

    if (await merchant.matchPassword(password)) {
      res.status(200).json({
        status: 'success',
        token: generateToken(merchant._id.toString()),
        data: {
          id: merchant._id,
          firstName: merchant.firstName,
          lastName: merchant.lastName,
          email: merchant.email,
          phoneNumber: merchant.phoneNumber,
        },
      });
    } else {
      res.status(401).json({ message: 'Invalid phone number or password' });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};