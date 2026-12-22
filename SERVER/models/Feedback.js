const { Schema, model } = require('mongoose');
module.exports = model('Feedback', new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['academic', 'college'], required: true, index: true },
  topic: { type: String, required: true, trim: true },       // academic: area; college: facility
  subject: { type: String, trim: true }, facultyName: { type: String, trim: true },
  department: { type: String, trim: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  suggestion: { type: String, trim: true, maxlength: 1500 },
  anonymous: { type: Boolean, default: false },
}, { timestamps: true }));
