import express from 'express';
import {
  getDailyAttendanceReport,
  getMonthlyAttendanceReport,
  getMonthlyFeeCollectionReport,
  getPendingPaymentReport,
} from '../controllers/reportController.js';
import {
  copyPreviousMonthSalaries,
  createAccountEntry,
  createStaffSalaryRow,
  deleteAccountEntry,
  deleteStaffSalaryRow,
  getAccountLedger,
  getStaffSalarySheet,
  updateAccountEntry,
  updateStaffSalaryRow,
} from '../controllers/salaryLedgerController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/attendance/daily', getDailyAttendanceReport);
router.get('/attendance/monthly', getMonthlyAttendanceReport);
router.get('/fees/monthly', getMonthlyFeeCollectionReport);
router.get('/fees/pending', getPendingPaymentReport);

// Staff Salary Sheet
router.get('/staff-salary', getStaffSalarySheet);
router.post('/staff-salary', createStaffSalaryRow);
router.post('/staff-salary/copy-previous', copyPreviousMonthSalaries);
router.put('/staff-salary/:id', updateStaffSalaryRow);
router.delete('/staff-salary/:id', deleteStaffSalaryRow);

// Expenses & Separate Petty Cash Ledger
router.get('/ledger', getAccountLedger);
router.post('/ledger', createAccountEntry);
router.put('/ledger/:id', updateAccountEntry);
router.delete('/ledger/:id', deleteAccountEntry);

export default router;
