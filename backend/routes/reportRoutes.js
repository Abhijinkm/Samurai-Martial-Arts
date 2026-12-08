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
  getAccountsWorkbookData,
  getStaffSalarySheet,
  updateAccountEntry,
  updateStaffSalaryRow,
  upsertPettyCashOpening,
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

// Expenses, Cleaning & Maintenance, Income & Separate Petty Cash Ledger
router.get('/workbook', getAccountsWorkbookData);
router.get('/ledger', getAccountLedger);
router.post('/ledger', createAccountEntry);
router.post('/ledger/petty-opening', upsertPettyCashOpening);
router.put('/ledger/:id', updateAccountEntry);
router.delete('/ledger/:id', deleteAccountEntry);

export default router;
