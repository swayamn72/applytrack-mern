const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, registerUser, useTestDatabase, fieldsOf } = require('./helpers');
const User = require('../src/models/User');

useTestDatabase();

describe('POST /api/auth/register', () => {
  it('creates a user, hashes the password and returns a token', async () => {
    const { res } = await registerUser();
    assert.equal(res.status, 201);
    assert.equal(typeof res.body.token, 'string');
    assert.equal(res.body.user.email, 'test@example.com');
    assert.equal(res.body.user.password, undefined);

    const stored = await User.findOne({ email: 'test@example.com' }).select('+password');
    assert.notEqual(stored.password, 'password123');
  });

  it('rejects invalid input with field-level details', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: '', email: 'nope', password: '123' });
    assert.equal(res.status, 400);
    for (const f of ['name', 'email', 'password']) assert.ok(fieldsOf(res).includes(f), f);
  });

  it('returns 409 for a duplicate email (case-insensitive)', async () => {
    await registerUser();
    const { res } = await registerUser({ email: 'TEST@example.com' });
    assert.equal(res.status, 409);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => registerUser());

  it('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'test@example.com', password: 'password123' });
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.token, 'string');
  });

  it('returns the same 401 for wrong password and unknown email', async () => {
    const wrongPw = await request(app).post('/api/auth/login').send({ email: 'test@example.com', password: 'wrongpass1' });
    const noUser = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'password123' });
    assert.equal(wrongPw.status, 401);
    assert.equal(noUser.status, 401);
    assert.equal(wrongPw.body.error.message, noUser.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'test@example.com');
  });

  it('rejects missing and invalid tokens', async () => {
    assert.equal((await request(app).get('/api/auth/me')).status, 401);
    const bad = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.token');
    assert.equal(bad.status, 401);
  });
});
