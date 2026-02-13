import { Role } from '../src/models/role';

export async function seedRoles(): Promise<void> {
  try {
    console.log('Seeding roles...');

    // Define the roles to insert
    const roles = [{ title: 'admin' }, { title: 'customer' }, { title: 'consultant' }];

    // Check if roles already exist to avoid duplicates
    for (const role of roles) {
      const existingRole = await Role.findOne({ where: { title: role.title } });
      if (!existingRole) {
        await Role.create(role);
        console.log(`Role '${role.title}' has been created.✨`);
      }
    }

    console.log('Roles seeded successfully.✅');
  } catch (error) {
    console.error('Error seeding roles:', error);
  }
}
