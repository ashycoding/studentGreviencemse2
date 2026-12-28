const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const {
  setupTestEnv,
  teardownTestEnv,
  clearDatabase,
  seedCatalogAndUsers,
} = require('./helpers');

let app;

before(async () => {
  app = await setupTestEnv();
});

after(async () => {
  await teardownTestEnv();
});

beforeEach(async () => {
  await clearDatabase();
});

describe('Health & Security Basics', () => {
  it('returns healthy status with DB connection and security headers', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.database, 'connected');
    assert.ok(res.headers['x-content-type-options']);
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.ok(res.headers['x-request-id']);
  });

  it('rejects disallowed CORS origins with 403', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://malicious.example.com');
    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, 'CORS_FORBIDDEN');
  });

  it('returns 404 JSON envelope for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, 'NOT_FOUND');
  });
});

describe('Authentication & Profile', () => {
  it('registers a student, hashes password, and never exposes password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Jane Doe',
      email: '  Jane.Doe@University.EDU ',
      password: 'Password123',
      studentId: 'CS-2026-01',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'jane.doe@university.edu');
    assert.equal(res.body.data.user.role, 'student');
    assert.equal(res.body.data.user.password, undefined);
    assert.ok(res.body.data.token);

    const dbUser = await User.findById(res.body.data.user._id).select('+password');
    assert.notEqual(dbUser.password, 'Password123');
    assert.ok(dbUser.password.startsWith('$2'));
  });

  it('rejects mass assignment of role during registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@university.edu',
      password: 'Password123',
      role: 'admin',
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'VALIDATION_ERROR');
  });

  it('rejects weak passwords and duplicate emails', async () => {
    const weak = await request(app).post('/api/auth/register').send({
      name: 'Weak Pass',
      email: 'weak@university.edu',
      password: '123',
    });
    assert.equal(weak.status, 400);
    assert.equal(weak.body.code, 'VALIDATION_ERROR');

    await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'dup@university.edu',
      password: 'Password123',
    });
    const dup = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'DUP@university.edu',
      password: 'Password123',
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.code, 'EMAIL_TAKEN');
  });

  it('logs in with valid credentials and rejects wrong password or deactivated account', async () => {
    const { studentA } = await seedCatalogAndUsers();

    const ok = await request(app).post('/api/auth/login').send({
      email: 'ALICE@test.edu',
      password: 'StrongPass123!',
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.user.password, undefined);
    assert.ok(ok.body.data.token);

    const bad = await request(app).post('/api/auth/login').send({
      email: 'alice@test.edu',
      password: 'WrongPassword1',
    });
    assert.equal(bad.status, 401);
    assert.equal(bad.body.code, 'INVALID_CREDENTIALS');

    studentA.isActive = false;
    await studentA.save();

    const inactive = await request(app).post('/api/auth/login').send({
      email: 'alice@test.edu',
      password: 'StrongPass123!',
    });
    assert.equal(inactive.status, 403);
    assert.equal(inactive.body.code, 'ACCOUNT_DEACTIVATED');
  });

  it('handles missing, malformed, expired, and deleted-user Bearer tokens cleanly', async () => {
    const noToken = await request(app).get('/api/auth/me');
    assert.equal(noToken.status, 401);
    assert.equal(noToken.body.code, 'NO_TOKEN');

    const bareBearer = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer');
    assert.equal(bareBearer.status, 401);
    assert.equal(bareBearer.body.code, 'NO_TOKEN');

    const badPrefix = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'BearerXYZ 123');
    assert.equal(badPrefix.status, 401);

    const expiredToken = jwt.sign(
      { id: '507f1f77bcf86cd799439011', role: 'student' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    assert.equal(expiredRes.status, 401);
    assert.equal(expiredRes.body.code, 'TOKEN_EXPIRED');

    const ghostToken = jwt.sign(
      { id: '507f1f77bcf86cd799439011', role: 'student' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    const ghostRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${ghostToken}`);
    assert.equal(ghostRes.status, 401);
    assert.equal(ghostRes.body.code, 'USER_NOT_FOUND');
  });

  it('allows profile updates and password changes (invalidating old token)', async () => {
    const loginRes = await (async () => {
      await seedCatalogAndUsers();
      return request(app).post('/api/auth/login').send({
        email: 'alice@test.edu',
        password: 'StrongPass123!',
      });
    })();
    const oldToken = loginRes.body.data.token;

    const patchProfile = await request(app)
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({ name: 'Alice Updated' });
    assert.equal(patchProfile.status, 200);
    assert.equal(patchProfile.body.data.name, 'Alice Updated');

    const blockRoleEscalation = await request(app)
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({ role: 'admin' });
    assert.equal(blockRoleEscalation.status, 400);

    const changeRes = await request(app)
      .patch('/api/auth/change-password')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({ currentPassword: 'StrongPass123!', newPassword: 'NewStrongPass456!' });
    assert.equal(changeRes.status, 200);
    const newToken = changeRes.body.data.token;

    const oldCheck = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);
    assert.equal(oldCheck.status, 401);
    assert.equal(oldCheck.body.code, 'TOKEN_REVOKED');

    const newCheck = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${newToken}`);
    assert.equal(newCheck.status, 200);
  });

  it('enforces rate limiting on auth endpoints when enabled', async () => {
    const prev = process.env.DISABLE_RATE_LIMIT;
    process.env.DISABLE_RATE_LIMIT = 'false';
    try {
      let lastRes;
      for (let i = 0; i < 22; i += 1) {
        lastRes = await request(app).post('/api/auth/login').send({
          email: 'nobody@test.edu',
          password: 'Password123',
        });
      }
      assert.equal(lastRes.status, 429);
      assert.equal(lastRes.body.code, 'AUTH_RATE_LIMIT_EXCEEDED');
    } finally {
      process.env.DISABLE_RATE_LIMIT = prev;
    }
  });
});
