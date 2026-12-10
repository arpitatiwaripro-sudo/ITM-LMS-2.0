const { Schema, model } = require('mongoose');

const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  message: { type: String },
  type: { type: String, enum: ['announcement', 'complaint', 'quiz', 'assignment', 'fee', 'study', 'attendance', 'general'], default: 'general' },
  link: String,
  isRead: { type: Boolean, default: false },
  key: String, // used to avoid sending the same reminder twice
}, { timestamps: true });
schema.index({ user: 1, createdAt: -1 });
schema.index({ user: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: 'string' } } });
module.exports = model('Notification', schema);
