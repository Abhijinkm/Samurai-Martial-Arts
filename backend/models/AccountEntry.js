import mongoose from 'mongoose';

const accountEntrySchema = new mongoose.Schema(
  {
    entryType: {
      type: String,
      enum: ['Income', 'Expense', 'Cleaning & Maintenance', 'Petty Cash', 'Petty Cash Opening'],
      required: true,
      index: true,
    },
    dateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be YYYY-MM-DD'],
      index: true,
    },
    month: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}$/, 'month must be YYYY-MM'],
      index: true,
    },
    voucherNo: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    subType: {
      type: String,
      default: '',
      trim: true,
    },
    partyName: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      default: 'Completed',
      trim: true,
    },
    nextDueDate: {
      type: String,
      default: '',
      trim: true,
    },
    cashIn: {
      type: Number,
      default: 0,
      min: [0, 'Cash In cannot be negative'],
    },
    amount: {
      type: Number,
      default: 0,
      min: [0, 'Amount cannot be negative'],
    },
    paymentSource: {
      type: String,
      default: 'Main Cash',
      trim: true,
    },
  },
  { timestamps: true }
);

const AccountEntry = mongoose.model('AccountEntry', accountEntrySchema);
export default AccountEntry;
