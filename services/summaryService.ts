import Customer from '../models/Customer.js';
import Transaction from '../models/Transactions.js';
import mongoose from 'mongoose';

export interface WeeklySummary {
  merchantId: mongoose.Types.ObjectId | string;
  weekStart: Date;
  weekEnd: Date;
  /** Total amount of credit (debt) issued to customers in the window. */
  totalCreditsGiven: number;
  /** Number of credit transactions in the window. */
  creditsCount: number;
  /** Total cash amount of repayments collected in the window. */
  totalPaymentsReceived: number;
  /** Number of distinct customers who made a repayment in the window. */
  payingCustomersCount: number;
  /** Number of repayment transactions in the window. */
  paymentsCount: number;
  /** Customers created for this merchant within the window. */
  newCustomersCount: number;
  /** Sum of all credit transaction amounts whose paymentDueDate has passed (as of `now`). */
  totalOverdueAmount: number;
  /** Total outstanding debt across every customer of this merchant (sum of totalDebtBalance). */
  totalDebtBalance: number;
}

/**
 * Compute the full weekly summary for a single merchant.
 *
 * Every figure is derived from efficient MongoDB aggregations run in parallel,
 * so a single call costs just a handful of round trips regardless of volume.
 *
 * @param merchantId The merchant to summarise.
 * @param weekStart  Inclusive start of the window.
 * @param weekEnd    Inclusive end of the window (defaults to now).
 */
export const computeMerchantWeeklySummary = async (
  merchantId: mongoose.Types.ObjectId | string,
  weekStart: Date,
  weekEnd: Date = new Date()
): Promise<WeeklySummary> => {
  const merchantObjectId = new mongoose.Types.ObjectId(String(merchantId));
  const now = new Date();

  // 1) Credits issued in the window (total + count)
  const creditsAgg = Transaction.aggregate<{
    total?: number;
    count?: number;
  }>([
    {
      $match: {
        merchantId: merchantObjectId,
        type: 'credit',
        transactionDate: { $gte: weekStart, $lte: weekEnd },
      },
    },
    { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);

  // 2) Repayments collected in the window (total, count, distinct paying customers)
  const paymentsAgg = Transaction.aggregate<{
    total?: number;
    count?: number;
    customers?: unknown[];
  }>([
    {
      $match: {
        merchantId: merchantObjectId,
        type: 'repayment',
        transactionDate: { $gte: weekStart, $lte: weekEnd },
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$amount' },
        count: { $sum: 1 },
        customers: { $addToSet: '$customerId' },
      },
    },
  ]);

  // 3) New customers added in the window
  const newCustomersCountPromise = Customer.countDocuments({
    merchantId: merchantObjectId,
    createdAt: { $gte: weekStart, $lte: weekEnd },
  });

  // 4) Overdue amount: sum of credit amounts whose paymentDueDate has already lapsed
  const overdueAgg = Transaction.aggregate<{ total?: number }>([
    {
      $match: {
        merchantId: merchantObjectId,
        type: 'credit',
        paymentDueDate: { $lt: now },
      },
    },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);

  // 5) Total outstanding debt across every customer of this merchant
  const debtAgg = Customer.aggregate<{ total?: number }>([
    { $match: { merchantId: merchantObjectId } },
    { $group: { _id: null, total: { $sum: '$totalDebtBalance' } } },
  ]);

  const [credits, payments, newCustomersCount, overdue, debt] = await Promise.all([
    creditsAgg,
    paymentsAgg,
    newCustomersCountPromise,
    overdueAgg,
    debtAgg,
  ]);

  return {
    merchantId,
    weekStart,
    weekEnd,
    totalCreditsGiven: credits[0]?.total ?? 0,
    creditsCount: credits[0]?.count ?? 0,
    totalPaymentsReceived: payments[0]?.total ?? 0,
    payingCustomersCount: payments[0]?.customers?.length ?? 0,
    paymentsCount: payments[0]?.count ?? 0,
    newCustomersCount,
    totalOverdueAmount: overdue[0]?.total ?? 0,
    totalDebtBalance: debt[0]?.total ?? 0,
  };
};

/**
 * Build a human-readable summary message for a merchant notification.
 * Matches the tone/number-formatting used by the rest of the notification system.
 */
export const buildWeeklySummaryMessage = (summary: WeeklySummary): string => {
  const naira = (value: number) => `₦${value.toLocaleString('en-NG')}`;

  return [
    `Last week: ${summary.creditsCount} credit(s) worth ${naira(summary.totalCreditsGiven)},`,
    `${summary.paymentsCount} repayment(s) worth ${naira(summary.totalPaymentsReceived)}`,
    `from ${summary.payingCustomersCount} customer(s),`,
    `${summary.newCustomersCount} new customer(s),`,
    `${naira(summary.totalOverdueAmount)} overdue,`,
    `${naira(summary.totalDebtBalance)} total outstanding.`,
  ].join(' ');
};