const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { loadConfig } = require('../config/env');
const { sanitizeMeta } = require('../utils/logger');
const Comment = require('../models/Comment');
const {
  setupTestEnv,
  teardownTestEnv,
  clearDatabase,
  seedCatalogAndUsers,
} = require('./helpers');

let app;
let tokens;

const loginAs = async (email) => {
  const res = await request(app).post('/api/auth/login').send({
    email,
    password: 'StrongPass123!',
  });
  return res.body.data.token;
};

before(async () => {
  app = await setupTestEnv();
});

after(async () => {
  await teardownTestEnv();
});

beforeEach(async () => {
  await clearDatabase();
  await seedCatalogAndUsers();
  tokens = {
    admin: await loginAs('admin@test.edu'),
    studentA: await loginAs('alice@test.edu'),
  };
});

describe('Production Configuration & Logging Safety', () => {
  it('fails fast when required env vars are missing or JWT_SECRET is too short', () => {
    assert.throws(
      () => loadConfig({ NODE_ENV: 'production', MONGODB_URI: '', JWT_SECRET: 'x'.repeat(32) }),
      /MONGODB_URI/
    );
    assert.throws(
      () => loadConfig({ NODE_ENV: 'production', MONGODB_URI: 'mongodb://localhost/test', JWT_SECRET: '' }),
      /JWT_SECRET/
    );
    assert.throws(
      () => loadConfig({ NODE_ENV: 'production', MONGODB_URI: 'mongodb://localhost/test', JWT_SECRET: 'too-short' }),
      /too short/
    );
    const valid = loadConfig({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb://localhost/test',
      JWT_SECRET: 'a'.repeat(40),
      CLIENT_URL: 'https://app.example.com/',
    });
    assert.deepEqual(valid.clientOrigins, ['https://app.example.com']);
  });

  it('redacts sensitive fields in structured logger metadata', () => {
    const redacted = sanitizeMeta({
      email: 'alice@test.edu',
      password: 'SecretPassword123',
      currentPassword: 'old',
      nested: { authorization: 'Bearer abc.def.ghi', token: 'xyz', safe: 'ok' },
    });
    assert.equal(redacted.email, 'alice@test.edu');
    assert.equal(redacted.password, '[REDACTED]');
    assert.equal(redacted.currentPassword, '[REDACTED]');
    assert.equal(redacted.nested.authorization, '[REDACTED]');
    assert.equal(redacted.nested.token, '[REDACTED]');
    assert.equal(redacted.nested.safe, 'ok');
  });
});

describe('Error Handling, Limits & Database Integrity', () => {
  it('returns 400 INVALID_JSON on malformed JSON payload', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');
    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'INVALID_JSON');
  });

  it('returns 413 PAYLOAD_TOO_LARGE when body exceeds 10kb', async () => {
    const oversized = 'A'.repeat(12 * 1024);
    const res = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({ title: 'Huge payload', category: 'Academic', description: oversized });
    assert.equal(res.status, 413);
    assert.equal(res.body.code, 'PAYLOAD_TOO_LARGE');
  });

  it('enforces pagination upper and lower bounds', async () => {
    const tooLarge = await request(app)
      .get('/api/grievances?limit=500')
      .set('Authorization', `Bearer ${tokens.studentA}`);
    assert.equal(tooLarge.status, 400);
    assert.equal(tooLarge.body.code, 'VALIDATION_ERROR');

    const zeroPage = await request(app)
      .get('/api/grievances?page=0')
      .set('Authorization', `Bearer ${tokens.studentA}`);
    assert.equal(zeroPage.status, 400);
    assert.equal(zeroPage.body.code, 'VALIDATION_ERROR');
  });

  it('never leaks password hashes across /api/users, /api/auth/me, or /api/grievances', async () => {
    await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Security verification check',
        category: 'Academic',
        description: 'Confirm password hashes are never returned in any API payload.',
      });

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokens.studentA}`);
    const users = await request(app).get('/api/users').set('Authorization', `Bearer ${tokens.admin}`);
    const grvs = await request(app).get('/api/grievances').set('Authorization', `Bearer ${tokens.admin}`);

    for (const payload of [me.body, users.body, grvs.body]) {
      const serialized = JSON.stringify(payload);
      assert.equal(serialized.includes('"password"'), false);
      assert.equal(serialized.includes('"tokenVersion"'), false);
    }
  });

  it('cascades comment deletion when a grievance is deleted', async () => {
    const createRes = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Cascade delete verification',
        category: 'Academic',
        description: 'Ensure comments are deleted when the parent grievance is removed.',
      });
    const grievanceId = createRes.body.data._id;

    await request(app)
      .post(`/api/grievances/${grievanceId}/comments`)
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({ body: 'Temporary comment to verify cleanup' });
    assert.equal(await Comment.countDocuments({ grievance: grievanceId }), 1);

    const del = await request(app)
      .delete(`/api/grievances/${grievanceId}`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    assert.equal(del.status, 200);
    assert.equal(await Comment.countDocuments({ grievance: grievanceId }), 0);
  });
});
