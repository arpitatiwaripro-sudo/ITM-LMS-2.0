const { Schema, model } = require('mongoose');
const schema = new Schema({
  faculty: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
  basic: { type: Number, required: true, min: 0 }, allowances: { type: Number, default: 0 }, gross: Number,
  deductions: [{ reason: { type: String, required: true }, amount: { type: Number, required: true, min: 0 } }],
  charges: [{ type: { type: String, enum: ['Bus charges', 'Event charges', 'Fine', 'Other'], required: true }, amount: { type: Number, required: true, min: 0 }, remarks: String }],
  net: Number, status: { type: String, enum: ['Pending', 'Paid'], default: 'Pending' }, paidOn: Date,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'salaryRecords' });
schema.index({ faculty: 1, month: 1 }, { unique: true });
schema.pre('validate', function (next) {
  this.gross = this.basic + (this.allowances || 0);
  const d = this.deductions.reduce((s, x) => s + x.amount, 0), c = this.charges.reduce((s, x) => s + x.amount, 0);
  this.net = this.gross - d - c;
  if (this.net < 0) return next(new Error('Deductions and charges are more than the gross salary.'));
  if (this.status === 'Paid' && !this.paidOn) this.paidOn = new Date();
  next();
});
module.exports = model('SalaryRecord', schema);
