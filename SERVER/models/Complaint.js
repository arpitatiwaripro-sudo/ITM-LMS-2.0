const { Schema, model } = require('mongoose');
const STATUSES = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'];

const schema = new Schema({
  complaintId: { type: String, unique: true, index: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  category: { type: String, enum: ['Academic', 'Administration', 'Maintenance'], required: true, index: true },
  issueType: { type: String, trim: true, maxlength: 80 },
  department: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  attachment: { path: String, originalName: String, mimeType: String },
  status: { type: String, enum: STATUSES, default: 'Submitted', index: true },
  assignedDepartment: { type: String, trim: true },
  remarks: { type: String, trim: true, maxlength: 1000 },
  history: [{ status: String, remarks: String, assignedDepartment: String, by: { type: Schema.Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } }],
}, { timestamps: true });
schema.statics.STATUSES = STATUSES;
module.exports = model('Complaint', schema);
