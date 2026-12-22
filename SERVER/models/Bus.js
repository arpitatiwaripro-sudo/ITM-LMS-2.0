const { Schema, model } = require('mongoose');
const contact = { name: { type: String, trim: true }, phone: { type: String, trim: true } };

module.exports = model('Bus', new Schema({
  busNumber: { type: String, required: true, unique: true, trim: true },
  registrationNo: { type: String, trim: true },
  route: { type: String, required: true, trim: true },
  routeDetails: { type: String, trim: true },
  stops: [{ name: { type: String, required: true, trim: true }, pickupTime: { type: String, trim: true } }],
  dropLocation: { type: String, trim: true },
  driver: contact,
  coordinator: contact,
  status: { type: String, enum: ['available', 'unavailable'], default: 'available', index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
