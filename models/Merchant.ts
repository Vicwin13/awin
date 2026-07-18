import * as bcrypt from 'bcryptjs';

import mongoose, { Document, Schema } from 'mongoose';

export interface IMerchant extends Document {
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
  
  matchPassword(enteredPassword: string): Promise<boolean>;
}

const merchantSchema = new Schema<IMerchant>(
  {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      trim: true,
      lowercase: true, // Forces emails to lowercase to prevent lookup bugs
    },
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
    isVerified: {
      type: Boolean,
      default: false,
    },
    otpCode: {
      type: String,
    },
    otpExpires: {
      type: Date,
    },
     resetPasswordToken: {
      type: String,
    },
    resetPasswordExpires: {
      type: Date,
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