const router = require('express').Router();
const User = require('../models/User');
const FeeRecord = require('../models/FeeRecord');
const FeeReceipt = require('../models/FeeReceipt');
const SalaryProfile = require('../models/SalaryProfile');
const SalaryRecord = require('../models/SalaryRecord');
const { protect, authorize } = require('../middleware/auth');
const crud = require('../utils/crud');
const { wrap, httpError, str } = require('../utils/helpers');
const { notifyUsers } = require('../utils/notify');

router.use(protect, authorize('accounts'));
const thisMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);

router.get('/dashboard', wrap(async (req, res) => {
  const [students, faculty, fees, payable, recentReceipts, recentSalary] = await Promise.all([
    User.countDocuments({ role: 'student', isActive: true }), User.countDocuments({ role: 'faculty', isActive: true }),
    FeeRecord.find().select('amount paidAmount').lean(),
    SalaryRecord.aggregate([{ $match: { month: thisMonth(), status: 'Pending' } }, { $group: { _id: null, net: { $sum: '$net' } } }]),
    FeeReceipt.find().sort({ createdAt: -1 }).limit(5).populate('student', 'name enrollmentNo').lean(),
    SalaryRecord.find().sort({ createdAt: -1 }).limit(5).populate('faculty', 'name employeeId').lean(),
  ]);
  const f = { total: fees.reduce((x, r) => x + r.amount, 0), paid: fees.reduce((x, r) => x + (r.paidAmount || 0), 0) };
  res.json({ students, faculty, totalFees: f.total, collected: f.paid, pendingFees: f.total - f.paid, salaryPayableThisMonth: payable[0]?.net || 0, month: thisMonth(),
    recent: [...recentReceipts.map((r) => ({ at: r.createdAt, text: `Fee receipt ${r.receiptNo}: ${r.student?.name} paid Rs. ${r.amount}` })), ...recentSalary.map((r) => ({ at: r.createdAt, text: `Salary ${r.month}: ${r.faculty?.name}, net Rs. ${r.net} (${r.status})` }))].sort((a, b) => b.at - a.at).slice(0, 8) });
}));

router.get('/faculty', wrap(async (req, res) => {
  const list = await User.find({ role: 'faculty', isActive: true }).select('name employeeId department').sort({ name: 1 }).lean();
  const profiles = await SalaryProfile.find({ faculty: { $in: list.map((u) => u._id) } }).lean();
  const m = new Map(profiles.map((p) => [String(p.faculty), p]));
  res.json(list.map((u) => ({ ...u, basicSalary: m.get(String(u._id))?.basicSalary, allowances: m.get(String(u._id))?.allowances })));
}));

router.put('/salary/profile/:faculty', wrap(async (req, res) => {
  const basic = Number(req.body.basicSalary), allow = Number(req.body.allowances || 0);
  if (!(basic >= 0) || !(allow >= 0)) throw httpError(400, 'Enter valid salary amounts.');
  if (!(await User.exists({ _id: req.params.faculty, role: 'faculty' }))) throw httpError(404, 'Faculty not found.');
  res.json(await SalaryProfile.findOneAndUpdate({ faculty: req.params.faculty }, { basicSalary: basic, allowances: allow }, { upsert: true, new: true, runValidators: true }));
}));
router.post('/salary/increments', wrap(async (req, res) => {
  const { faculty, effectiveDate, remarks } = req.body, amount = Number(req.body.amount);
  const p = await SalaryProfile.findOne({ faculty });
  if (!p) throw httpError(400, 'Set this faculty member\'s basic salary first.');
  if (!(amount > 0)) throw httpError(400, 'Enter the increment amount.');
  if (!effectiveDate) throw httpError(400, 'Enter the effective date.');
  p.increments.push({ amount, effectiveDate, remarks, by: req.user._id }); p.basicSalary += amount; await p.save();
  await notifyUsers([faculty], { title: 'Salary increment recorded', message: `+Rs. ${amount} effective ${new Date(effectiveDate).toLocaleDateString('en-IN')}`, type: 'general', link: '/faculty' });
  res.status(201).json(p);
}));

// Monthly salary records. Basic/allowances come from the profile at the time of creation.
router.post('/salary/records', wrap(async (req, res) => {
  const { faculty, month, deductions, charges, status } = req.body;
  const p = await SalaryProfile.findOne({ faculty });
  if (!p) throw httpError(400, 'Set this faculty member\'s basic salary first.');
  const r = await SalaryRecord.create({ faculty, month, basic: p.basicSalary, allowances: p.allowances, deductions: deductions || [], charges: charges || [], status: status || 'Pending', createdBy: req.user._id });
  await notifyUsers([faculty], { title: `Salary for ${month} added`, message: `Net: Rs. ${r.net}`, type: 'general', link: '/faculty' });
  res.status(201).json(r);
}));
router.put('/salary/records/:id', wrap(async (req, res) => {
  const r = await SalaryRecord.findById(req.params.id);
  if (!r) throw httpError(404, 'Record not found.');
  ['deductions', 'charges', 'status'].forEach((k) => { if (req.body[k] !== undefined) r[k] = req.body[k]; });
  if (r.status === 'Paid' && !r.paidOn) r.paidOn = new Date();
  await r.save(); res.json(r);
}));
router.get('/salary/records', wrap(async (req, res) => {
  const q = {}; const f = str(req.query.faculty), m = str(req.query.month); if (f) q.faculty = f; if (m) q.month = m;
  res.json(await SalaryRecord.find(q).sort({ month: -1 }).limit(300).populate('faculty', 'name employeeId').lean());
}));
router.delete('/salary/records/:id', wrap(async (req, res) => {
  const r = await SalaryRecord.findById(req.params.id);
  if (!r) throw httpError(404, 'Record not found.');
  if (r.status === 'Paid') throw httpError(409, 'Paid salary records cannot be deleted.');
  await r.deleteOne(); res.json({ ok: true });
}));
module.exports = router;
