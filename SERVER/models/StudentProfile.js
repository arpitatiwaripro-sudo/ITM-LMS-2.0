const { Schema, model } = require('mongoose');
const person = { name: { type: String, trim: true }, relation: { type: String, trim: true }, phone: { type: String, trim: true } };

const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  enrollmentNo: { type: String, uppercase: true, trim: true, index: true },
  rollNo: { type: String, trim: true },
  course: { type: String, trim: true, index: true },
  branch: { type: String, trim: true },
  department: { type: String, trim: true },
  semester: { type: Number, min: 1, max: 12, index: true },
  section: { type: String, trim: true, default: 'A' },
  batch: { type: String, trim: true },
  session: { type: String, trim: true },
  dob: Date,
  gender: { type: String, enum: ['Male', 'Female', 'Other', ''], default: '' },
  phone: { type: String, trim: true },
  guardian: person,
  emergencyContact: person,
  address: { type: String, trim: true, maxlength: 400 },
  photoUrl: String,
}, { timestamps: true, collection: 'studentProfiles' });
module.exports = model('StudentProfile', schema);
