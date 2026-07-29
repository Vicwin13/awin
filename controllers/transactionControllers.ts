import { Request, Response } from 'express';

import Customer from '../models/Customer.js';
import { IMerchant } from '../models/Merchant.js';
import InAppNotification from '../models/InAppNotification.js';
import Transaction from '../models/Transactions.js';
import { computeMerchantWeeklySummary } from '../services/summaryService.js';
import mongoose from 'mongoose';

interface AuthenticatedRequest extends Request {
  merchant?: IMerchant;
}

type NotificationType = 'due_date_alert' | 'overdue_alert' | 'payment_received' | 'weekly_summary';

interface NotificationMetadata {
  customerId?: string;
  transactionId?: string;
  amount?: number;
}

/**
 * Internal helper: creates an in-app notification for a merchant.
 * Designed to be called from other controllers — errors are logged, never thrown,
 * so notification failures never break the core request flow.
 */
export const createNotification = async (params: {
  merchantId: mongoose.Types.ObjectId | string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: NotificationMetadata;
}): Promise<void> => {
  try {
    await InAppNotification.create({
      merchantId: params.merchantId,
      type: params.type,
      title: params.title.trim(),
      message: params.message.trim(),
      metadata: params.metadata,
    });
  } catch (error) {
    console.error('Failed to create in-app notification:', error);
  }
};

/**
 * Convenience helper: fires a "payment received" alert after a customer repayment.
 * Called from the transaction controller whenever type === 'repayment'.
 */
export const notifyPaymentReceived = async (
  merchantId: mongoose.Types.ObjectId | string,
  customer: { _id: mongoose.Types.ObjectId | string; name: string },
  transaction: { _id: mongoose.Types.ObjectId | string; amount: number }
): Promise<void> => {
  await createNotification({
    merchantId,
    type: 'payment_received',
    title: 'Payment Received',
    message: `${customer.name} just paid ₦${Number(transaction.amount).toLocaleString()}.`,
    metadata: {
      customerId: String(customer._id),
      transactionId: String(transaction._id),
      amount: Number(transaction.amount),
    },
  });
};

// @desc    Get all notifications for the logged-in merchant (newest first)
// @route   GET /api/notifications
// @access  Private
export const getNotifications = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.merchant) {
      res.status(401).json({ message: 'Not authorized' });
      return;
    }

    const notifications = await InAppNotification.find({ merchantId: req.merchant._id }).sort({
      createdAt: -1,
    });

    res.status(200).json({
      status: 'success',
      results: notifications.length,
      data: notifications,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};

// @desc    Get the count of unread notifications
// @route   GET /api/notifications/unread-count
// @access  Private
export const getUnreadNotificationCount = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.merchant) {
      res.status(401).json({ message: 'Not authorized' });
      return;
    }

    const unreadCount = await InAppNotification.countDocuments({
      merchantId: req.merchant._id,
      isRead: false,
    });

    res.status(200).json({ status: 'success', data: { unreadCount } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};

// @desc    Mark a single notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
export const markNotificationAsRead = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.merchant) {
      res.status(401).json({ message: 'Not authorized' });
      return;
    }

    const notification = await InAppNotification.findOne({
      _id: req.params.id,
      merchantId: req.merchant._id,
    });

    if (!notification) {
      res.status(404).json({ message: 'Notification not found' });
      return;
    }

    notification.isRead = true;
    await notification.save();

    res.status(200).json({ status: 'success', data: notification });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};

// @desc    Mark all notifications as read for the merchant
// @route   PUT /api/notifications/read-all
// @access  Private
export const markAllNotificationsAsRead = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.merchant) {
      res.status(401).json({ message: 'Not authorized' });
      return;
    }

    await InAppNotification.updateMany(
      { merchantId: req.merchant._id, isRead: false },
      { $set: { isRead: true } }
    );

    res.status(200).json({ status: 'success', message: 'All notifications marked as read' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};

// @desc    Delete a notification
// @route   DELETE /api/notifications/:id
// @access  Private
export const deleteNotification = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.merchant) {
      res.status(401).json({ message: 'Not authorized' });
      return;
    }

    const deleted = await InAppNotification.findOneAndDelete({
      _id: req.params.id,
      merchantId: req.merchant._id,
    });

    if (!deleted) {
      res.status(404).json({ message: 'Notification not found' });
      return;
    }

    res.status(200).json({ status: 'success', message: 'Notification deleted' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};

// @desc    Scan credit transactions and raise due-date / overdue alerts
// @route   POST /api/notifications/scan
// @access  Private  (can also be wired to a cron job)
export const scanDueAndOverdue = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.merchant) {
      res.status(401).json({ message: 'Not authorized' });
      return;
    }

    const merchantId = req.merchant._id;
    const now = new Date();
    const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000); // next 24 hours

    // Credit sales due within the next 24 hours
    const dueSoonTxns = await Transaction.find({
      merchantId,
      type: 'credit',
      paymentDueDate: { $gte: now, $lte: soon },
    });

    // Credit sales past their due date
    const overdueTxns = await Transaction.find({
      merchantId,
      type: 'credit',
      paymentDueDate: { $lt: now },
    });

    // Resolve customer names in one query to keep this efficient
    const customerIds = Array.from(
      new Set([...dueSoonTxns, ...overdueTxns].map((t) => String(t.customerId)))
    );
    const customers = await Customer.find({ _id: { $in: customerIds } });
    const customerNames = new Map(customers.map((c) => [String(c._id), c.name]));

    await Promise.all(
      dueSoonTxns.map((txn) =>
        createNotification({
          merchantId,
          type: 'due_date_alert',
          title: 'Payment Due Soon',
          message: `${customerNames.get(String(txn.customerId)) ?? 'A customer'} has a payment of ₦${Number(
            txn.amount
          ).toLocaleString()} due soon.`,
          metadata: { transactionId: String(txn._id), amount: Number(txn.amount) },
        })
      )
    );

    await Promise.all(
      overdueTxns.map((txn) =>
        createNotification({
          merchantId,
          type: 'overdue_alert',
          title: 'Overdue Payment',
          message: `${customerNames.get(String(txn.customerId)) ?? 'A customer'} has an overdue payment of ₦${Number(
            txn.amount
          ).toLocaleString()}.`,
          metadata: { transactionId: String(txn._id), amount: Number(txn.amount) },
        })
      )
    );

    res.status(200).json({
      status: 'success',
      data: { dueSoon: dueSoonTxns.length, overdue: overdueTxns.length },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};

// @desc    Get the logged-in merchant's weekly summary (rolling last 7 days, on demand)
// @route   GET /api/notifications/weekly-summary
// @access  Private
export const getWeeklySummary = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.merchant) {
      res.status(401).json({ message: 'Not authorized' });
      return;
    }

    const now = new Date();
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const summary = await computeMerchantWeeklySummary(req.merchant._id, weekStart, now);

    res.status(200).json({ status: 'success', data: summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ message });
  }
};
