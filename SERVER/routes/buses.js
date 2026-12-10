const router = require('express').Router();
const Bus = require('../models/Bus');
const BusAssignment = require('../models/BusAssignment');
const { protect, authorize } = require('../middleware/auth');
const crud = require('../utils/crud');
const { wrap } = require('../utils/helpers');

router.get('/me', protect, authorize('student'), wrap(async (req, res) => {
  const a = await BusAssignment.findOne({ student: req.user._id }).populate('bus').lean();
  res.json(a || null);
}));

const admin = { read: ['admin'], write: ['admin'] };
router.use('/assignments', protect, crud(BusAssignment, { ...admin, fields: ['student', 'bus', 'stop', 'pickupLocation', 'pickupTime'], populate: [{ path: 'student', select: 'name enrollmentNo' }, { path: 'bus', select: 'busNumber route' }], filters: ['bus'] }));
router.use('/', protect, crud(Bus, { ...admin, read: ['admin', 'faculty'], fields: ['busNumber', 'registrationNo', 'route', 'routeDetails', 'stops', 'dropLocation', 'driver', 'coordinator'], sort: { busNumber: 1 }, search: ['busNumber', 'route'] }));
module.exports = router;
