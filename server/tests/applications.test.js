const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, registerUser, useTestDatabase, fieldsOf } = require('./helpers');

useTestDatabase();

let token;
const auth = () => ({ Authorization: `Bearer ${token}` });
const create = (body) => request(app).post('/api/applications').set(auth()).send(body);

beforeEach(async () => {
  ({ token } = await registerUser());
});

describe('applications CRUD', () => {
  it('creates an application with defaults', async () => {
    const res = await create({ company: 'Acme', role: 'Frontend Intern' });
    assert.equal(res.status, 201);
    assert.equal(res.body.status, 'wishlist');
    assert.ok(res.body.id);
    assert.equal(res.body._id, undefined);
  });

  it('validates required fields, status, URL and dates', async () => {
    const res = await create({ company: '', status: 'ghosted', jobUrl: 'not a url', appliedDate: 'yesterday' });
    assert.equal(res.status, 400);
    for (const f of ['company', 'role', 'status', 'jobUrl', 'appliedDate']) assert.ok(fieldsOf(res).includes(f), f);
  });

  it('reports exactly one clear message per invalid field', async () => {
    const res = await create({ company: 'Acme' });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.error.details, [{ field: 'role', message: 'Role is required' }]);
  });

  it('reads, updates and deletes an application', async () => {
    const { body: created } = await create({ company: 'Acme', role: 'SDE Intern', appliedDate: '2026-12-01' });

    const got = await request(app).get(`/api/applications/${created.id}`).set(auth());
    assert.equal(got.status, 200);

    const patched = await request(app).patch(`/api/applications/${created.id}`).set(auth())
      .send({ status: 'interviewing', appliedDate: '' });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.status, 'interviewing');
    assert.equal(patched.body.appliedDate, null); // empty string clears the date
    assert.equal(patched.body.company, 'Acme'); // untouched fields are kept

    const del = await request(app).delete(`/api/applications/${created.id}`).set(auth());
    assert.equal(del.status, 204);
    const gone = await request(app).get(`/api/applications/${created.id}`).set(auth());
    assert.equal(gone.status, 404);
  });

  it('ignores fields that are not editable (e.g. user)', async () => {
    const { body } = await create({ company: 'Acme', role: 'Intern', user: '000000000000000000000000' });
    const list = await request(app).get('/api/applications').set(auth());
    assert.ok(list.body.items.some((a) => a.id === body.id));
  });

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    assert.equal((await request(app).get('/api/applications/abc').set(auth())).status, 400);
    assert.equal((await request(app).get('/api/applications/64b000000000000000000000').set(auth())).status, 404);
  });

  it('requires authentication', async () => {
    assert.equal((await request(app).get('/api/applications')).status, 401);
  });
});

describe('ownership', () => {
  it("does not let one user see or change another user's applications", async () => {
    const { body: mine } = await create({ company: 'Acme', role: 'Intern' });
    const { token: other } = await registerUser({ email: 'other@example.com' });
    const asOther = { Authorization: `Bearer ${other}` };

    assert.equal((await request(app).get(`/api/applications/${mine.id}`).set(asOther)).status, 404);
    assert.equal((await request(app).patch(`/api/applications/${mine.id}`).set(asOther).send({ status: 'offer' })).status, 404);
    assert.equal((await request(app).delete(`/api/applications/${mine.id}`).set(asOther)).status, 404);
    assert.equal((await request(app).get('/api/applications').set(asOther)).body.total, 0);
  });
});

describe('listing, filtering and stats', () => {
  beforeEach(async () => {
    await create({ company: 'Acme', role: 'Backend Intern', status: 'applied' });
    await create({ company: 'Globex', role: 'Frontend Intern', status: 'interviewing' });
    await create({ company: 'Initech', role: 'Data Intern', status: 'rejected' });
    await create({ company: 'Umbrella (Labs)', role: 'Intern', status: 'wishlist' });
  });

  it('filters by status', async () => {
    const res = await request(app).get('/api/applications?status=applied').set(auth());
    assert.equal(res.body.total, 1);
    assert.equal(res.body.items[0].company, 'Acme');
  });

  it('searches case-insensitively and treats regex characters literally', async () => {
    const byRole = await request(app).get('/api/applications?search=frontend').set(auth());
    assert.deepEqual(byRole.body.items.map((a) => a.company), ['Globex']);
    const special = await request(app).get('/api/applications?search=(labs').set(auth());
    assert.equal(special.status, 200);
    assert.equal(special.body.total, 1);
  });

  it('paginates and rejects bad query params', async () => {
    const page = await request(app).get('/api/applications?limit=2&page=2&sort=company').set(auth());
    assert.equal(page.body.total, 4);
    assert.equal(page.body.page, 2);
    assert.equal(page.body.pages, 2);
    assert.deepEqual(page.body.items.map((a) => a.company), ['Initech', 'Umbrella (Labs)']);
    assert.equal((await request(app).get('/api/applications?status=nope').set(auth())).status, 400);
  });

  it('computes stats per status and response rate', async () => {
    const res = await request(app).get('/api/applications/stats').set(auth());
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 4);
    assert.deepEqual(res.body.byStatus, { wishlist: 1, applied: 1, interviewing: 1, offer: 0, rejected: 1 });
    // 3 submitted (non-wishlist), 2 got a response (interviewing + rejected) => 67%
    assert.equal(res.body.responseRate, 67);
  });
});

describe('error handling', () => {
  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.match(res.body.error.message, /Route not found/);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/auth/login')
      .set('Content-Type', 'application/json').send('{"email":');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Malformed JSON body');
  });
});
