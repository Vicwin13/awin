import type { ICustomer } from '../models/Customer.js';
import type { IMerchant } from '../models/Merchant.js';

// Augment Express Request with our authenticated merchant field
declare module 'express-serve-static-core' {
  interface Request {
    merchant?: IMerchant | null;
    customer?: ICustomer | null;
  }
}

