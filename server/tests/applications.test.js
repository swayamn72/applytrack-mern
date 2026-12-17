const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, registerUser, useTestDatabase, fieldsOf } = require('./helpers');
const jobUrls = require('../../tests/fixtures/job-urls.json');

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

  it('checks the same job URLs as the application form', async () => {
    for (const { url, valid } of jobUrls) {
      const res = await create({ company: 'Acme', role: 'Intern', jobUrl: url });
      assert.equal(res.status, valid ? 201 : 400, url);
      if (valid) assert.equal(res.body.jobUrl, url.trim());
      else assert.deepEqual(fieldsOf(res), ['jobUrl']);
    }
  });

  it('accepts HTTP and HTTPS edits, rejects FTP and allows clearing a job link', async () => {
    const { body } = await create({ company: 'Acme', role: 'Intern', jobUrl: 'http://example.com/job' }).expect(201);
    const changeLink = (jobUrl) => request(app).patch(`/api/applications/${body.id}`).set(auth()).send({ jobUrl });
    await changeLink('https://example.com/job').expect(200);
    const invalid = await changeLink('ftp://example.com/job').expect(400);
    assert.deepEqual(fieldsOf(invalid), ['jobUrl']);
    const cleared = await changeLink('').expect(200);
    assert.equal(cleared.body.jobUrl, '');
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

  it('rejects the whole PATCH when one field is invalid', async () => {
    const { body: saved } = await create({ company: 'Acme', role: 'Intern', status: 'applied' }).expect(201);
    const path = `/api/applications/${saved.id}`;

    const res = await request(app).patch(path).set(auth())
      .send({ role: '   ', status: 'offer' }).expect(400);
    assert.deepEqual(res.body.error.details, [{ field: 'role', message: 'Role is required' }]);

    const { body: stored } = await request(app).get(path).set(auth()).expect(200);
    assert.equal(stored.role, 'Intern');
    assert.equal(stored.status, 'applied');

    await request(app).patch(path).set(auth()).send({ role: '  Engineer  ', status: 'offer' }).expect(200);
    const { body: updated } = await request(app).get(path).set(auth()).expect(200);
    assert.equal(updated.role, 'Engineer');
    assert.equal(updated.status, 'offer');
  });

  it('allows same-day follow-ups and rejects earlier ones on create', async () => {
    const job = { company: 'Acme', role: 'Intern', appliedDate: '2026-12-10' };
    const invalid = await create({ ...job, followUpDate: '2026-12-01' }).expect(400);
    assert.deepEqual(fieldsOf(invalid), ['followUpDate']);
    await create({ ...job, followUpDate: job.appliedDate }).expect(201);
  });

  it('checks date order against stored values when a PATCH changes only one date', async () => {
    const { body } = await create({
      company: 'Acme', role: 'Intern', appliedDate: '2026-12-10', followUpDate: '2026-12-12',
    }).expect(201);
    const path = `/api/applications/${body.id}`;
    const patch = (data) => request(app).patch(path).set(auth()).send(data);
    for (const change of [{ followUpDate: '2026-12-01' }, { appliedDate: '2026-12-13' }]) {
      const invalid = await patch(change).expect(400);
      assert.deepEqual(fieldsOf(invalid), ['followUpDate']);
    }
    const { body: stored } = await request(app).get(path).set(auth()).expect(200);
    assert.equal(stored.appliedDate, body.appliedDate);
    assert.equal(stored.followUpDate, body.followUpDate);
    const cleared = await patch({ followUpDate: '' }).expect(200);
    assert.equal(cleared.body.followUpDate, null);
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

  it('returns numeric pagination metadata and sorts before taking a page', async () => {
    const page = await request(app).get('/api/applications?limit=2&page=2&sort=company').set(auth());
    assert.equal(page.status, 200);
    assert.equal(page.body.total, 4);
    assert.equal(page.body.page, 2);
    assert.equal(page.body.pages, 2);
    assert.deepEqual(page.body.items.map((a) => a.company), ['Initech', 'Umbrella (Labs)']);
  });

  it('accepts the maximum page size and rejects invalid query parameters', async () => {
    await request(app).get('/api/applications?page=1&limit=100').set(auth()).expect(200);
    assert.equal((await request(app).get('/api/applications?status=nope').set(auth())).status, 400);
    await request(app).get('/api/applications?page=1.5').set(auth()).expect(400);
    const invalid = await request(app).get('/api/applications?page=0&limit=101').set(auth()).expect(400);
    assert.deepEqual(fieldsOf(invalid).sort(), ['limit', 'page']);
  });

  it('reports the requested page and the last available page separately', async () => {
    const { body } = await request(app).get('/api/applications?limit=2&page=3').set(auth()).expect(200);
    assert.deepEqual(body, { items: [], total: 4, page: 3, pages: 2 });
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

describe('upcoming follow-ups', () => {
  const dueIn = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  it('filters follow-ups by owner and status and skips undated applications', async () => {
    const job = { role: 'Intern', status: 'applied', followUpDate: dueIn(2) };
    await create({ ...job, company: 'Upcoming' }).expect(201);
    await create({ ...job, company: 'Saved', status: 'wishlist', followUpDate: dueIn(3) }).expect(201);
    await create({ company: 'Undated', role: 'Intern', status: 'applied' }).expect(201);
    await create({ ...job, company: 'Offer', status: 'offer' }).expect(201);
    await create({ ...job, company: 'Rejected', status: 'rejected' }).expect(201);
    const { token: other } = await registerUser({ email: 'other@example.com' });
    await request(app).post('/api/applications').set('Authorization', `Bearer ${other}`)
      .send({ ...job, company: 'Other user' }).expect(201);

    const { body } = await request(app).get('/api/applications/stats').set(auth()).expect(200);
    assert.deepEqual(body.upcomingFollowUps.map((a) => a.company), ['Upcoming', 'Saved']);
  });

  it('includes local midnight and the seven-day cutoff, but nothing outside them', async (t) => {
    const now = Date.now();
    t.mock.timers.enable({ apis: ['Date'], now });
    const start = new Date(now).setHours(0, 0, 0, 0);
    const end = now + 7 * 24 * 60 * 60 * 1000;
    for (const [company, time] of [['Past', start - 1], ['Today', start], ['Next week', end], ['Later', end + 1]]) {
      await create({ company, role: 'Intern', status: 'applied', followUpDate: new Date(time).toISOString() }).expect(201);
    }

    const { body } = await request(app).get('/api/applications/stats').set(auth()).expect(200);
    assert.deepEqual(body.upcomingFollowUps.map((a) => a.company), ['Today', 'Next week']);
  });

  it('returns the five earliest follow-ups in date order', async () => {
    for (const day of [3, 1, 6, 2, 5, 4]) {
      await create({ company: `Day ${day}`, role: 'Intern', status: 'interviewing', followUpDate: dueIn(day) }).expect(201);
    }

    const { body } = await request(app).get('/api/applications/stats').set(auth()).expect(200);
    assert.deepEqual(body.upcomingFollowUps.map((a) => a.company), ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5']);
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
