const { Schema, model } = require('mongoose');
module.exports = model('SalaryProfile', new Schema({
  faculty: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  basicSalary: { type: Number, required: true, min: 0 }, allowances: { type: Number, default: 0, min: 0 },
  increments: [{ amount: Number, effectiveDate: Date, remarks: String, by: { type: Schema.Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } }],
}, { timestamps: true, collection: 'salaryProfiles' }));
