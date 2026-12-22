const { Schema, model } = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
  enrollmentNo: { type: String, uppercase: true, trim: true, unique: true, sparse: true },
  employeeId: { type: String, uppercase: true, trim: true, unique: true, sparse: true },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, enum: ['student', 'faculty', 'admin'], default: 'student', index: true },
  department: { type: String, trim: true },
  // Second identity: "designation login" (email + its own password) opens the panel for these designations
  designationEmail: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
  designationPassword: { type: String, minlength: 8, select: false },
  designations: [{ role: { type: String, enum: require('../utils/roles').DESIGNATIONS, required: true }, department: { type: String, trim: true }, _id: false }],
  isActive: { type: Boolean, default: true },
  isDemo: { type: Boolean, default: false },
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12);
  if (this.isModified('designationPassword') && this.designationPassword) this.designationPassword = await bcrypt.hash(this.designationPassword, 12);
  next();
});
userSchema.methods.matches = function (plain) { return bcrypt.compare(plain, this.password); };
userSchema.methods.matchesDesignation = function (plain) { return this.designationPassword ? bcrypt.compare(plain, this.designationPassword) : false; };
module.exports = model('User', userSchema);
