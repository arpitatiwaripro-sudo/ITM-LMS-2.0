const { Schema, model } = require('mongoose');

const schema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  semester: { type: Number, required: true, min: 1, max: 12 },
  session: { type: String, trim: true },
  category: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  paidAmount: { type: Number, default: 0, min: 0 },
  dueDate: Date,
  status: { type: String, enum: ['Pending', 'Partial', 'Paid'], default: 'Pending' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'feeRecords' });
schema.index({ student: 1, semester: 1 });
schema.pre('validate', function (next) {
  if (this.paidAmount > this.amount) return next(new Error('Paid amount cannot exceed the fee amount.'));
  this.status = this.paidAmount <= 0 ? 'Pending' : this.paidAmount >= this.amount ? 'Paid' : 'Partial';
  next();
});
module.exports = model('FeeRecord', schema);
