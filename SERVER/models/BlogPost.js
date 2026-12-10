const { Schema, model } = require('mongoose');

const blogPostSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    summary: { type: String, required: true, trim: true, maxlength: 500 },
    body: { type: String, trim: true },
    author: { type: Schema.Types.ObjectId, ref: 'User' },
    publishedAt: { type: Date, default: Date.now, index: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = model('BlogPost', blogPostSchema, 'blogPosts');
