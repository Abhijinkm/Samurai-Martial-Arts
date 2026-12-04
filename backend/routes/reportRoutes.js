import express from 'express';
import {
  getDailyAttendanceReport,
  getMonthlyAttendanceReport,
  getMonthlyFeeCollectionReport,
  getPendingPaymentReport,
} from '../controllers/reportController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/attendance/daily', getDailyAttendanceReport);
router.get('/attendance/monthly', getMonthlyAttendanceReport);
router.get('/fees/monthly', getMonthlyFeeCollectionReport);
router.get('/fees/pending', getPendingPaymentReport);

export default router;
