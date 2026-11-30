import { PrismaClient, UserRole, VerificationStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Admin@123', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@findmachenic.com' },
    update: {},
    create: {
      email: 'admin@findmachenic.com',
      phone: '+920000000000',
      fullName: 'FindMachenic Admin',
      passwordHash,
      role: UserRole.ADMIN,
      verification: VerificationStatus.VERIFIED,
    },
  });

  const categories = [
    { name: 'Oil Change', description: 'Engine oil & filter services', icon: 'oil' },
    { name: 'Wash & Detailing', description: 'Car and bike wash packages', icon: 'wash' },
    { name: 'Brake Repair', description: 'Brake pads, discs and fluid', icon: 'brake' },
    { name: 'Tire Service', description: 'Puncture, balancing, replacement', icon: 'tire' },
    { name: 'Battery', description: 'Battery check and replacement', icon: 'battery' },
    { name: 'Engine Repair', description: 'Engine diagnostics and repair', icon: 'engine' },
    { name: 'Tuning', description: 'Bike and car tuning', icon: 'tune' },
    { name: 'General Inspection', description: 'Full vehicle inspection', icon: 'inspect' },
  ];

  for (const cat of categories) {
    await prisma.serviceCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }

  console.log('Seed complete. Admin:', admin.email, '/ Admin@123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
