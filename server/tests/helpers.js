const { before, after, beforeEach } = require('node:test');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');

/**
 * Call once at the top of a test file: starts an in-memory MongoDB for that file
 * and wipes every collection before each test, so tests never touch a real database.
 */
function useTestDatabase() {
  let mongo;
  before(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });
  beforeEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });
  after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });
}

async function registerUser(overrides = {}) {
  const user = { name: 'Test User', email: 'test@example.com', password: 'password123', ...overrides };
  const res = await request(app).post('/api/auth/register').send(user);
  return { token: res.body.token, user: res.body.user, res };
}

const fieldsOf = (res) => res.body.error.details.map((d) => d.field);

module.exports = { app, request, registerUser, useTestDatabase, fieldsOf };
