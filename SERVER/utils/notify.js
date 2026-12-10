const Notification = require('../models/Notification');
const User = require('../models/User');

exports.notifyUsers = async (userIds, { title, message, type = 'general', link, key }) => {
  if (!userIds?.length) return;
  try {
    if (key) {
      await Promise.all(userIds.map((u) => Notification.updateOne({ user: u, key }, { $setOnInsert: { user: u, title, message, type, link, key } }, { upsert: true })));
    } else {
      await Notification.insertMany(userIds.map((u) => ({ user: u, title, message, type, link })));
    }
  } catch (e) { console.error('Notification error:', e.message); } // never block the main action
};

exports.notifyAllStudents = async (payload) => {
  const ids = (await User.find({ role: 'student', isActive: true }).select('_id').lean()).map((u) => u._id);
  return exports.notifyUsers(ids, payload);
};
