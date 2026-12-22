const router = require('express').Router();
const crypto = require('crypto');
const FeeRecord = require('../models/FeeRecord');
const FeeReceipt = require('../models/FeeReceipt');
const StudentProfile = require('../models/StudentProfile');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const crud = require('../utils/crud');
const { wrap, str, httpError } = require('../utils/helpers');
const { notifyUsers } = require('../utils/notify');
const { receiptPdf, feeSlipPdf } = require('../utils/pdf');

router.use(protect);

router.get('/me', authorize('student'), wrap(async (req, res) => {
  const [records, receipts] = await Promise.all([
    FeeRecord.find({ student: req.user._id }).sort({ semester: -1, dueDate: 1 }).lean(),
    FeeReceipt.find({ student: req.user._id }).sort({ paymentDate: -1 }).populate('feeRecord', 'category semester').lean(),
  ]);
  const total = records.reduce((s, r) => s + r.amount, 0), paid = records.reduce((s, r) => s + r.paidAmount, 0);
  const upcoming = records.filter((r) => r.amount > r.paidAmount && r.dueDate).sort((a, b) => a.dueDate - b.dueDate);
  res.json({ summary: { total, paid, pending: total - paid, nextDueDate: upcoming[0]?.dueDate || null }, upcoming, records, receipts });
}));

async function who(req, studentId) {
  const id = (req.roles.includes('admin') || req.roles.includes('accounts')) && studentId ? studentId : req.user._id;
  const [student, profile] = await Promise.all([User.findById(id).lean(), StudentProfile.findOne({ user: id }).lean()]);
  return { id, student, profile };
}

router.get('/receipts/:id/pdf', wrap(async (req, res) => {
  const receipt = await FeeReceipt.findById(req.params.id).lean();
  if (!receipt) throw httpError(404, 'Receipt not found.');
  if (!req.roles.includes('admin') && !req.roles.includes('accounts') && String(receipt.student) !== String(req.user._id)) throw httpError(403, 'You do not have permission to do this.');
  const [record, { student, profile }] = await Promise.all([FeeRecord.findById(receipt.feeRecord).lean(), who(req, String(receipt.student))]);
  receiptPdf(res, { receipt, record, student, profile });
}));

router.get('/slip/pdf', wrap(async (req, res) => {
  const semester = parseInt(str(req.query.semester), 10);
  if (!semester) throw httpError(400, 'Choose a semester.');
  const { id, student, profile } = await who(req, str(req.query.student));
  const records = await FeeRecord.find({ student: id, semester }).sort({ dueDate: 1 }).lean();
  if (!records.length) throw httpError(404, 'No fee records for this semester.');
  const receipts = await FeeReceipt.find({ feeRecord: { $in: records.map((r) => r._id) } }).sort({ paymentDate: 1 }).lean();
  feeSlipPdf(res, { records, receipts, student, profile, semester });
}));

// Admin records a verified payment: updates the fee record, creates a receipt, notifies the student
router.post('/records/:id/payments', authorize('admin', 'accounts'), wrap(async (req, res) => {
  const record = await FeeRecord.findById(req.params.id);
  if (!record) throw httpError(404, 'Fee record not found.');
  const amount = Number(req.body.amount), due = record.amount - record.paidAmount;
  if (!(amount > 0)) throw httpError(400, 'Enter a payment amount.');
  if (amount > due) throw httpError(400, `Amount is more than the remaining Rs. ${due}.`);
  const paymentDate = req.body.paymentDate ? new Date(req.body.paymentDate) : new Date();
  if (Number.isNaN(paymentDate.getTime())) throw httpError(400, 'Invalid payment date.');
  const receipt = await FeeReceipt.create({
    receiptNo: `RCPT-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase()}${crypto.randomInt(10, 99)}`,
    student: record.student, feeRecord: record._id, amount, paymentDate,
    transactionId: str(req.body.transactionId), mode: req.body.mode || 'Other', verifiedBy: req.user._id,
  });
  record.paidAmount += amount;
  await record.save();
  await notifyUsers([record.student], { title: 'Payment recorded', message: `Rs. ${amount} received for ${record.category}. Receipt ${receipt.receiptNo}.`, type: 'fee', link: '/fees' });
  res.status(201).json(receipt);
}));

router.use('/records', crud(FeeRecord, {
  read: ['admin', 'accounts'], write: ['admin', 'accounts'], ownerOnly: false, fields: ['student', 'semester', 'session', 'category', 'amount', 'dueDate'],
  populate: { path: 'student', select: 'name enrollmentNo' }, filters: ['student', 'semester'], sort: { createdAt: -1 },
  afterCreate: (d) => notifyUsers([d.student], { title: 'New fee added', message: `${d.category}: Rs. ${d.amount}`, type: 'fee', link: '/fees' }),
}));
module.exports = router;
