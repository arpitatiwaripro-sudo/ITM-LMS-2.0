const { Schema, model } = require('mongoose');
const schema = new Schema({
  faculty: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  department: { type: String, required: true, trim: true, index: true },
  subject: { type: String, required: true, trim: true }, subjectCode: { type: String, required: true, trim: true, uppercase: true },
  course: { type: String, required: true, trim: true }, branch: { type: String, default: 'All', trim: true },
  semester: { type: Number, required: true, min: 1, max: 12 }, section: { type: String, default: 'All', trim: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'teachingAssignments' });
schema.index({ faculty: 1, subjectCode: 1, course: 1, semester: 1, section: 1 }, { unique: true });
module.exports = model('TeachingAssignment', schema);
