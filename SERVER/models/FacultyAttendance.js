const { Schema, model } = require('mongoose');
const schema = new Schema({
  faculty: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  inAt: Date, outAt: Date, inTime: String, outTime: String, totalMinutes: { type: Number, default: 0 },
  status: { type: String, enum: ['Present', 'Half Day', 'Absent', 'On Leave'], default: 'Present' },
  editedBy: { type: Schema.Types.ObjectId, ref: 'User' }, remarks: String,
}, { timestamps: true, collection: 'facultyAttendance' });
schema.index({ faculty: 1, date: 1 }, { unique: true });
module.exports = model('FacultyAttendance', schema);
