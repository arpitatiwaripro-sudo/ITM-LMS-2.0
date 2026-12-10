const { Schema, model } = require('mongoose');

const galleryImageSchema = new Schema(
  {
    imageUrl: { type: String, required: true, trim: true },
    caption: { type: String, trim: true, maxlength: 160 },
    altText: { type: String, trim: true, maxlength: 160 },
    sortOrder: { type: Number, default: 0, index: true },
    isActive: { type: Boolean, default: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = model('GalleryImage', galleryImageSchema, 'galleryImages');
