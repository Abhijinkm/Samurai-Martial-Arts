import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Payment from '../models/Payment.js';
import {
  MARTIAL_ARTS_STYLES,
  BATCHES,
  FEE_PAYMENT_TYPES,
  PAYMENT_METHODS,
  SUBSCRIPTION_PACKAGES,
  getPackageDefaultFee,
} from '../config/constants.js';
import {
  addMonths,
  generateStudentId,
  previewNextStudentId,
  syncExpiredMonthlyFees,
} from '../utils/helpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const removeUploadedFile = (relativePath) => {
  if (!relativePath || !relativePath.startsWith('/uploads/')) return;
  const fullPath = path.join(__dirname, '..', relativePath);
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
};

/**
 * GET /api/students/meta
 */
export const getStudentMeta = async (req, res) => {
  const nextStudentId = await previewNextStudentId();
  res.json({
    success: true,
    data: {
      nextStudentId,
      martialArtsStyles: MARTIAL_ARTS_STYLES,
      batches: BATCHES,
      feePaymentTypes: FEE_PAYMENT_TYPES,
      subscriptionPackages: SUBSCRIPTION_PACKAGES,
      paymentMethods: PAYMENT_METHODS,
    },
  });
};

/**
 * GET /api/students/next-id
 */
export const getNextStudentId = async (req, res, next) => {
  try {
    const nextStudentId = await previewNextStudentId();
    res.json({ success: true, studentId: nextStudentId });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/students
 */
export const createStudent = async (req, res, next) => {
  try {
    const {
      studentName,
      dateOfBirth,
      gender,
      phoneNumber,
      parentContactNumber,
      address,
      joiningDate,
      martialArtsStyle,
      batch,
      monthlyFee,
      pricePerClass,
      feePaymentType,
      reminderMode,
      reminderClassCount,
      reminderDaysBefore,
      status,
    } = req.body;

    const studentId = await generateStudentId();
    const profilePhoto = req.file ? `/uploads/students/${req.file.filename}` : '';

    const joinDt = joiningDate ? new Date(joiningDate) : new Date();
    const defaultPkgFee = getPackageDefaultFee(feePaymentType);
    const parsedMonthlyFee =
      monthlyFee !== undefined && monthlyFee !== ''
        ? Number(monthlyFee)
        : defaultPkgFee || 0;
    const parsedPricePerClass = Number(pricePerClass || 0);

    const student = await Student.create({
      studentId,
      studentName,
      profilePhoto,
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
      gender,
      phoneNumber,
      parentContactNumber: parentContactNumber || '',
      address: address || '',
      joiningDate: joinDt,
      martialArtsStyle,
      batch: batch || '',
      monthlyFee: parsedMonthlyFee,
      pricePerClass:
        feePaymentType === 'Attendance Count Package'
          ? parsedPricePerClass || parsedMonthlyFee
          : parsedPricePerClass,
      feePaymentType,
      reminderMode: reminderMode || 'both',
      reminderClassCount:
        reminderClassCount !== undefined && reminderClassCount !== ''
          ? Number(reminderClassCount)
          : 8,
      reminderDaysBefore:
        reminderDaysBefore !== undefined && reminderDaysBefore !== ''
          ? Number(reminderDaysBefore)
          : 5,
      status: status || 'Active',
      feeStatus: 'Pending',
      nextDueDate:
        feePaymentType === 'Attendance Count Package' ? addMonths(joinDt, 1) : joinDt,
    });

    res.status(201).json({
      success: true,
      message: `Student ${student.studentName} (${student.studentId}) admitted successfully.`,
      student,
    });
  } catch (error) {
    if (req.file) {
      removeUploadedFile(`/uploads/students/${req.file.filename}`);
    }
    next(error);
  }
};

/**
 * GET /api/students
 */
export const getStudents = async (req, res, next) => {
  try {
    await syncExpiredMonthlyFees();

    const { search, batch, martialArtsStyle, feePaymentType, status, feeStatus } = req.query;
    const filter = {};

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { studentName: regex },
        { studentId: regex },
        { phoneNumber: regex },
        { parentContactNumber: regex },
      ];
    }
    if (batch) filter.batch = batch;
    if (martialArtsStyle) filter.martialArtsStyle = martialArtsStyle;
    if (feePaymentType) filter.feePaymentType = feePaymentType;
    if (status) filter.status = status;
    if (feeStatus) filter.feeStatus = feeStatus;

    const students = await Student.find(filter).sort({ createdAt: -1 }).lean();

    // Attach unbilled present count for all students (used for count-based reminders & Attendance Count billing)
    const allStudentIds = students.map((s) => s._id);

    let unbilledMap = {};
    if (allStudentIds.length > 0) {
      const unbilledAgg = await Attendance.aggregate([
        {
          $match: {
            student: { $in: allStudentIds },
            status: 'Present',
            billed: false,
          },
        },
        { $group: { _id: '$student', count: { $sum: 1 } } },
      ]);
      unbilledMap = Object.fromEntries(unbilledAgg.map((item) => [String(item._id), item.count]));
    }

    const enriched = students.map((s) => {
      const unbilledClasses = unbilledMap[String(s._id)] || 0;
      const rate = s.pricePerClass || s.monthlyFee || 0;
      return {
        ...s,
        unbilledClasses,
        unbilledAmount:
          s.feePaymentType === 'Attendance Count Package' ? unbilledClasses * rate : 0,
      };
    });

    res.json({
      success: true,
      count: enriched.length,
      students: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/students/:id
 */
export const getStudentById = async (req, res, next) => {
  try {
    await syncExpiredMonthlyFees();

    const student = await Student.findById(req.params.id).lean();
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
    }

    const [attendanceHistory, paymentHistory, unbilledRecords] = await Promise.all([
      Attendance.find({ student: student._id }).sort({ dateKey: -1 }).limit(120).lean(),
      Payment.find({ student: student._id }).sort({ paymentDate: -1 }).lean(),
      Attendance.find({ student: student._id, status: 'Present', billed: false })
        .sort({ dateKey: 1 })
        .lean(),
    ]);

    const totalPresent = attendanceHistory.filter((a) => a.status === 'Present').length;
    const totalAbsent = attendanceHistory.filter((a) => a.status === 'Absent').length;
    const totalPaid = paymentHistory.reduce((sum, p) => sum + (p.amount || 0), 0);

    res.json({
      success: true,
      student: {
        ...student,
        unbilledClasses: unbilledRecords.length,
        unbilledAmount:
          student.feePaymentType === 'Attendance Count Package'
            ? unbilledRecords.length * (student.pricePerClass || student.monthlyFee || 0)
            : 0,
      },
      summary: {
        totalPresent,
        totalAbsent,
        attendanceRate:
          totalPresent + totalAbsent > 0
            ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100)
            : 0,
        totalPaid,
        unbilledClassesCount: unbilledRecords.length,
      },
      attendanceHistory,
      paymentHistory,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/students/:id
 */
export const updateStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      if (req.file) {
        removeUploadedFile(`/uploads/students/${req.file.filename}`);
      }
      return res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
    }

    const updatableFields = [
      'studentName',
      'dateOfBirth',
      'gender',
      'phoneNumber',
      'parentContactNumber',
      'address',
      'joiningDate',
      'martialArtsStyle',
      'batch',
      'monthlyFee',
      'pricePerClass',
      'feePaymentType',
      'reminderMode',
      'reminderClassCount',
      'reminderDaysBefore',
      'status',
    ];

    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (
          field === 'monthlyFee' ||
          field === 'pricePerClass' ||
          field === 'reminderClassCount' ||
          field === 'reminderDaysBefore'
        ) {
          student[field] = Number(req.body[field]);
        } else if (field === 'dateOfBirth') {
          student[field] = req.body[field] ? new Date(req.body[field]) : null;
        } else if (field === 'joiningDate') {
          student[field] = req.body[field] ? new Date(req.body[field]) : student[field];
        } else {
          student[field] = req.body[field];
        }
      }
    });

    if (req.body.joiningDate !== undefined && !student.lastPaymentDate) {
      student.nextDueDate =
        student.feePaymentType === 'Attendance Count Package'
          ? addMonths(student.joiningDate, 1)
          : student.joiningDate;
    } else if (student.feePaymentType === 'Attendance Count Package' && !student.nextDueDate) {
      student.nextDueDate = addMonths(student.lastPaymentDate || student.joiningDate, 1);
    }

    if (req.file) {
      const oldPhoto = student.profilePhoto;
      student.profilePhoto = `/uploads/students/${req.file.filename}`;
      if (oldPhoto) removeUploadedFile(oldPhoto);
    }

    await student.save();

    res.json({
      success: true,
      message: 'Student profile updated successfully.',
      student,
    });
  } catch (error) {
    if (req.file) {
      removeUploadedFile(`/uploads/students/${req.file.filename}`);
    }
    next(error);
  }
};

/**
 * DELETE /api/students/:id
 */
export const deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
    }

    const photoPath = student.profilePhoto;
    await Promise.all([
      Attendance.deleteMany({ student: student._id }),
      Payment.deleteMany({ student: student._id }),
      Student.deleteOne({ _id: student._id }),
    ]);

    if (photoPath) removeUploadedFile(photoPath);

    res.json({
      success: true,
      message: `Student ${student.studentName} (${student.studentId}) deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};
