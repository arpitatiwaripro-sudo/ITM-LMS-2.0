// DEMO payment gateway simulation. No real money, no card/UPI/bank details are received or stored,
// and real fee records are never changed.
const router = require('express').Router();
const crypto = require('crypto');
const DemoPayment = require('../models/DemoPayment');
const FeeRecord = require('../models/FeeRecord');
const StudentProfile = require('../models/StudentProfile');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/helpers');
const { demoReceiptPdf } = require('../utils/pdf');

router.use(protect, authorize('student'));
const METHODS = ['UPI', 'Debit Card', 'Credit Card', 'Net Banking', 'Wallet'];
// Fee rule used in the demo: pay any amount from Rs. 500 (or the whole balance if it is lower) up to the balance
const rule = (rec) => { const due = rec.amount - rec.paidAmount; return { due, min: Math.min(500, due), max: due }; };

router.get('/rules/:feeRecord', wrap(async (req, res) => {
  const rec = await FeeRecord.findOne({ _id: req.params.feeRecord, student: req.user._id });
  if (!rec) throw httpError(404, 'Fee record not found.');
  res.json({ ...rule(rec), methods: METHODS });
}));

router.post('/', wrap(async (req, res) => {
  const { feeRecord, method } = req.body, amount = Number(req.body.amount);
  const rec = await FeeRecord.findOne({ _id: feeRecord, student: req.user._id });
  if (!rec) throw httpError(404, 'Fee record not found.');
  if (!METHODS.includes(method)) throw httpError(400, 'Choose a payment method.');
  const r = rule(rec);
  if (r.due <= 0) throw httpError(400, 'Nothing is due on this fee.');
  if (!(amount >= r.min && amount <= r.max)) throw httpError(400, `Amount must be between Rs. ${r.min} and Rs. ${r.max}.`);
  res.status(201).json(await DemoPayment.create({ student: req.user._id, feeRecord: rec._id, amount, method }));
}));

// outcome: success | failed | cancelled (chosen on the demo screen, so every scenario can be tested)
router.post('/:id/complete', wrap(async (req, res) => {
  const p = await DemoPayment.findOne({ _id: req.params.id, student: req.user._id });
  if (!p) throw httpError(404, 'Payment not found.');
  if (p.status !== 'initiated') throw httpError(409, 'This demo payment is already finished.');
  const outcome = req.body.outcome;
  if (!['success', 'failed', 'cancelled'].includes(outcome)) throw httpError(400, 'Invalid outcome.');
  p.status = outcome; p.completedAt = new Date();
  p.demoTxnId = `DEMO-TXN-${Date.now().toString(36).toUpperCase()}${crypto.randomInt(100, 999)}`;
  if (outcome === 'success') p.demoReceiptNo = `DEMO-RCPT-${Date.now().toString(36).toUpperCase()}`;
  if (outcome === 'failed') p.failureReason = 'Simulated bank decline (demo)';
  await p.save();
  res.json(p);
}));

router.get('/mine', wrap(async (req, res) => res.json(await DemoPayment.find({ student: req.user._id }).sort({ createdAt: -1 }).populate('feeRecord', 'category semester').lean())));

router.get('/:id/receipt', wrap(async (req, res) => {
  const p = await DemoPayment.findOne({ _id: req.params.id, student: req.user._id, status: 'success' }).populate('feeRecord');
  if (!p) throw httpError(404, 'No successful demo payment found.');
  const [student, profile] = await Promise.all([User.findById(req.user._id).lean(), StudentProfile.findOne({ user: req.user._id }).lean()]);
  demoReceiptPdf(res, { payment: p, record: p.feeRecord, student, profile });
}));
module.exports = router;
