const router = require('express').Router();
const Notification = require('../models/Notification');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/helpers');
const { notifyUsers } = require('../utils/notify');

router.use(protect);

router.get('/', wrap(async (req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);
  res.json({ unread, items });
}));

router.post('/read-all', wrap(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  res.json({ ok: true });
}));

router.patch('/:id/read', wrap(async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { isRead: true }, { new: true });
  if (!n) throw httpError(404, 'Notification not found.');
  res.json(n);
}));

router.post('/broadcast', authorize('admin'), wrap(async (req, res) => {
  const { title, message, audience = 'student' } = req.body;
  if (!title) throw httpError(400, 'Enter a title.');
  const q = { isActive: true, ...(audience === 'all' ? {} : { role: audience }) };
  const ids = (await User.find(q).select('_id').lean()).map((u) => u._id);
  await notifyUsers(ids, { title, message, type: 'general' });
  res.json({ sentTo: ids.length });
}));
module.exports = router;
