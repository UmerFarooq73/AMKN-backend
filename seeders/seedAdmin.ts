import { User } from '../src/models/user';
import { Role } from '../src/models/role';
import bcrypt from 'bcrypt'; // Assuming you are using bcrypt for password hashing

export async function seedAdminUser(): Promise<void> {
  try {
    // Find the admin role
    const adminRole = await Role.findOne({ where: { title: 'admin' } });

    if (!adminRole) {
      console.error('Admin role not found! Please seed roles first.');
      return;
    }

    // Check if the admin user already exists to avoid duplicates
    const existingAdmin = await User.findOne({ where: { userName: 'admin@cnc.com' } });
    const existingAdmin1 = await User.findOne({ where: { userName: 'A@amkn.com.sa' } });
    const existingAdmin2 = await User.findOne({ where: { userName: 'M@amkn.com.sa' } });
    const existingAdmin3 = await User.findOne({ where: { userName: 'K@amkn.com.sa' } });
    const existingAdmin4 = await User.findOne({ where: { userName: 'N@amkn.com.sa' } });
    const existingAdmin5 = await User.findOne({ where: { userName: 'H@amkn.com.sa' } });

    // Create an admin user
    const hashedPassword = await bcrypt.hash('admin123', 10);
    const hashedPassword1 = await bcrypt.hash('QWetry@123', 10);
    const hashedPassword2 = await bcrypt.hash('QWetry@456', 10);
    const hashedPassword3 = await bcrypt.hash('QWetry@789', 10);
    const hashedPassword4 = await bcrypt.hash('QWetry@321', 10);
    const hashedPassword5 = await bcrypt.hash('QWetry@654', 10);

    if (!existingAdmin) {
      await User.create({
        firstName: 'Admin',
        lastName: 'User',
        userName: 'admin@cnc.com',
        password: hashedPassword,
        roleId: adminRole.roleId,
        phoneNumber: '+3333333333',
        lastLogin: new Date(),
        isLogin: false,
        isNotification: true,
        status: true,
      });
    }
    if (!existingAdmin1) {
      await User.create({
        firstName: 'Admin',
        lastName: 'A',
        userName: 'A@amkn.com.sa',
        password: hashedPassword1, // QWetry@123
        roleId: adminRole.roleId,
        phoneNumber: '+3333333311',
        lastLogin: new Date(),
        isLogin: false,
        isNotification: true,
        status: true,
      });
    }

    if (!existingAdmin2) {
      await User.create({
        firstName: 'Admin',
        lastName: 'M',
        userName: 'M@amkn.com.sa',
        password: hashedPassword2, // QWetry@456
        roleId: adminRole.roleId,
        phoneNumber: '+3333333322',
        lastLogin: new Date(),
        isLogin: false,
        isNotification: true,
        status: true,
      });
    }

    if (!existingAdmin3) {
      await User.create({
        firstName: 'Admin',
        lastName: 'K',
        userName: 'K@amkn.com.sa',
        password: hashedPassword3, // QWetry@789
        roleId: adminRole.roleId,
        phoneNumber: '+3333333333',
        lastLogin: new Date(),
        isLogin: false,
        isNotification: true,
        status: true,
      });
    }

    if (!existingAdmin4) {
      await User.create({
        firstName: 'Admin',
        lastName: 'N',
        userName: 'N@amkn.com.sa',
        password: hashedPassword4, // QWetry@321
        roleId: adminRole.roleId,
        phoneNumber: '+3333333344',
        lastLogin: new Date(),
        isLogin: false,
        isNotification: true,
        status: true,
      });
    }
    if (!existingAdmin5) {
      await User.create({
        firstName: 'Admin',
        lastName: 'H',
        userName: 'H@amkn.com.sa',
        password: hashedPassword5, // QWetry@654
        roleId: adminRole.roleId,
        phoneNumber: '+3333333355',
        lastLogin: new Date(),
        isLogin: false,
        isNotification: true,
        status: true,
      });
    }

    console.log('Admin user has been created.✨');
  } catch (error) {
    console.error('Error seeding admin user:', error);
  }
// Call the seeder function
// seedAdminUser()
//   .then(() => console.log('Seeder finished.'))
//   .catch(err => console.error('Seeder failed:', err));

}
