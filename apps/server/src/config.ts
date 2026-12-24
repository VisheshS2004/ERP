import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const isProd = process.env.NODE_ENV === 'production';
const envJwtSecret = process.env.JWT_SECRET;

if (isProd && (!envJwtSecret || envJwtSecret === 'erp_super_secret_jwt_key_987654321')) {
  console.warn(
    '[SECURITY WARNING] Running in production with a default or missing JWT_SECRET! Set JWT_SECRET in .env for security.'
  );
}

const defaultOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5001',
  'http://127.0.0.1:5001',
];

export const config = {
  port: parseInt(process.env.PORT || '5001', 10),
  jwtSecret: envJwtSecret || 'erp_super_secret_jwt_key_987654321',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/erp_local?schema=public',
  cloudDatabaseUrl: process.env.CLOUD_DATABASE_URL || '',
  syncIntervalMs: parseInt(process.env.SYNC_INTERVAL_MS || '15000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  allowedOrigins: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : defaultOrigins,
};
