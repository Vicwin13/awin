import {
  buildWeeklySummaryMessage,
  computeMerchantWeeklySummary,
} from './summaryService.js';

import Customer from '../models/Customer.js';
import InAppNotification from '../models/InAppNotification.js';
import Merchant from '../models/Merchant.js';
import Transaction from '../models/Transactions.js';
import cron from 'node-cron';

/**
 * Daily background job (06:00 WAT): scans credit transactions whose paymentDueDate
 * has passed, confirms the customer still owes money, and raises a single
 * 'overdue_alert' notification per transaction (deduped by metadata.transactionId).
 */
const runOverdueScan = async (): Promise<void> => {
  console.log('[cron] Running daily background check for overdue transactions...');
  try {
    const today = new Date();

    const overdueTransactions = await Transaction.find({
      type: 'credit',
      paymentDueDate: { $lt: today },
    });

    for (const tx of overdueTransactions) {
      const customer = await Customer.findById(tx.customerId);

      // Skip if the customer was deleted or has fully settled their debt
      if (!customer || customer.totalDebtBalance <= 0) continue;

      // De-dupe: only alert once per transaction
      const alertExists = await InAppNotification.findOne({
        'metadata.transactionId': tx._id.toString(),
        type: 'overdue_alert',
      });
      if (alertExists) continue;

      await InAppNotification.create({
        merchantId: tx.merchantId,
        type: 'overdue_alert',
        title: 'Overdue Debt Notice',
        message: `Debt entry of ₦${Number(tx.amount).toLocaleString('en-NG')} for ${customer.name} has passed its payment deadline.`,
        metadata: {
          customerId: customer._id.toString(),
          transactionId: tx._id.toString(),
          amount: Number(tx.amount),
        },
      });
    }
  } catch (error) {
    console.error('[cron] Overdue scan failure:', error);
  }
};

/**
 * Weekly summary job (every Monday 07:00 WAT): for each merchant, computes the
 * full weekly summary (credits, payments, new customers, overdue, total debt)
 * for the last 7 days and posts one 'weekly_summary' notification carrying the
 * structured metrics in `metadata.summary`.
 */
const runWeeklySummary = async (): Promise<void> => {
  console.log('[cron] Generating weekly merchant summaries...');
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const merchants = await Merchant.find({}, { _id: 1 });

    for (const merchant of merchants) {
      const merchantId = merchant._id;

      const summary = await computeMerchantWeeklySummary(merchantId, sevenDaysAgo, now);

      // Nothing happened this week → don't spam the merchant
      const hadActivity =
        summary.creditsCount > 0 ||
        summary.paymentsCount > 0 ||
        summary.newCustomersCount > 0;
      if (!hadActivity) continue;

      await InAppNotification.create({
        merchantId,
        type: 'weekly_summary',
        title: 'Your Weekly Summary',
        message: buildWeeklySummaryMessage(summary),
        metadata: {
          summary: {
            totalCreditsGiven: summary.totalCreditsGiven,
            creditsCount: summary.creditsCount,
            totalPaymentsReceived: summary.totalPaymentsReceived,
            payingCustomersCount: summary.payingCustomersCount,
            paymentsCount: summary.paymentsCount,
            newCustomersCount: summary.newCustomersCount,
            totalOverdueAmount: summary.totalOverdueAmount,
            totalDebtBalance: summary.totalDebtBalance,
            weekStart: summary.weekStart,
            weekEnd: summary.weekEnd,
          },
        },
      });
    }
  } catch (error) {
    console.error('[cron] Weekly summary failure:', error);
  }
};

/**
 * Boot all background schedules. Call once from app.ts after the DB connects.
 * Server timezone is WAT (Africa/Lagos) — Node will use the host's TZ; to pin it
 * set TZ=Africa/Lagos in your environment.
 */
export const startCronJobs = (): void => {
  // Daily overdue scan at 06:00
  cron.schedule('0 6 * * *', runOverdueScan);

  // Weekly summary every Monday at 07:00
  cron.schedule('0 7 * * 1', runWeeklySummary);

  console.log('[cron] Scheduled background jobs (overdue scan + weekly summary).');
};