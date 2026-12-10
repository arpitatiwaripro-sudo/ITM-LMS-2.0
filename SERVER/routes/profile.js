const router = require('express').Router();
const path = require('path');
const StudentProfile = require('../models/StudentProfile');
const { protect, authorize } = require('../middleware/auth');
const { upload, removeFile } = require('../middleware/upload');
const { wrap, pick, httpError } = require('../utils/helpers');

router.use(protect, authorize('student'));

router.get('/me', wrap(async (req, res) => {
  const profile = await StudentProfile.findOne({ user: req.user._id }).lean();
  res.json({ user: { name: req.user.name, email: req.user.email, enrollmentNo: req.user.enrollmentNo }, profile });
}));

// Students may change only these personal details. Academic fields are admin-only (see routes/users.js).
router.patch('/me', wrap(async (req, res) => {
  const data = pick(req.body, ['phone', 'gender', 'dob', 'address', 'guardian', 'emergencyContact']);
  const profile = await StudentProfile.findOneAndUpdate({ user: req.user._id }, data, { new: true, runValidators: true });
  if (!profile) throw httpError(404, 'Your profile has not been set up yet. Contact the administrator.');
  res.json(profile);
}));

router.post('/me/photo', upload('profile', 'image'), wrap(async (req, res) => {
  if (!req.file) throw httpError(400, 'Choose an image (JPG, PNG or WEBP, max 3 MB).');
  const profile = await StudentProfile.findOne({ user: req.user._id });
  if (!profile) throw httpError(404, 'Your profile has not been set up yet.');
  if (profile.photoUrl) removeFile(profile.photoUrl.replace('/uploads/', ''));
  profile.photoUrl = `/uploads/profile/${req.file.filename}`;
  await profile.save();
  res.json({ photoUrl: profile.photoUrl });
}));
module.exports = router;
