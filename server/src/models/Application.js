const mongoose = require('mongoose');

const STATUSES = ['wishlist', 'applied', 'interviewing', 'offer', 'rejected'];

const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, required: true, trim: true, maxlength: 100 },
    status: { type: String, enum: STATUSES, default: 'wishlist' },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    jobUrl: { type: String, trim: true, default: '' },
    appliedDate: { type: Date },
    followUpDate: { type: Date },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  { timestamps: true }
);

// Most list queries filter by user and sort by most recently updated.
applicationSchema.index({ user: 1, updatedAt: -1 });

applicationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Application', applicationSchema);
module.exports.STATUSES = STATUSES;
