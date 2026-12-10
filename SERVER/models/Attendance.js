const { Schema, model } = require('mongoose');

const schema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subject: { type: String, required: true, trim: true },
  subjectCode: { type: String, required: true, trim: true, uppercase: true },
  semester: { type: Number, required: true, min: 1, max: 12 },
  totalLectures: { type: Number, default: 0, min: 0 },
  attendedLectures: { type: Number, default: 0, min: 0 },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.index({ student: 1, subjectCode: 1, semester: 1 }, { unique: true });
schema.pre('validate', function (next) {
  if (this.attendedLectures > this.totalLectures) return next(new Error('Attended lectures cannot exceed total lectures.'));
  next();
});
module.exports = model('Attendance', schema);
