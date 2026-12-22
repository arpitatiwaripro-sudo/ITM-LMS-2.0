const { Schema, model } = require('mongoose');
// DEMO payments only. Never touches real fee records and never stores card/UPI/bank details.
module.exports = model('DemoPayment', new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  feeRecord: { type: Schema.Types.ObjectId, ref: 'FeeRecord', required: true },
  amount: { type: Number, required: true, min: 1 },
  method: { type: String, enum: ['UPI', 'Debit Card', 'Credit Card', 'Net Banking', 'Wallet'], required: true },
  status: { type: String, enum: ['initiated', 'success', 'failed', 'cancelled'], default: 'initiated' },
  demoTxnId: String, demoReceiptNo: String, failureReason: String, completedAt: Date,
}, { timestamps: true, collection: 'demoPayments' }));
