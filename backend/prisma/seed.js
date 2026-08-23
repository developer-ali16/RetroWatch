import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing database...');
  await prisma.complaintStatusHistory.deleteMany({});
  await prisma.complaintResponse.deleteMany({});
  await prisma.complaint.deleteMany({});
  await prisma.restaurant.deleteMany({});
  await prisma.user.deleteMany({});

  console.log('Creating users...');
  const salt = await bcrypt.genSalt(10);
  const userPassword = await bcrypt.hash('password123', salt);
  const adminPassword = await bcrypt.hash('admin123', salt);

  // Complainants (users)
  const user1 = await prisma.user.create({
    data: {
      name: 'John Doe',
      email: 'john@example.com',
      password_hash: userPassword,
      role: 'user',
    },
  });

  const user2 = await prisma.user.create({
    data: {
      name: 'Jane Smith',
      email: 'jane@example.com',
      password_hash: userPassword,
      role: 'user',
    },
  });

  // Restaurant Owners
  const owner1 = await prisma.user.create({
    data: {
      name: 'Alice Owner',
      email: 'alice@example.com',
      password_hash: userPassword,
      role: 'restaurant',
    },
  });

  const owner2 = await prisma.user.create({
    data: {
      name: 'Bob Owner',
      email: 'bob@example.com',
      password_hash: userPassword,
      role: 'restaurant',
    },
  });

  // Admin
  const admin = await prisma.user.create({
    data: {
      name: 'Inspector Smith',
      email: 'admin@example.com',
      password_hash: adminPassword,
      role: 'admin',
    },
  });

  console.log('Creating restaurants...');
  const r1 = await prisma.restaurant.create({
    data: {
      name: 'Gourmet Bistro',
      address: '123 Foodie Lane',
      owner_id: owner1.id,
      verified: true,
      current_rating: 'A',
    },
  });

  const r2 = await prisma.restaurant.create({
    data: {
      name: 'Spicy Tacos',
      address: '456 Salsa Blvd',
      owner_id: owner1.id,
      verified: true,
      current_rating: 'B',
    },
  });

  const r3 = await prisma.restaurant.create({
    data: {
      name: 'Bella Italia',
      address: '789 Pasta Way',
      owner_id: owner2.id,
      verified: false,
      current_rating: 'N/A',
    },
  });

  console.log('Seeding finished successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
