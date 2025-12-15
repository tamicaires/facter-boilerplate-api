import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const permissions = [
  // User
  { action: 'create', subject: 'User' },
  { action: 'read', subject: 'User' },
  { action: 'update', subject: 'User' },
  { action: 'delete', subject: 'User' },
  // Company
  { action: 'read', subject: 'Company' },
  { action: 'update', subject: 'Company' },
  // Membership
  { action: 'create', subject: 'Membership' },
  { action: 'read', subject: 'Membership' },
  { action: 'update', subject: 'Membership' },
  { action: 'delete', subject: 'Membership' },
  // Role
  { action: 'create', subject: 'Role' },
  { action: 'read', subject: 'Role' },
  { action: 'update', subject: 'Role' },
  { action: 'delete', subject: 'Role' },
  // All (super admin)
  { action: 'manage', subject: 'all' },
];

async function main() {
  console.log('Seeding permissions...');

  for (const perm of permissions) {
    await prisma.permission.upsert({
      where: {
        action_subject: {
          action: perm.action,
          subject: perm.subject,
        },
      },
      update: {},
      create: {
        action: perm.action,
        subject: perm.subject,
        description: `${perm.action} ${perm.subject}`,
      },
    });
  }

  console.log(`Seeded ${permissions.length} permissions`);
  console.log('Seed completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
