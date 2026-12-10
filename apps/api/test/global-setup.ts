import { execSync } from 'child_process';
import 'dotenv/config';

/** Applies migrations to the test database before integration tests. */
export default function () {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });
}
