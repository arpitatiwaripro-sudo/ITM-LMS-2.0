const { Schema, model } = require('mongoose');
module.exports = model('AttendanceLog', new Schema({
  teaching: { type: Schema.Types.ObjectId, ref: 'TeachingAssignment', required: true, index: true },
  date: { type: String, required: true }, present: [{ type: Schema.Types.ObjectId, ref: 'User' }], absent: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  markedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'attendanceLogs' }));
