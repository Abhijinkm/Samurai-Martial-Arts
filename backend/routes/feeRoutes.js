import express from 'express';
import { body } from 'express-validator';
import {
  collectPayment,
  getFeeOverview,
  getPayments,
  getPendingFees,
  getReceiptById,
  getStudentUnbilledClasses,
} from '../controllers/feeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { handleValidation } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/overview', getFeeOverview);
router.get('/pending', getPendingFees);
router.get('/payments', getPayments);
router.get('/unbilled/:studentId', getStudentUnbilledClasses);
router.get('/receipt/:id', getReceiptById);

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
