const bcrypt = require('bcrypt');
const { getConfig } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const Department = require('../models/Department');
const Category = require('../models/Category');
const User = require('../models/User');
const {
  ROLES,
  DEFAULT_DEPARTMENTS,
  DEFAULT_CATEGORIES,
} = require('../config/constants');
const logger = require('../utils/logger');

const seedDatabase = async () => {
  const config = getConfig();
  await connectDB(config.mongodbUri);

  // 1. Seed Departments
  const departmentByCode = {};
  for (const dept of DEFAULT_DEPARTMENTS) {
    const doc = await Department.findOneAndUpdate(
      { code: dept.code },
      { $setOnInsert: dept },
      { returnDocument: 'after', upsert: true }
    );
    departmentByCode[doc.code] = doc;
  }

  // 2. Seed Categories linked to default departments
  for (const cat of DEFAULT_CATEGORIES) {
    const defaultDepartment = departmentByCode[cat.departmentCode]?._id || null;
    await Category.findOneAndUpdate(
      { name: cat.name },
      {
        $setOnInsert: {
          name: cat.name,
          description: cat.description,
          defaultDepartment,
          isActive: true,
        },
      },
      { returnDocument: 'after', upsert: true }
    );
  }

  // 3. Seed default Admin account (if credentials provided or in non-production)
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@university.edu';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || (config.isProd ? null : 'AdminPass123!');

  if (adminPassword) {
    const existingAdmin = await User.findOne({ email: adminEmail.toLowerCase() });
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(adminPassword, config.bcryptSaltRounds);
      await User.create({
        name: 'System Administrator',
        email: adminEmail.toLowerCase(),
        password: hashedPassword,
        role: ROLES.ADMIN,
      });
      logger.info('Seeded admin user', { email: adminEmail.toLowerCase() });
    }
  } else {
    logger.warn('Skipped admin seed in production because SEED_ADMIN_PASSWORD is not set');
  }

  // 4. Seed demo officer & student in non-production environments
  if (!config.isProd) {
    const officerEmail = process.env.SEED_OFFICER_EMAIL || 'officer.acad@university.edu';
    const officerPassword = process.env.SEED_OFFICER_PASSWORD || 'OfficerPass123!';
    const existingOfficer = await User.findOne({ email: officerEmail.toLowerCase() });
    if (!existingOfficer) {
      const hashedPassword = await bcrypt.hash(officerPassword, config.bcryptSaltRounds);
      await User.create({
        name: 'Academic Officer',
        email: officerEmail.toLowerCase(),
        password: hashedPassword,
        role: ROLES.DEPARTMENT_OFFICER,
        department: departmentByCode.ACAD?._id || null,
      });
      logger.info('Seeded department officer user', { email: officerEmail.toLowerCase() });
    }
  }

  logger.info('Seed completed successfully', {
    departments: Object.keys(departmentByCode).length,
    categories: DEFAULT_CATEGORIES.length,
  });
};

seedDatabase()
  .catch((err) => {
    logger.error('Seed failed', { error: err.message });
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
