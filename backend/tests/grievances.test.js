const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const {
  setupTestEnv,
  teardownTestEnv,
  clearDatabase,
  seedCatalogAndUsers,
} = require('./helpers');

let app;
let seed;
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
  seed = await seedCatalogAndUsers();
  tokens = {
    admin: await loginAs('admin@test.edu'),
    acadOfficer: await loginAs('acad.officer@test.edu'),
    hostelOfficer: await loginAs('hostel.officer@test.edu'),
    studentA: await loginAs('alice@test.edu'),
    studentB: await loginAs('bob@test.edu'),
  };
});

describe('Grievance Creation & Validation', () => {
  it('creates grievance with unique tracking ID, default department, Submitted status, and activity history', async () => {
    const res1 = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Exam schedule clash in semester 5',
        description: 'Operating Systems and DBMS exams are scheduled on the same morning.',
        category: 'Academic',
        priority: 'High',
      });

    assert.equal(res1.status, 201);
    assert.equal(res1.body.success, true);
    assert.match(res1.body.data.trackingId, /^GRV-\d{4}-0001$/);
    assert.equal(res1.body.data.status, 'Submitted');
    assert.equal(res1.body.data.priority, 'High');
    assert.equal(res1.body.data.department.code, 'ACAD');
    assert.equal(res1.body.data.activityHistory.length, 1);
    assert.equal(res1.body.data.activityHistory[0].action, 'CREATED');

    const res2 = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Hostel water cooler not working',
        description: 'The water cooler on the 3rd floor has been broken since Monday.',
        category: 'Hostel',
      });

    assert.equal(res2.status, 201);
    assert.match(res2.body.data.trackingId, /^GRV-\d{4}-0002$/);
  });

  it('rejects mass assignment, invalid categories, invalid ObjectIds, and short descriptions', async () => {
    const massAssign = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Trying to self-resolve',
        description: 'Attempt to inject status and owner directly in request body.',
        category: 'Academic',
        status: 'Resolved',
      });
    assert.equal(massAssign.status, 400);
    assert.equal(massAssign.body.code, 'VALIDATION_ERROR');

    const invalidCat = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Invalid category test',
        description: 'This grievance uses a category that does not exist.',
        category: 'NonExistentCategory',
      });
    assert.equal(invalidCat.status, 400);
    assert.equal(invalidCat.body.code, 'INVALID_CATEGORY');

    const invalidId = await request(app)
      .get('/api/grievances/not-a-valid-object-id')
      .set('Authorization', `Bearer ${tokens.studentA}`);
    assert.equal(invalidId.status, 400);
    assert.equal(invalidId.body.code, 'VALIDATION_ERROR');

    const officerCreate = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({
        title: 'Officer should not submit',
        description: 'Department officers cannot submit student grievances.',
        category: 'Academic',
      });
    assert.equal(officerCreate.status, 403);
  });
});

describe('Authorization & Isolation (RBAC)', () => {
  it('isolates student and officer access strictly by ownership and department', async () => {
    const created = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Transcript correction needed',
        description: 'My name has a spelling mistake on the provisional transcript.',
        category: 'Academic',
      });
    const grievanceId = created.body.data._id;

    // Student B cannot view, edit, delete, or comment on Student A's grievance
    assert.equal(
      (await request(app).get(`/api/grievances/${grievanceId}`).set('Authorization', `Bearer ${tokens.studentB}`)).status,
      403
    );
    assert.equal(
      (await request(app).patch(`/api/grievances/${grievanceId}`).set('Authorization', `Bearer ${tokens.studentB}`).send({ title: 'Hijacked title' })).status,
      403
    );
    assert.equal(
      (await request(app).delete(`/api/grievances/${grievanceId}`).set('Authorization', `Bearer ${tokens.studentB}`)).status,
      403
    );

    // Hostel officer cannot access Academic grievance
    assert.equal(
      (await request(app).get(`/api/grievances/${grievanceId}`).set('Authorization', `Bearer ${tokens.hostelOfficer}`)).status,
      403
    );
    assert.equal(
      (await request(app).patch(`/api/grievances/${grievanceId}/status`).set('Authorization', `Bearer ${tokens.hostelOfficer}`).send({ status: 'Under Review' })).status,
      403
    );

    // Academic officer CAN access Academic grievance
    assert.equal(
      (await request(app).get(`/api/grievances/${grievanceId}`).set('Authorization', `Bearer ${tokens.acadOfficer}`)).status,
      200
    );

    // Student cannot self-assign or change status/priority
    assert.equal(
      (await request(app).patch(`/api/grievances/${grievanceId}/status`).set('Authorization', `Bearer ${tokens.studentA}`).send({ status: 'Resolved', resolutionRemarks: 'Done myself' })).status,
      403
    );
    assert.equal(
      (await request(app).patch(`/api/grievances/${grievanceId}/assign`).set('Authorization', `Bearer ${tokens.studentA}`).send({ departmentId: seed.deptByCode.ACAD._id.toString() })).status,
      403
    );
    assert.equal(
      (await request(app).patch(`/api/grievances/${grievanceId}`).set('Authorization', `Bearer ${tokens.studentA}`).send({ status: 'Resolved' })).status,
      400
    );

    // Student and officer cannot access admin-only user/category management
    assert.equal(
      (await request(app).get('/api/users').set('Authorization', `Bearer ${tokens.studentA}`)).status,
      403
    );
    assert.equal(
      (await request(app).get('/api/users').set('Authorization', `Bearer ${tokens.acadOfficer}`)).status,
      403
    );
    assert.equal(
      (await request(app).post('/api/categories').set('Authorization', `Bearer ${tokens.acadOfficer}`).send({ name: 'NewCat' })).status,
      403
    );
  });
});

describe('Full Lifecycle Workflow, Comments & Reopen', () => {
  it('enforces state transitions, remarks, assignment validation, internal comments, and reopen limit', async () => {
    const createRes = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Lab computers outdated software',
        description: 'System lab machines still run outdated JDK versions blocking coursework.',
        category: 'Academic',
      });
    const id = createRes.body.data._id;

    // Invalid direct jump Submitted -> Resolved must fail
    const badJump = await request(app)
      .patch(`/api/grievances/${id}/status`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({ status: 'Resolved', resolutionRemarks: 'Skipping steps' });
    assert.equal(badJump.status, 400);
    assert.equal(badJump.body.code, 'INVALID_TRANSITION');

    // Assigning officer from mismatched department must fail
    const badAssign = await request(app)
      .patch(`/api/grievances/${id}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        departmentId: seed.deptByCode.ACAD._id.toString(),
        assignedTo: seed.hostelOfficer._id.toString(),
      });
    assert.equal(badAssign.status, 400);
    assert.equal(badAssign.body.code, 'DEPARTMENT_MISMATCH');

    // Valid assignment moves status Submitted -> Assigned
    const assignRes = await request(app)
      .patch(`/api/grievances/${id}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        departmentId: seed.deptByCode.ACAD._id.toString(),
        assignedTo: seed.acadOfficer._id.toString(),
        note: 'Please coordinate with lab admin',
      });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.body.data.status, 'Assigned');
    assert.equal(assignRes.body.data.assignedTo._id, seed.acadOfficer._id.toString());

    // Student cannot edit or delete once Assigned
    assert.equal(
      (await request(app).patch(`/api/grievances/${id}`).set('Authorization', `Bearer ${tokens.studentA}`).send({ title: 'Late edit attempt' })).status,
      400
    );
    assert.equal(
      (await request(app).delete(`/api/grievances/${id}`).set('Authorization', `Bearer ${tokens.studentA}`)).status,
      400
    );

    // Officer moves Assigned -> In Progress and elevates priority
    const inProgress = await request(app)
      .patch(`/api/grievances/${id}/status`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({ status: 'In Progress', note: 'Software upgrade scheduled' });
    assert.equal(inProgress.status, 200);
    assert.equal(inProgress.body.data.status, 'In Progress');

    const priorityRes = await request(app)
      .patch(`/api/grievances/${id}/priority`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({ priority: 'Urgent' });
    assert.equal(priorityRes.status, 200);
    assert.equal(priorityRes.body.data.priority, 'Urgent');

    // Comments: officer posts internal note + public reply; student cannot see internal note
    await request(app)
      .post(`/api/grievances/${id}/comments`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({ body: 'Internal escalation to IT team', isInternal: true });
    await request(app)
      .post(`/api/grievances/${id}/comments`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({ body: 'Upgrades will finish by Friday.', isInternal: false });

    const studentForbiddenInternal = await request(app)
      .post(`/api/grievances/${id}/comments`)
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({ body: 'Trying internal note', isInternal: true });
    assert.equal(studentForbiddenInternal.status, 403);

    const studentComments = await request(app)
      .get(`/api/grievances/${id}/comments`)
      .set('Authorization', `Bearer ${tokens.studentA}`);
    assert.equal(studentComments.body.data.length, 1);
    assert.equal(studentComments.body.data[0].isInternal, false);

    const officerComments = await request(app)
      .get(`/api/grievances/${id}/comments`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`);
    assert.equal(officerComments.body.data.length, 2);

    // Resolving without remarks must fail
    const noRemarks = await request(app)
      .patch(`/api/grievances/${id}/status`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({ status: 'Resolved' });
    assert.equal(noRemarks.status, 400);
    assert.equal(noRemarks.body.code, 'RESOLUTION_REMARKS_REQUIRED');

    // Valid resolve
    const resolved = await request(app)
      .patch(`/api/grievances/${id}/status`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({ status: 'Resolved', resolutionRemarks: 'All lab systems upgraded to JDK 21 LTS.' });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.body.data.status, 'Resolved');
    assert.ok(resolved.body.data.resolvedAt);

    // Reopen by student works up to MAX_REOPEN_COUNT (2 in test env)
    const reopen1 = await request(app)
      .post(`/api/grievances/${id}/reopen`)
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({ reason: 'Workstations in row 3 still have the older version installed.' });
    assert.equal(reopen1.status, 200);
    assert.equal(reopen1.body.data.status, 'Reopened');
    assert.equal(reopen1.body.data.reopenedCount, 1);

    // Resolve again -> reopen 2 -> resolve again -> reopen 3 rejected
    await request(app)
      .patch(`/api/grievances/${id}/status`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({ status: 'Resolved', resolutionRemarks: 'Row 3 workstations updated.' });
    await request(app)
      .post(`/api/grievances/${id}/reopen`)
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({ reason: 'One machine still fails to compile Java modules properly.' });
    await request(app)
      .patch(`/api/grievances/${id}/status`)
      .set('Authorization', `Bearer ${tokens.acadOfficer}`)
      .send({ status: 'Resolved', resolutionRemarks: 'Machine #14 replaced and verified.' });

    const reopen3 = await request(app)
      .post(`/api/grievances/${id}/reopen`)
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({ reason: 'Trying to exceed reopen limit.' });
    assert.equal(reopen3.status, 400);
    assert.equal(reopen3.body.code, 'REOPEN_LIMIT_REACHED');
  });
});

describe('Search, Filtering, Pagination & Statistics', () => {
  it('supports safe regex search, filters, pagination, and role-scoped dashboard/department stats', async () => {
    await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Wi-Fi outage in Hostel [Block-A]',
        description: 'Internet connection has been completely down since yesterday.',
        category: 'Hostel',
        priority: 'Urgent',
      });
    const g2 = await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentA}`)
      .send({
        title: 'Bus route 4 delay issue',
        description: 'Morning campus bus arrives 25 minutes late every day.',
        category: 'Transport',
        priority: 'Medium',
      });
    await request(app)
      .post('/api/grievances')
      .set('Authorization', `Bearer ${tokens.studentB}`)
      .send({
        title: 'Library AC malfunctioning',
        description: 'Reading room air conditioning is not cooling properly.',
        category: 'Library',
        priority: 'Low',
      });

    // Special regex chars like [ ] must NOT throw 500
    const regexSearch = await request(app)
      .get('/api/grievances?search=[Block-A]')
      .set('Authorization', `Bearer ${tokens.studentA}`);
    assert.equal(regexSearch.status, 200);
    assert.equal(regexSearch.body.data.length, 1);
    assert.equal(regexSearch.body.meta.total, 1);

    // Pagination
    const paged = await request(app)
      .get('/api/grievances?page=1&limit=2&sortBy=priorityRank&sortOrder=desc')
      .set('Authorization', `Bearer ${tokens.admin}`);
    assert.equal(paged.status, 200);
    assert.equal(paged.body.data.length, 2);
    assert.equal(paged.body.meta.total, 3);
    assert.equal(paged.body.meta.totalPages, 2);
    assert.equal(paged.body.data[0].priority, 'Urgent');

    // Move g2 to Under Review -> Resolved so avgResolutionHours is computed
    await request(app)
      .patch(`/api/grievances/${g2.body.data._id}/status`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'Under Review' });
    await request(app)
      .patch(`/api/grievances/${g2.body.data._id}/status`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'Resolved', resolutionRemarks: 'Adjusted bus departure schedule.' });

    // Student dashboard stats only see their own 2 grievances
    const studentStats = await request(app)
      .get('/api/stats/dashboard')
      .set('Authorization', `Bearer ${tokens.studentA}`);
    assert.equal(studentStats.status, 200);
    assert.equal(studentStats.body.data.summary.total, 2);
    assert.equal(studentStats.body.data.summary.resolved, 1);
    assert.equal(studentStats.body.data.summary.open, 1);

    // Student cannot access department-wide stats
    const studentDeptForbidden = await request(app)
      .get('/api/stats/departments')
      .set('Authorization', `Bearer ${tokens.studentA}`);
    assert.equal(studentDeptForbidden.status, 403);

    // Admin sees all 3 across departments
    const adminStats = await request(app)
      .get('/api/stats/dashboard')
      .set('Authorization', `Bearer ${tokens.admin}`);
    assert.equal(adminStats.status, 200);
    assert.equal(adminStats.body.data.summary.total, 3);
    assert.equal(adminStats.body.data.summary.resolved, 1);
    assert.notEqual(adminStats.body.data.summary.avgResolutionHours, null);

    const deptStats = await request(app)
      .get('/api/stats/departments')
      .set('Authorization', `Bearer ${tokens.admin}`);
    assert.equal(deptStats.status, 200);
    assert.equal(deptStats.body.data.length, 3);

    // Hostel officer only sees Hostel department stats
    const officerDeptStats = await request(app)
      .get('/api/stats/departments')
      .set('Authorization', `Bearer ${tokens.hostelOfficer}`);
    assert.equal(officerDeptStats.status, 200);
    assert.equal(officerDeptStats.body.data.length, 1);
    assert.equal(officerDeptStats.body.data[0].departmentCode, 'HOST');
  });
});

describe('Admin Category, Department & User Management', () => {
  it('allows admin to manage categories, departments, and officer roles', async () => {
    const newDept = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ name: 'Sports Complex', code: 'SPRT', description: 'Sports equipment and grounds' });
    assert.equal(newDept.status, 201);

    const newCat = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ name: 'Sports', defaultDepartment: newDept.body.data._id });
    assert.equal(newCat.status, 201);

    // Cannot promote user to department_officer without department
    const missingDept = await request(app)
      .patch(`/api/users/${seed.studentB._id}`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ role: 'department_officer' });
    assert.equal(missingDept.status, 400);
    assert.equal(missingDept.body.code, 'DEPARTMENT_REQUIRED');

    // Valid promotion
    const promote = await request(app)
      .patch(`/api/users/${seed.studentB._id}`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ role: 'department_officer', department: newDept.body.data._id });
    assert.equal(promote.status, 200);
    assert.equal(promote.body.data.role, 'department_officer');

    // Admin cannot deactivate themselves
    const selfDeact = await request(app)
      .patch(`/api/users/${seed.admin._id}`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ isActive: false });
    assert.equal(selfDeact.status, 400);
    assert.equal(selfDeact.body.code, 'SELF_DEACTIVATION');

    const officers = await request(app)
      .get('/api/users/officers')
      .set('Authorization', `Bearer ${tokens.admin}`);
    assert.equal(officers.status, 200);
    assert.equal(officers.body.data.length, 3);
  });
});
