import type { ICustomer } from '../models/Customer';
import type { IMerchant } from '../models/Merchant';

// Augment Express Request with our authenticated merchant field
declare module 'express-serve-static-core' {
  interface Request {
    merchant?: IMerchant | null;
    customer?: ICustomer | null;
  }
}

