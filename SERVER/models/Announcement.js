const { Schema, model } = require('mongoose');

const announcementSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    summary: { type: String, required: true, trim: true, maxlength: 500 },
    body: { type: String, trim: true },
    postedByName: { type: String, trim: true },
    publishedAt: { type: Date, default: Date.now, index: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = model('Announcement', announcementSchema);
