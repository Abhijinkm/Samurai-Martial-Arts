import dotenv from 'dotenv';
import connectDB from '../config/db.js';
import Admin from '../models/Admin.js';

dotenv.config();

export const ensureDefaultAdmin = async () => {
  const count = await Admin.countDocuments();
  if (count > 0) return null;

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'Admin';

  if (!email || !password) {
    console.warn('Skipping initial admin seed: ADMIN_EMAIL and ADMIN_PASSWORD must be set in environment variables.');
    return null;
  }

  const admin = await Admin.create({
    name,
    email,
    password,
    role: 'superadmin',
    dojoLocation: 'Abu Dhabi, UAE',
  });

  console.log(`Initial admin provisioned: ${admin.email}`);
  return admin;
};

// Allow standalone CLI execution: npm run seed
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seedAdmin.js');
if (isDirectRun) {
  (async () => {
    try {
      await connectDB();
      const created = await ensureDefaultAdmin();
      if (!created) {
        console.log('Admin account already exists. Skipping seed.');
      }
      process.exit(0);
    } catch (err) {
      console.error('Seed failed:', err.message);
      process.exit(1);
    }
  })();
}
