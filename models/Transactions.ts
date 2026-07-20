import mongoose, { Document, Schema } from 'mongoose';

export interface ITransaction extends Document {
  merchantId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  type: 'credit' | 'repayment'; // credit increases debt, repayment decreases debt
  amount: number;
  itemDescription?: string; // e.g., "Bought 3 crates of eggs"
  notes?: string; // Optional notes for the transaction
  transactionDate: Date;
  paymentDueDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    merchantId: {
      type: Schema.Types.ObjectId,
      ref: 'Merchant',
      required: [true, 'Merchant ID is required'],
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer ID is required'],
    },
    type: {
      type: String,
      enum: ['credit', 'repayment'],
      required: [true, 'Transaction type is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Transaction amount is required'],
      min: [1, 'Amount must be greater than zero'],
    },
    itemDescription: {
      type: String,
      trim: true,
      default: '',
    },
    transactionDate: {
      type: Date,
      default: Date.now,
    },
    paymentDueDate: {
      type: Date,
      required: [true, 'Payment due date is required'],
    },
  },
  { timestamps: true }
);

// Optimize database queries when merchants view customer history dashboards
transactionSchema.index({ customerId: 1, transactionDate: -1 });

const Transaction = mongoose.model<ITransaction>('Transaction', transactionSchema);
export default Transaction;
