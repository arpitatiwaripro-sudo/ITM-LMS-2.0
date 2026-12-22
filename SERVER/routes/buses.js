const router = require('express').Router();
const Bus = require('../models/Bus');
const BusAssignment = require('../models/BusAssignment');
const BusHistory = require('../models/BusHistory');
const Complaint = require('../models/Complaint');
const { protect, authorize } = require('../middleware/auth');
const crud = require('../utils/crud');
const { wrap, httpError } = require('../utils/helpers');
const { notifyUsers } = require('../utils/notify');

const STAFF = ['admin', 'bus_incharge'];
router.use(protect);

// Students and faculty (ID login) see their own bus
router.get('/me', authorize('student', 'faculty'), wrap(async (req, res) => {
  res.json((await BusAssignment.findOne({ student: req.user._id }).populate('bus').lean()) || null);
}));

router.get('/dashboard', authorize(...STAFF), wrap(async (req, res) => {
  const [total, available, unavailable, students, faculty, assignedBuses, complaints] = await Promise.all([
    Bus.countDocuments(), Bus.countDocuments({ status: 'available' }), Bus.countDocuments({ status: 'unavailable' }),
    BusAssignment.countDocuments({ userType: 'student' }), BusAssignment.countDocuments({ userType: 'faculty' }),
    BusAssignment.distinct('bus'), Complaint.countDocuments({ assignedRole: 'bus_incharge', status: { $nin: ['Resolved', 'Rejected'] } }),
  ]);
  res.json({ total, available, unavailable, assigned: assignedBuses.length, students, faculty, pendingComplaints: complaints });
}));

router.get('/availability', authorize(...STAFF), wrap(async (req, res) => {
  const buses = await Bus.find().sort({ busNumber: 1 }).lean();
  const counts = await BusAssignment.aggregate([{ $group: { _id: '$bus', n: { $sum: 1 } } }]);
  const m = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json(buses.map((b) => ({ ...b, assignedCount: m.get(String(b._id)) || 0 })));
}));

// Swap: move everyone (or selected people) from an unavailable bus to an available bus, keeping history.
router.post('/swap', authorize(...STAFF), wrap(async (req, res) => {
  const { fromBus, toBus, reason, userIds, markUnavailable } = req.body;
  if (!fromBus || !toBus || fromBus === toBus) throw httpError(400, 'Choose two different buses.');
  if (!reason || !String(reason).trim()) throw httpError(400, 'Enter the reason for the swap.');
  const [from, to] = await Promise.all([Bus.findById(fromBus), Bus.findById(toBus)]);
  if (!from || !to) throw httpError(404, 'Bus not found.');
  if (to.status !== 'available') throw httpError(400, 'The new bus is not available.');
  const q = { bus: from._id, ...(Array.isArray(userIds) && userIds.length ? { student: { $in: userIds } } : {}) };
  const list = await BusAssignment.find(q);
  if (!list.length) throw httpError(400, 'No one is assigned to that bus.');
  for (const a of list) {
    await BusHistory.create({ user: a.student, fromBus: from._id, toBus: to._id, reason, changedBy: req.user._id });
    a.bus = to._id; await a.save();
  }
  if (markUnavailable) { from.status = 'unavailable'; await from.save(); }
  await notifyUsers(list.map((a) => a.student), { title: 'Your bus has changed', message: `Now: bus ${to.busNumber} (${to.route}). Reason: ${reason}`, type: 'general', link: req.body.link || '/bus' });
  res.json({ moved: list.length });
}));

router.get('/history', authorize(...STAFF), wrap(async (req, res) => {
  res.json(await BusHistory.find().sort({ createdAt: -1 }).limit(300).populate('user', 'name enrollmentNo employeeId role').populate('fromBus toBus', 'busNumber route').populate('changedBy', 'name').lean());
}));

const staff = { read: STAFF, write: STAFF };
router.use('/assignments', crud(BusAssignment, { ...staff, ownerOnly: false, fields: ['student', 'bus', 'stop', 'pickupLocation', 'pickupTime', 'reportingTime'], populate: [{ path: 'student', select: 'name enrollmentNo employeeId role' }, { path: 'bus', select: 'busNumber route status' }], filters: ['bus', 'userType'] }));
router.use('/', crud(Bus, { ...staff, read: [...STAFF, 'faculty'], ownerOnly: false, fields: ['busNumber', 'registrationNo', 'route', 'routeDetails', 'stops', 'dropLocation', 'driver', 'coordinator', 'status'], sort: { busNumber: 1 }, search: ['busNumber', 'route'] }));
module.exports = router;
