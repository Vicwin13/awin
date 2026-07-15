import * as bcrypt from 'bcryptjs';

import mongoose, { Document, Schema } from 'mongoose';

export interface IMerchant extends Document {
  phoneNumber: string;
  password: string;
  businessName: string;
  isVerified: boolean;
  matchPassword(enteredPassword: string): Promise<boolean>;
}

const merchantSchema = new Schema<IMerchant>(
  {
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
    },
    businessName: {
      type: String,
      required: [true, 'Business name is required'],
      trim: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Pre-save middleware: Automatically hash password if it changes
// Mongoose 9.x: no next() callback — just await/return
merchantSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Helper method: Compare passwords during login
merchantSchema.methods.matchPassword = async function (enteredPassword: string): Promise<boolean> {
  return await bcrypt.compare(enteredPassword, this.password);
};

const Merchant = mongoose.model<IMerchant>('Merchant', merchantSchema);

export default Merchant;