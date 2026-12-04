import dotenv from 'dotenv';
import connectDB from './config/db.js';
import app from './app.js';
import { ensureDefaultAdmin } from './utils/seedAdmin.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  await ensureDefaultAdmin();

  app.listen(PORT, () => {
    console.log(`Samurai Academy API running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
};

startServer();
