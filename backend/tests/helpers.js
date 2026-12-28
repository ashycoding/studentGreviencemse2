const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { resetConfigCache } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const createApp = require('../app');
const Department = require('../models/Department');
const Category = require('../models/Category');
const User = require('../models/User');
const {
  ROLES,
  DEFAULT_DEPARTMENTS,
  DEFAULT_CATEGORIES,
} = require('../config/constants');

let mongoServer;
let app;

const setupTestEnv = async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-key-that-is-at-least-32-chars-long!!';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.BCRYPT_SALT_ROUNDS = '4';
  process.env.LOG_LEVEL = 'silent';
  process.env.DISABLE_RATE_LIMIT = 'true';
  process.env.CLIENT_URL = 'http://localhost:5173';
  process.env.MAX_REOPEN_COUNT = '2';
  resetConfigCache();

  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  app = createApp();
  return app;
};

const teardownTestEnv = async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
};

const clearDatabase = async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
};

const seedCatalogAndUsers = async () => {
  const deptByCode = {};
  for (const dept of DEFAULT_DEPARTMENTS) {
    const doc = await Department.create(dept);
    deptByCode[doc.code] = doc;
  }

  for (const cat of DEFAULT_CATEGORIES) {
    await Category.create({
      name: cat.name,
      description: cat.description,
      defaultDepartment: deptByCode[cat.departmentCode]._id,
      isActive: true,
    });
  }

  const hash = await bcrypt.hash('StrongPass123!', 4);

  const admin = await User.create({
    name: 'Test Admin',
    email: 'admin@test.edu',
    password: hash,
    role: ROLES.ADMIN,
  });

  const acadOfficer = await User.create({
    name: 'Academic Officer',
    email: 'acad.officer@test.edu',
    password: hash,
    role: ROLES.DEPARTMENT_OFFICER,
    department: deptByCode.ACAD._id,
  });

  const hostelOfficer = await User.create({
    name: 'Hostel Officer',
    email: 'hostel.officer@test.edu',
    password: hash,
    role: ROLES.DEPARTMENT_OFFICER,
    department: deptByCode.HOST._id,
  });

  const studentA = await User.create({
    name: 'Alice Student',
    email: 'alice@test.edu',
    password: hash,
    role: ROLES.STUDENT,
    studentId: 'STU-001',
  });

  const studentB = await User.create({
    name: 'Bob Student',
    email: 'bob@test.edu',
    password: hash,
    role: ROLES.STUDENT,
    studentId: 'STU-002',
  });

  return { deptByCode, admin, acadOfficer, hostelOfficer, studentA, studentB };
};

module.exports = {
  setupTestEnv,
  teardownTestEnv,
  clearDatabase,
  seedCatalogAndUsers,
};
