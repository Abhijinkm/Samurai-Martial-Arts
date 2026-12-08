import mongoose from 'mongoose';

const staffSalarySchema = new mongoose.Schema(
  {
    month: {
      type: String,
      required: [true, 'Month (YYYY-MM) is required'],
      match: [/^\d{4}-\d{2}$/, 'Month must be YYYY-MM'],
      index: true,
    },
    staffName: {
      type: String,
      required: [true, 'Staff name is required'],
      trim: true,
    },
    role: {
      type: String,
      default: 'Coach / Instructor',
      trim: true,
    },
    monthlySalary: {
      type: Number,
      required: [true, 'Monthly salary is required'],
      min: [0, 'Monthly salary cannot be negative'],
    },
    advances: {
      type: Number,
      default: 0,
      min: [0, 'Advances cannot be negative'],
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: [0, 'Paid amount cannot be negative'],
    },
    pendingSalary: {
      type: Number,
      default: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'Bank Transfer', 'Card', 'Cheque'],
      default: 'Cash',
    },
    paymentDate: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['Paid', 'Partial', 'Pending'],
      default: 'Pending',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

staffSalarySchema.pre('save', function (next) {
  const monthly = Number(this.monthlySalary || 0);
  const adv = Number(this.advances || 0);
  const paid = Number(this.paidAmount || 0);
  const pending = Math.max(0, monthly - adv - paid);

  this.pendingSalary = pending;
  if (pending <= 0) {
    this.status = 'Paid';
  } else if (paid > 0 || adv > 0) {
    this.status = 'Partial';
  } else {
    this.status = 'Pending';
  }
  next();
});

const StaffSalary = mongoose.model('StaffSalary', staffSalarySchema);
export default StaffSalary;
