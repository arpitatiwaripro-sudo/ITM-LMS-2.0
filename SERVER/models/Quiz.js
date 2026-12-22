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
  status: { type: String, enum: ['draft', 'published'], default: 'published' }, // old quizzes stay visible
  attemptLimit: { type: Number, default: 1, min: 1, max: 5 },
  questions: { type: [{
    type: { type: String, enum: ['mcq', 'truefalse', 'short'], required: true },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    options: [{ type: String, trim: true }],
    correct: { type: String, trim: true }, // option index as text for mcq ('0'..'5'), 'true'/'false' for truefalse
    marks: { type: Number, required: true, min: 0.5 },
  }], validate: [(v) => v.length <= 20, 'A quiz can have at most 20 questions.'] },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
