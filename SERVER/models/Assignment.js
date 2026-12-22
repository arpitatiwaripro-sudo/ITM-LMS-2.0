const { Schema, model } = require('mongoose');

module.exports = model('Assignment', new Schema({
  title: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
  description: { type: String, trim: true, maxlength: 1500 },
  course: { type: String, required: true, trim: true },
  branch: { type: String, default: 'All', trim: true },
  semester: { type: Number, required: true, min: 1, max: 12 },
  section: { type: String, default: 'All', trim: true },
  assignedDate: { type: Date, default: Date.now },
  deadline: { type: Date, required: true, index: true },
  faculty: { type: String, required: true, trim: true },
  maxMarks: { type: Number, default: 10, min: 0 },
  file: { path: String, originalName: String, mimeType: String },
  submissions: [{ student: { type: Schema.Types.ObjectId, ref: 'User' }, submittedAt: { type: Date, default: Date.now }, file: { path: String, originalName: String },
    marks: Number, feedback: String, evaluated: { type: Boolean, default: false }, evaluatedAt: Date, allowResubmit: { type: Boolean, default: false } }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
