const { Schema, model } = require('mongoose');
const STATUSES = ['Submitted', 'Pending', 'Under Review', 'Forwarded', 'In Progress', 'Resolved', 'Rejected'];
const CATEGORIES = ['Academic', 'Administration', 'Maintenance', 'Bus', 'Misbehaviour', 'Fighting', 'Other'];

const schema = new Schema({
  complaintId: { type: String, unique: true, index: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  category: { type: String, enum: CATEGORIES, required: true, index: true },
  issueType: { type: String, trim: true, maxlength: 80 },
  department: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  attachment: { path: String, originalName: String, mimeType: String },
  status: { type: String, enum: STATUSES, default: 'Submitted', index: true },
  assignedDepartment: { type: String, trim: true }, // readable label shown to the student
  assignedRole: { type: String, index: true },       // designation that may see/act on it (hod, bus_incharge, dean_admin, dsw, wec, director, proctor)
  assignedDept: { type: String, trim: true },         // department, used for HOD routing
  confidential: { type: Boolean, default: false },
  responseFiles: [{ path: String, originalName: String, by: { type: Schema.Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } }],
  remarks: { type: String, trim: true, maxlength: 1000 },
  history: [{ status: String, remarks: String, assignedDepartment: String, action: String, by: { type: Schema.Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } }],
}, { timestamps: true });
schema.statics.STATUSES = STATUSES;
schema.statics.CATEGORIES = CATEGORIES;
module.exports = model('Complaint', schema);
