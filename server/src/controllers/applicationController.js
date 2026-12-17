const mongoose = require('mongoose');
const { matchedData } = require('express-validator');
const Application = require('../models/Application');
const ApiError = require('../utils/ApiError');

const { STATUSES } = Application;
const EDITABLE = ['company', 'role', 'status', 'location', 'jobUrl', 'appliedDate', 'followUpDate', 'notes'];
const SORTS = { updated: { updatedAt: -1 }, applied: { appliedDate: -1, updatedAt: -1 }, company: { company: 1 } };

// Copy only whitelisted fields from the body; empty date strings clear the date.
function pickEditable(body) {
  const data = {};
  for (const key of EDITABLE) {
    if (body[key] === undefined) continue;
    data[key] = (key.endsWith('Date') && body[key] === '') ? null : body[key];
  }
  return data;
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findOwned(id, userId) {
  const app = await Application.findOne({ _id: id, user: userId });
  if (!app) throw ApiError.notFound('Application not found');
  return app;
}

async function list(req, res) {
  // matchedData returns the validated + sanitized values (page/limit as numbers).
  // req.query itself is read-only in Express 5, so sanitizers can't change it in place.
  const { status, search, sort = 'updated', page = 1, limit = 20 } = matchedData(req, { locations: ['query'] });

  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ company: rx }, { role: rx }, { location: rx }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
}

async function create(req, res) {
  const app = await Application.create({ ...pickEditable(req.body), user: req.user._id });
  res.status(201).json(app);
}

async function getOne(req, res) {
  res.json(await findOwned(req.params.id, req.user._id));
}

async function update(req, res) {
  const app = await findOwned(req.params.id, req.user._id);
  app.set(pickEditable(req.body));
  await app.save();
  res.json(app);
}

async function remove(req, res) {
  const app = await findOwned(req.params.id, req.user._id);
  await app.deleteOne();
  res.status(204).end();
}

// Counts per status plus follow-ups due in the next 7 days.
async function stats(req, res) {
  const userId = new mongoose.Types.ObjectId(req.user._id);
  const grouped = await Application.aggregate([
    { $match: { user: userId } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const g of grouped) byStatus[g._id] = g.count;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const upcomingFollowUps = await Application.find({
    user: userId,
    followUpDate: { $gte: new Date(now.toDateString()), $lte: weekAhead },
    status: { $nin: ['offer', 'rejected'] },
  }).sort({ followUpDate: 1 }).limit(5);

  const submitted = total - byStatus.wishlist;
  const responded = byStatus.interviewing + byStatus.offer + byStatus.rejected;
  const responseRate = submitted ? Math.round((responded / submitted) * 100) : 0;

  res.json({ total, byStatus, responseRate, upcomingFollowUps });
}

module.exports = { list, create, getOne, update, remove, stats };
