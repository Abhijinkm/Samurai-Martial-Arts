import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    studentName: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
      index: true,
    },
    profilePhoto: {
      type: String,
      default: '',
    },
    dateOfBirth: {
      type: Date,
      required: [true, 'Date of birth is required'],
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other'],
      required: [true, 'Gender is required'],
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    parentContactNumber: {
      type: String,
      required: [true, 'Parent contact number is required'],
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    joiningDate: {
      type: Date,
      required: [true, 'Joining date is required'],
      default: Date.now,
    },
    martialArtsStyle: {
      type: String,
      required: [true, 'Martial arts style is required'],
      trim: true,
      index: true,
    },
    batch: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    monthlyFee: {
      type: Number,
      required: [true, 'Monthly fee is required'],
      min: [0, 'Monthly fee cannot be negative'],
    },
    pricePerClass: {
      type: Number,
      default: 0,
      min: [0, 'Price per class cannot be negative'],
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
      required: [true, 'Fee payment type is required'],
      index: true,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
      index: true,
    },
    feeStatus: {
      type: String,
      enum: ['Paid', 'Pending', 'Expired'],
      default: 'Pending',
    },
    lastPaymentDate: {
      type: Date,
      default: null,
    },
    nextDueDate: {
      type: Date,
      default: null,
      index: true,
    },
    reminderMode: {
      type: String,
      enum: ['both', 'count', 'date'],
      default: 'both',
    },
    reminderClassCount: {
      type: Number,
      default: 8,
      min: [1, 'Reminder class count must be at least 1'],
    },
    reminderDaysBefore: {
      type: Number,
      default: 5,
      min: [0, 'Reminder days cannot be negative'],
    },
    lastReminderSentAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const Student = mongoose.model('Student', studentSchema);
export default Student;
