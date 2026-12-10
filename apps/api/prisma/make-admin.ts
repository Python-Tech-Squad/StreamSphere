/** Usage: npx ts-node prisma/make-admin.ts user@example.com */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const email = process.argv[2];
if (!email) throw new Error('Pass an email');
new PrismaClient().user
  .update({ where: { email: email.toLowerCase() }, data: { role: 'ADMIN' } })
  .then((u) => console.log(`${u.email} is now ADMIN`));
