const { Schema, model } = require('mongoose');

module.exports = model('BusAssignment', new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  bus: { type: Schema.Types.ObjectId, ref: 'Bus', required: true, index: true },
  stop: { type: String, trim: true },
  pickupLocation: { type: String, trim: true },
  pickupTime: { type: String, trim: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'busAssignments' }));
