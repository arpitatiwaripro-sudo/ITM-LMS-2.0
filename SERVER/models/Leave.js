const { Schema, model } = require('mongoose');
module.exports = model('Leave', new Schema({
  faculty: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['Casual', 'Sick', 'Earned', 'Maternity/Paternity', 'Duty', 'Unpaid', 'Other'], required: true },
  startDate: { type: Date, required: true }, endDate: { type: Date, required: true },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  attachment: { path: String, originalName: String },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'], default: 'Pending', index: true },
  remarks: String, decidedBy: { type: Schema.Types.ObjectId, ref: 'User' }, decidedAt: Date,
}, { timestamps: true }));
