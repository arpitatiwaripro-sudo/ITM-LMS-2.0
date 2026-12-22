const { Schema, model } = require('mongoose');
const schema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['midterm', 'activity', 'internal'], required: true },
  subject: { type: String, required: true }, subjectCode: { type: String, required: true, uppercase: true },
  semester: { type: Number, required: true }, marks: { type: Number, required: true, min: 0 }, maxMarks: { type: Number, required: true, min: 1 },
  remarks: String, uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.index({ student: 1, type: 1, subjectCode: 1, semester: 1 }, { unique: true });
schema.pre('validate', function (next) { if (this.marks > this.maxMarks) return next(new Error('Marks cannot exceed maximum marks.')); next(); });
module.exports = model('Marks', schema);
