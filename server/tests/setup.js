import dotenv from 'dotenv';

dotenv.config();

process.env.NODE_ENV = 'test';
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.includes('test')) {
  throw new Error('SAFETY GUARD: Refusing to run tests against a non-test database!');
}
