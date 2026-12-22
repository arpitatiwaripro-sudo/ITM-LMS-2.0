const { Schema, model } = require('mongoose');
module.exports = model('BusHistory', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  fromBus: { type: Schema.Types.ObjectId, ref: 'Bus' }, toBus: { type: Schema.Types.ObjectId, ref: 'Bus' },
  reason: { type: String, required: true, trim: true }, changedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'busHistory' }));
