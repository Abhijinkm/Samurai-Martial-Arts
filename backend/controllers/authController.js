import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';

const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

/**
 * POST /api/auth/login
 * Authenticate admin and return JWT.
 */
export const loginAdmin = async (req, res, next) => {
  try {
    const { email, username, password } = req.body;
    const identifier = (username || email || '').toLowerCase().trim();

    const admin = await Admin.findOne({ email: identifier }).select('+password');
    if (!admin || !(await admin.matchPassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.',
      });
    }

    const token = signToken(admin._id);
    res.json({
      success: true,
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        dojoLocation: admin.dojoLocation,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/register
 * Allows initial setup if no admin exists, or creation by an authenticated admin.
 */
export const registerAdmin = async (req, res, next) => {
  try {
    const existingCount = await Admin.countDocuments();
    if (existingCount > 0 && !req.admin) {
      return res.status(403).json({
        success: false,
        message: 'Admin registration is restricted. Please sign in as an administrator.',
      });
    }

    const { name, email, password, dojoLocation } = req.body;
    const duplicate = await Admin.findOne({ email: email.toLowerCase().trim() });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'An admin account with this email already exists.',
      });
    }

    const admin = await Admin.create({
      name,
      email,
      password,
      role: existingCount === 0 ? 'superadmin' : 'admin',
      dojoLocation: dojoLocation || 'Abu Dhabi, UAE',
    });

    const token = signToken(admin._id);
    res.status(201).json({
      success: true,
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        dojoLocation: admin.dojoLocation,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 * Get logged-in admin profile.
 */
export const getMe = async (req, res) => {
  res.json({
    success: true,
    admin: {
      id: req.admin._id,
      name: req.admin.name,
      email: req.admin.email,
      role: req.admin.role,
      dojoLocation: req.admin.dojoLocation,
    },
  });
};

/**
 * PUT /api/auth/password
 * Update logged-in admin password.
 */
export const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const admin = await Admin.findById(req.admin._id).select('+password');

    if (!(await admin.matchPassword(currentPassword))) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    admin.password = newPassword;
    await admin.save();

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};
