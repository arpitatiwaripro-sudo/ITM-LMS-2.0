const { Schema, model } = require('mongoose');

const schema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  bus: { type: Schema.Types.ObjectId, ref: 'Bus', required: true, index: true },
  stop: { type: String, trim: true },
  pickupLocation: { type: String, trim: true },
  pickupTime: { type: String, trim: true },
  userType: { type: String, enum: ['student', 'faculty'] },
  reportingTime: { type: String, trim: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'busAssignments' });
schema.pre('validate', async function (next) { try { const u = await require('./User').findById(this.student).select('role').lean(); if (u) this.userType = u.role === 'faculty' ? 'faculty' : 'student'; next(); } catch (e) { next(e); } });
module.exports = model('BusAssignment', schema);
