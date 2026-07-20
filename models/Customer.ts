import mongoose, { Document, Schema } from 'mongoose';

export interface ICustomer extends Document {
  merchantId: mongoose.Types.ObjectId;
  name: string;
  phoneNumber: string;
  notes?: string;
  totalDebtBalance: number;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    merchantId: {
      type: Schema.Types.ObjectId,
      ref: 'Merchant',
      required: [true, 'Merchant ID is required'],
    },
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
    },
    phoneNumber: {
      type: String,
      required: [true, 'Customer phone number is required'],
      trim: true,
    },
     notes: {
      type: String,
      trim: true,
      default: '', // Optional field; defaults to an empty string if not provided
    },
    totalDebtBalance: {
      type: Number,
      default: 0, // Starts at 0; updates automatically when transactions are recorded
    },
  },
  { timestamps: true }
);

customerSchema.index({ merchantId: 1, phoneNumber: 1 }, { unique: true }); // Ensures unique phone numbers per merchant


const Customer = mongoose.model<ICustomer>('Customer', customerSchema);

export default Customer;