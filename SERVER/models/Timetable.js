const { Schema, model } = require('mongoose');

const schema = new Schema({
  course: { type: String, required: true, trim: true },
  branch: { type: String, default: 'All', trim: true },
  semester: { type: Number, required: true, min: 1, max: 12 },
  section: { type: String, default: 'All', trim: true },
  day: { type: String, enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  subject: { type: String, required: true, trim: true },
  subjectCode: { type: String, required: true, trim: true, uppercase: true },
  faculty: { type: String, required: true, trim: true },
  classroom: { type: String, trim: true },
  department: { type: String, trim: true, index: true },
  facultyUser: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.index({ course: 1, semester: 1, section: 1, day: 1 });
module.exports = model('Timetable', schema);
