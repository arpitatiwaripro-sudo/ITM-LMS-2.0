const { Schema, model } = require('mongoose');

module.exports = model('Quiz', new Schema({
  title: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
  course: { type: String, required: true, trim: true },
  branch: { type: String, default: 'All', trim: true },
  semester: { type: Number, required: true, min: 1, max: 12 },
  section: { type: String, default: 'All', trim: true },
  date: { type: Date, required: true, index: true },
  startTime: { type: String, required: true },
  durationMinutes: { type: Number, min: 1 },
  maxMarks: { type: Number, required: true, min: 1 },
  faculty: { type: String, required: true, trim: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
