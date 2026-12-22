const { Schema, model } = require('mongoose');
// Generic records for designation dashboards (alumni database, research projects, case notes ...).
module.exports = model('PanelRecord', new Schema({
  panelRole: { type: String, required: true, index: true }, section: { type: String, required: true, index: true },
  department: { type: String, trim: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 200 }, description: { type: String, trim: true, maxlength: 2000 },
  date: Date, owner: { type: String, trim: true }, value: { type: String, trim: true },
  status: { type: String, enum: ['Open', 'In Progress', 'Closed'], default: 'Open' },
  isDemo: { type: Boolean, default: false }, createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'panelRecords' }));
