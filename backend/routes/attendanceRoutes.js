import express from 'express';
import { body } from 'express-validator';
import {
  deleteAttendance,
  getDailyAttendance,
  getMonthlyAttendance,
  getStudentAttendanceHistory,
  markAttendance,
  markBulkAttendance,
  updateAttendance,
} from '../controllers/attendanceController.js';
import { protect } from '../middleware/authMiddleware.js';
import { handleValidation } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/daily', getDailyAttendance);
router.get('/monthly', getMonthlyAttendance);
router.get('/student/:studentId', getStudentAttendanceHistory);

router.post(
  '/',
  [
    body('studentId').notEmpty().withMessage('Student ID is required.'),
    body('status')
      .isIn(['Present', 'Absent'])
      .withMessage('Status must be Present or Absent.'),
    handleValidation,
  ],
  markAttendance
);

router.post(
  '/bulk',
  [
    body('entries').isArray({ min: 1 }).withMessage('Attendance entries array is required.'),
    body('entries.*.studentId').notEmpty().withMessage('Each entry requires a studentId.'),
    body('entries.*.status')
      .isIn(['Present', 'Absent'])
      .withMessage('Each entry status must be Present or Absent.'),
    handleValidation,
  ],
  markBulkAttendance
);

router.put(
  '/:id',
  [
    body('status')
      .optional()
      .isIn(['Present', 'Absent'])
      .withMessage('Status must be Present or Absent.'),
    body('date').optional().isString().withMessage('Date must be a valid date string.'),
    handleValidation,
  ],
  updateAttendance
);

router.delete('/:id', deleteAttendance);

export default router;
