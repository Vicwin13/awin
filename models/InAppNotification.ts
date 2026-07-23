import mongoose, { Document, Schema } from 'mongoose';

export interface IInAppNotification extends Document {
  merchantId: mongoose.Types.ObjectId;
  type: 'due_date_alert' | 'overdue_alert' | 'payment_received' | 'weekly_summary';
  title: string;
  message: string;
  isRead: boolean;
  metadata?: {
    customerId?: string;
    transactionId?: string;
    amount?: number;
  };
  createdAt: Date;
}

const inAppNotificationSchema = new Schema<IInAppNotification>(
  {
    merchantId: {
      type: Schema.Types.ObjectId,
      ref: 'Merchant',
      required: true,
    },
    type: {
      type: String,
      enum: ['due_date_alert', 'overdue_alert', 'payment_received', 'weekly_summary'],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    metadata: {
      customerId: { type: String },
      transactionId: { type: String },
      amount: { type: Number },
    },
  },
  { timestamps: true }
);

// Index to quickly sort unread alerts for specific merchants
inAppNotificationSchema.index({ merchantId: 1, isRead: 1, createdAt: -1 });

const InAppNotification = mongoose.model<IInAppNotification>('InAppNotification', inAppNotificationSchema);
export default InAppNotification;
