const { Schema, model } = require('mongoose');

module.exports = model('FeeReceipt', new Schema({
  receiptNo: { type: String, required: true, unique: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  feeRecord: { type: Schema.Types.ObjectId, ref: 'FeeRecord', required: true },
  amount: { type: Number, required: true, min: 1 },
  paymentDate: { type: Date, required: true },
  transactionId: { type: String, trim: true, unique: true, sparse: true },
  mode: { type: String, enum: ['Cash', 'UPI', 'Card', 'Net Banking', 'Cheque', 'DD', 'Other'], default: 'Other' },
  verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'feeReceipts' }));
