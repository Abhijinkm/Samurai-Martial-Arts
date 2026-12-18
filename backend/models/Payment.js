import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    studentId: {
      type: String,
      required: true,
      trim: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    feePaymentType: {
      type: String,
      enum: [
        'Monthly Package',
        '1 Month Package',
        '3 Month Package',
        '6 Month Package',
        '1 Year Package',
        'Attendance Count Package',
      ],
      required: true,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0, 'Amount cannot be negative'],
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'Card', 'Bank Transfer', 'Online Transfer'],
      default: 'Cash',
    },
    billingMonth: {
      type: String,
      default: '',
    },
    nextDueDate: {
      type: Date,
      default: null,
    },
    attendedClassesCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    pricePerClass: {
      type: Number,
      default: 0,
      min: 0,
    },
    attendanceIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Attendance',
      },
    ],
    periodStart: {
      type: Date,
      default: null,
    },
    periodEnd: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['Paid', 'Pending', 'Unpaid'],
      default: 'Paid',
    },
    unpaidReason: {
      type: String,
      default: '',
      trim: true,
    },
    unpaidAt: {
      type: Date,
      default: null,
    },
    unpaidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { timestamps: true }
);

const Payment = mongoose.model('Payment', paymentSchema);
export default Payment;
