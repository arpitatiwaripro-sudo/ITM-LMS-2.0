const { Schema, model } = require('mongoose');
const schema = new Schema({
  quiz: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true, index: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  attemptNo: { type: Number, default: 1 },
  startedAt: { type: Date, default: Date.now }, submittedAt: Date, autoSubmitted: Boolean,
  answers: [{ questionId: String, answer: String, awarded: Number }],
  score: { type: Number, default: 0 }, maxScore: Number,
  status: { type: String, enum: ['in_progress', 'submitted', 'evaluated'], default: 'in_progress' },
  needsManual: { type: Boolean, default: false },
}, { timestamps: true, collection: 'quizAttempts' });
schema.index({ quiz: 1, student: 1, attemptNo: 1 }, { unique: true });
module.exports = model('QuizAttempt', schema);
