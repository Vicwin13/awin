import mongoose, { Document, Schema } from 'mongoose';

export interface ITransaction extends Document {
  merchantId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  type: 'credit' | 'repayment'; // credit increases debt, repayment decreases debt
  amount: number;
  itemDescription?: string; // e.g., "Bought 3 crates of eggs"
  notes?: string; // Optional notes for the transaction
  transactionDate: Date;
  paymentDueDate?: Date; // Required only for credit sales; optional for repayments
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
      // Required only when the transaction is a credit sale
      required: [
        function (this: { type?: string }) {
          return this.type === 'credit';
        },
        'Payment due date is required for credit sales',
      ],
      // Reject past dates (compared at midnight to ignore time-of-day noise)
      validate: {
        validator: function (v: Date) {
          const startOfToday = new Date();
          startOfToday.setHours(0, 0, 0, 0);
          return v >= startOfToday;
        },
        message: 'Payment due date cannot be in the past',
      },
    },
  },
  { timestamps: true }
);

// Optimize database queries when merchants view customer history dashboards
transactionSchema.index({ customerId: 1, transactionDate: -1 });

const Transaction = mongoose.model<ITransaction>('Transaction', transactionSchema);
export default Transaction;
