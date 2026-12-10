const { Schema, model } = require('mongoose');

const activitySchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    type: { type: String, enum: ['Workshop', 'Seminar', 'Event', 'Student Activity'], required: true },
    description: { type: String, trim: true, maxlength: 500 },
    startsAt: { type: Date, required: true, index: true },
    venue: { type: String, trim: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = model('Activity', activitySchema);
