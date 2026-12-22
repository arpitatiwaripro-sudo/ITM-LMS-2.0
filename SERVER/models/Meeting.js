const { Schema, model } = require('mongoose');
module.exports = model('Meeting', new Schema({
  title: { type: String, required: true, trim: true }, date: { type: String, required: true },
  startTime: { type: String, required: true }, endTime: { type: String, required: true },
  location: String, link: String, agenda: { type: String, trim: true }, instructions: String,
  organiserRole: String, organiserName: String, organiser: { type: Schema.Types.ObjectId, ref: 'User' },
  departments: [{ type: String }], // 'All' or department names
  status: { type: String, enum: ['scheduled', 'cancelled'], default: 'scheduled' },
}, { timestamps: true }));
