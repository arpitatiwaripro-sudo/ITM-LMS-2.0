const { Schema, model } = require('mongoose');

const schema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  type: { type: String, enum: ['Notes', 'PDF', 'PPT', 'Question Paper', 'Important Questions', 'Reference', 'Video'], required: true, index: true },
  department: { type: String, required: true, trim: true },
  course: { type: String, required: true, trim: true },
  semester: { type: Number, required: true, min: 1, max: 12, index: true },
  subject: { type: String, required: true, trim: true, index: true },
  unit: { type: String, trim: true },
  description: { type: String, trim: true, maxlength: 500 },
  facultyName: { type: String, trim: true },
  videoUrl: { type: String, trim: true },
  file: { path: String, originalName: String, mimeType: String },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'studyMaterials' });
schema.pre('validate', function (next) {
  if (this.type === 'Video' ? !this.videoUrl : !this.file?.path) return next(new Error(this.type === 'Video' ? 'A video link is required.' : 'Please attach a file.'));
  next();
});
module.exports = model('StudyMaterial', schema);
