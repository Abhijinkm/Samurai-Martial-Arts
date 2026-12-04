import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { MongoMemoryServer } from 'mongodb-memory-server';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, '.data', 'mongo');

if (!fs.existsSync(dbPath)) {
  fs.mkdirSync(dbPath, { recursive: true });
}

const mongod = await MongoMemoryServer.create({
  binary: { version: '7.0.14' },
  instance: {
    dbPath,
    storageEngine: 'wiredTiger',
  },
});

process.env.MONGO_URI = mongod.getUri('samurai_academy');
console.log(`Local persistent MongoDB 7.0.14 started at ${process.env.MONGO_URI}`);

const shutdown = async () => {
  await mongod.stop();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await import('./server.js');
