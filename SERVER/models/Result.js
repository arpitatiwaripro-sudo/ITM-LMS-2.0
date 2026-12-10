const { Schema, model } = require('mongoose');

const schema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  semester: { type: Number, required: true, min: 1, max: 12 },
  session: { type: String, trim: true },
  examSession: { type: String, required: true, trim: true },
  subjects: [{
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true },
    credits: { type: Number, min: 0 },
    internal: { type: Number, required: true, min: 0 },
    external: { type: Number, required: true, min: 0 },
    total: { type: Number },
    grade: { type: String, required: true, trim: true },
    gradePoint: { type: Number, required: true, min: 0 },
  }],
  sgpa: { type: Number, required: true, min: 0 },
  cgpa: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['Pass', 'Fail', 'Withheld'], required: true },
  isDemo: { type: Boolean, default: false },
  publishedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.index({ student: 1, semester: 1, examSession: 1 }, { unique: true });
// Totals are summed from the marks entered. Grades, grade points, SGPA and CGPA are entered by the administrator, never calculated here.
schema.pre('validate', function (next) { this.subjects.forEach((s) => { s.total = s.internal + s.external; }); next(); });
module.exports = model('Result', schema);
