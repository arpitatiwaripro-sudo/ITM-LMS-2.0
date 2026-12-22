// Generic designation dashboards. A user can only open panels for designations they hold (admin has no automatic access).
const router = require('express').Router();
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const PanelRecord = require('../models/PanelRecord');
const Complaint = require('../models/Complaint');
const crud = require('../utils/crud');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/helpers');
const { PANELS } = require('../utils/panels');
const { deptsOf } = require('../utils/roles');

router.use(protect);
const guard = (req, res, next) => (PANELS[req.params.role] && req.roles.includes(req.params.role) ? next() : next(httpError(403, 'You do not have permission to do this.')));

router.get('/:role/config', guard, (req, res) => res.json(PANELS[req.params.role]));

router.get('/:role/summary', guard, wrap(async (req, res) => {
  const role = req.params.role;
  const [students, faculty, departments, open] = await Promise.all([
    User.countDocuments({ role: 'student', isActive: true }), User.countDocuments({ role: 'faculty', isActive: true }), StudentProfile.distinct('department'),
    Complaint.countDocuments({ assignedRole: role, status: { $nin: ['Resolved', 'Rejected'] } }),
  ]);
  const counts = await PanelRecord.aggregate([{ $match: { panelRole: role } }, { $group: { _id: '$section', n: { $sum: 1 } } }]);
  res.json({ students, faculty, departments: departments.filter(Boolean).length, openComplaints: open, sections: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
}));

router.use('/:role/records', guard, (req, res, next) => {
  const role = req.params.role; // captured now: req.params changes once the request enters the inner router
  crud(PanelRecord, {
    read: [role], write: [role], ownerOnly: false, filters: ['section'], sort: { createdAt: -1 },
    fields: ['section', 'title', 'description', 'date', 'owner', 'value', 'status', 'department'],
    force: () => ({ panelRole: role }), queryHook: (r, q) => { q.panelRole = role; }, canTouch: (doc) => doc.panelRole === role,
  })(req, res, next);
});
module.exports = router;
