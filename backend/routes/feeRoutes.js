import express from 'express';
import { body } from 'express-validator';
import {
  collectPayment,
  deletePayment,
  getFeeOverview,
  getFeeReminders,
  getPayments,
  getPendingFees,
  getReceiptById,
  getStudentUnbilledClasses,
  markReminderSent,
  quickRenewMonthlyFee,
} from '../controllers/feeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { handleValidation } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/overview', getFeeOverview);
router.get('/pending', getPendingFees);
router.get('/reminders', getFeeReminders);
router.get('/payments', getPayments);
router.delete('/payments/:id', deletePayment);
router.get('/unbilled/:studentId', getStudentUnbilledClasses);
router.get('/receipt/:id', getReceiptById);

router.post('/reminders/:studentId/mark-sent', markReminderSent);
router.post('/quick-renew/:studentId', quickRenewMonthlyFee);

router.post(
  '/collect',
  [
    body('studentId').notEmpty().withMessage('Student is required.'),
    body('paymentMethod')
      .optional()
      .isIn(['Cash', 'Card', 'Bank Transfer', 'Online Transfer'])
      .withMessage('Invalid payment method.'),
    handleValidation,
  ],
  collectPayment
);

export default router;
