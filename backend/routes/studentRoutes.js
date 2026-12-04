import express from 'express';
import { body } from 'express-validator';
import {
  createStudent,
  deleteStudent,
  getNextStudentId,
  getStudentById,
  getStudentMeta,
  getStudents,
  updateStudent,
} from '../controllers/studentController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadStudentPhoto } from '../middleware/uploadMiddleware.js';
import { handleValidation } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/meta', getStudentMeta);
router.get('/next-id', getNextStudentId);

router
  .route('/')
  .get(getStudents)
  .post(
    uploadStudentPhoto.single('profilePhoto'),
    [
      body('studentName').trim().notEmpty().withMessage('Student name is required.'),
      body('dateOfBirth').notEmpty().withMessage('Date of birth is required.'),
      body('gender')
        .isIn(['Male', 'Female', 'Other'])
        .withMessage('Gender must be Male, Female, or Other.'),
      body('phoneNumber').trim().notEmpty().withMessage('Phone number is required.'),
      body('parentContactNumber')
        .trim()
        .notEmpty()
        .withMessage('Parent contact number is required.'),
      body('martialArtsStyle')
        .trim()
        .notEmpty()
        .withMessage('Martial arts style is required.'),
      body('monthlyFee')
        .isFloat({ min: 0 })
        .withMessage('Monthly fee must be a valid non-negative number.'),
      body('feePaymentType')
        .isIn([
          'Monthly Package',
          '1 Month Package',
          '3 Month Package',
          '6 Month Package',
          '1 Year Package',
          'Attendance Count Package',
        ])
        .withMessage('Valid fee payment type is required.'),
      handleValidation,
    ],
    createStudent
  );

router
  .route('/:id')
  .get(getStudentById)
  .put(uploadStudentPhoto.single('profilePhoto'), updateStudent)
  .delete(deleteStudent);

export default router;
