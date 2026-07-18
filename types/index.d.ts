import type { ICustomer } from '../models/Customer.js';
import type { IMerchant } from '../models/Merchant.js';

// Augment Express Request with our authenticated merchant field
declare module 'express-serve-static-core' {
  interface Request {
    merchant?: IMerchant | null;
    customer?: ICustomer | null;
  }
}

export interface IMerchant {
  _id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phoneNumber: string;
  password: string;
  isVerified: boolean;
  otpCode?: string;
  otpExpires?: Date;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
}