require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

function requirePassword(name) {
  const value = process.env[name];
  if (!value || value.length < 8 || value.startsWith('CHANGE_ME')) {
    throw new Error(`${name} must be set (min 8 chars, not the placeholder).`);
  }
  return value;
}

async function main() {
  const accounts = [
    { email: 'admin@shopsphere.local', name: 'Admin User', role: 'ADMIN', password: requirePassword('SEED_ADMIN_PASSWORD') },
    { email: 'customer@shopsphere.local', name: 'Demo Customer', role: 'CUSTOMER', password: requirePassword('SEED_CUSTOMER_PASSWORD') },
  ];
  for (const a of accounts) {
    const passwordHash = await bcrypt.hash(a.password, 10);
    await prisma.user.upsert({
      where: { email: a.email },
      update: {},
      create: { email: a.email, name: a.name, role: a.role, passwordHash },
    });
  }
  console.log(`Seeded ${accounts.length} users.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
