const router = require('express').Router();
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const { protect, authorize } = require('../middleware/auth');
const { wrap, pick, httpError } = require('../utils/helpers');
const { studentScope, studentsOfClass } = require('../utils/scope');
const { notifyUsers } = require('../utils/notify');

router.use(protect);
const FIELDS = ['title', 'subject', 'course', 'branch', 'semester', 'section', 'date', 'startTime', 'durationMinutes', 'faculty', 'attemptLimit'];
const staffAuth = authorize('faculty', 'admin');
const startAt = (q) => new Date(`${new Date(q.date).toISOString().slice(0, 10)}T${q.startTime}:00+05:30`);
const closeAt = (q) => new Date(startAt(q).getTime() + 24 * 3600 * 1000 - 1); // open from start time until end of that day... see window()
const window = (q) => { const s = startAt(q); const day = new Date(`${new Date(q.date).toISOString().slice(0, 10)}T23:59:59+05:30`); return { opens: s, closes: new Date(Math.max(day.getTime(), s.getTime() + (q.durationMinutes || 30) * 60000)) }; };
const maxOf = (q) => q.questions.reduce((s, x) => s + x.marks, 0);
const stripAnswers = (q) => ({ ...q, questions: q.questions.map(({ correct, ...x }) => x) });

function validate(q) {
  const errs = [];
  if (!q.questions.length) errs.push('Add at least one question.');
  q.questions.forEach((x, i) => {
    const n = `Question ${i + 1}`;
    if (x.type === 'mcq') { if ((x.options || []).filter(Boolean).length < 2) errs.push(`${n}: add at least 2 options.`); if (x.correct === undefined || x.correct === '' || !x.options[Number(x.correct)]) errs.push(`${n}: choose the correct option.`); }
    if (x.type === 'truefalse' && !['true', 'false'].includes(x.correct)) errs.push(`${n}: choose True or False.`);
  });
  return errs;
}

// List: students get published quizzes for their class with their attempt state; faculty get their own (admin: all)
router.get('/', wrap(async (req, res) => {
  if (req.roles.includes('student')) {
    const quizzes = await Quiz.find({ ...(await studentScope(req.user._id)), status: 'published' }).sort({ date: 1 }).lean();
    const attempts = await QuizAttempt.find({ student: req.user._id, quiz: { $in: quizzes.map((q) => q._id) } }).lean();
    const now = new Date();
    return res.json(quizzes.map((q) => {
      const mine = attempts.filter((a) => String(a.quiz) === String(q._id)), w = window(q);
      const done = mine.filter((a) => a.status !== 'in_progress'), open = mine.find((a) => a.status === 'in_progress');
      const state = open ? 'in_progress' : done.length >= (q.attemptLimit || 1) ? 'attempted' : now < w.opens ? 'upcoming' : now > w.closes ? 'expired' : 'available';
      const { questions, ...rest } = q;
      return { ...rest, maxMarks: questions.length ? maxOf(q) : q.maxMarks, questionCount: questions.length, state, opens: w.opens, closes: w.closes, attempts: done.map((a) => ({ _id: a._id, score: a.score, maxScore: a.maxScore, status: a.status, needsManual: a.needsManual })) };
    }));
  }
  if (!req.roles.some((r) => ['faculty', 'admin'].includes(r))) throw httpError(403, 'You do not have permission to do this.');
  const q = req.roles.includes('admin') ? {} : { createdBy: req.user._id };
  const list = await Quiz.find(q).sort({ date: -1 }).lean();
  const counts = await QuizAttempt.aggregate([{ $match: { quiz: { $in: list.map((x) => x._id) } } }, { $group: { _id: '$quiz', n: { $sum: 1 } } }]);
  const m = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json(list.map((x) => ({ ...x, questionCount: x.questions.length, maxMarks: x.questions.length ? maxOf(x) : x.maxMarks, attemptCount: m.get(String(x._id)) || 0 })));
}));

router.get('/attempts/:id', wrap(async (req, res) => { // result view for the student (or faculty)
  const a = await QuizAttempt.findById(req.params.id).lean();
  if (!a) throw httpError(404, 'Not found.');
  const q = await Quiz.findById(a.quiz).lean();
  const mine = String(a.student) === String(req.user._id), staff = q && (req.roles.includes('admin') || String(q.createdBy) === String(req.user._id));
  if (!mine && !staff) throw httpError(403, 'You do not have permission to do this.');
  res.json({ attempt: a, quiz: staff ? q : stripAnswers(q) });
}));

router.get('/:id', wrap(async (req, res) => {
  const q = await Quiz.findById(req.params.id).lean();
  if (!q) throw httpError(404, 'Quiz not found.');
  if (req.roles.includes('student')) {
    const ok = await Quiz.exists({ _id: q._id, ...(await studentScope(req.user._id)), status: 'published' });
    if (!ok) throw httpError(404, 'Quiz not found.');
    return res.json(stripAnswers(q));
  }
  if (!req.roles.includes('admin') && String(q.createdBy) !== String(req.user._id)) throw httpError(403, 'You can only open your own quizzes.');
  res.json(q);
}));

router.post('/', staffAuth, wrap(async (req, res) => {
  const d = pick(req.body, FIELDS);
  res.status(201).json(await Quiz.create({ ...d, maxMarks: 1, status: 'draft', createdBy: req.user._id, questions: [] }));
}));

async function owned(req, forEdit = true) {
  const q = await Quiz.findById(req.params.id);
  if (!q) throw httpError(404, 'Quiz not found.');
  if (!req.roles.includes('admin') && String(q.createdBy) !== String(req.user._id)) throw httpError(403, 'You can only change your own quizzes.');
  if (forEdit && (await QuizAttempt.exists({ quiz: q._id }))) throw httpError(409, 'Students have already attempted this quiz, so it can no longer be changed.');
  return q;
}
const cleanQuestions = (list) => (Array.isArray(list) ? list : []).map((x) => ({ type: x.type, text: x.text, options: x.type === 'mcq' ? (x.options || []).map((o) => String(o).trim()) : [], correct: x.type === 'short' ? undefined : String(x.correct ?? ''), marks: Number(x.marks) }));

// Save details and the full question list (max 20) in one go; stays a draft until published
router.put('/:id', staffAuth, wrap(async (req, res) => {
  const q = await owned(req);
  q.set(pick(req.body, FIELDS));
  if (req.body.questions !== undefined) {
    const qs = cleanQuestions(req.body.questions);
    if (qs.length > 20) throw httpError(400, 'A quiz can have at most 20 questions.');
    q.questions = qs;
  }
  q.maxMarks = q.questions.length ? maxOf(q) : 1;
  if (q.status === 'published') { const errs = validate(q); if (errs.length) throw httpError(400, errs.join(' ')); }
  await q.save();
  res.json(q);
}));

router.post('/:id/publish', staffAuth, wrap(async (req, res) => {
  const q = await owned(req);
  const errs = validate(q);
  if (errs.length) throw httpError(400, errs.join(' '));
  q.status = 'published'; q.maxMarks = maxOf(q); await q.save();
  await notifyUsers(await studentsOfClass(q), { title: `Quiz published: ${q.title}`, message: `${q.subject}, ${new Date(q.date).toLocaleDateString('en-IN')} at ${q.startTime}`, type: 'quiz', link: '/quizzes' });
  res.json(q);
}));
router.post('/:id/unpublish', staffAuth, wrap(async (req, res) => { const q = await owned(req); q.status = 'draft'; await q.save(); res.json(q); }));
router.delete('/:id', staffAuth, wrap(async (req, res) => { const q = await owned(req, false); await QuizAttempt.deleteMany({ quiz: q._id }); await q.deleteOne(); res.json({ ok: true }); }));

// ---- student attempt ----
router.post('/:id/start', authorize('student'), wrap(async (req, res) => {
  const q = await Quiz.findOne({ _id: req.params.id, ...(await studentScope(req.user._id)), status: 'published' }).lean();
  if (!q) throw httpError(404, 'Quiz not found.');
  const w = window(q), now = new Date();
  if (now < w.opens) throw httpError(400, 'This quiz has not started yet.');
  if (now > w.closes) throw httpError(400, 'This quiz has expired.');
  const open = await QuizAttempt.findOne({ quiz: q._id, student: req.user._id, status: 'in_progress' });
  const deadline = (a) => new Date(a.startedAt.getTime() + (q.durationMinutes || 30) * 60000);
  if (open && new Date() < deadline(open)) return res.json({ attempt: open, deadline: deadline(open), quiz: stripAnswers(q) });
  if (open) { await finish(open, q, req.body?.answers, true); }
  const used = await QuizAttempt.countDocuments({ quiz: q._id, student: req.user._id });
  if (used >= (q.attemptLimit || 1)) throw httpError(409, 'You have used all attempts for this quiz.');
  const attempt = await QuizAttempt.create({ quiz: q._id, student: req.user._id, attemptNo: used + 1, maxScore: maxOf(q) });
  res.status(201).json({ attempt, deadline: deadline(attempt), quiz: stripAnswers(q) });
}));

async function finish(a, q, answers, auto) {
  if (a.status !== 'in_progress') throw httpError(409, 'This attempt was already submitted.');
  const given = new Map((Array.isArray(answers) ? answers : []).map((x) => [String(x.questionId), String(x.answer ?? '')]));
  let score = 0, manual = false;
  a.answers = q.questions.map((x) => {
    const ans = given.get(String(x._id)) ?? '';
    let awarded = 0;
    if (x.type === 'short') manual = true; else if (ans !== '' && ans === String(x.correct)) awarded = x.marks;
    score += awarded;
    return { questionId: String(x._id), answer: ans, awarded };
  });
  Object.assign(a, { score, maxScore: maxOf(q), submittedAt: new Date(), autoSubmitted: !!auto, needsManual: manual, status: manual ? 'submitted' : 'evaluated' });
  await a.save();
  return a;
}
router.post('/attempts/:id/submit', authorize('student'), wrap(async (req, res) => {
  const a = await QuizAttempt.findOne({ _id: req.params.id, student: req.user._id });
  if (!a) throw httpError(404, 'Attempt not found.');
  const q = await Quiz.findById(a.quiz).lean();
  const late = Date.now() > a.startedAt.getTime() + (q.durationMinutes || 30) * 60000 + 30000; // 30 s grace for slow networks
  await finish(a, q, late ? [] : req.body.answers, late);
  res.json({ attempt: a, late });
}));

// ---- faculty evaluation of manually graded answers ----
router.get('/:id/attempts', staffAuth, wrap(async (req, res) => {
  const q = await owned(req, false);
  res.json({ quiz: q, attempts: await QuizAttempt.find({ quiz: q._id }).sort({ submittedAt: -1 }).populate('student', 'name enrollmentNo').lean() });
}));
router.patch('/attempts/:id/evaluate', staffAuth, wrap(async (req, res) => {
  const a = await QuizAttempt.findById(req.params.id);
  if (!a) throw httpError(404, 'Attempt not found.');
  const q = await Quiz.findById(a.quiz);
  if (!req.roles.includes('admin') && String(q.createdBy) !== String(req.user._id)) throw httpError(403, 'You can only evaluate your own quizzes.');
  const marks = new Map((req.body.marks || []).map((m) => [String(m.questionId), Number(m.awarded)]));
  a.answers.forEach((ans) => {
    const qu = q.questions.id(ans.questionId);
    if (qu && qu.type === 'short' && marks.has(ans.questionId)) { const v = marks.get(ans.questionId); if (!(v >= 0 && v <= qu.marks)) throw httpError(400, `Marks must be between 0 and ${qu.marks}.`); ans.awarded = v; }
  });
  a.score = a.answers.reduce((s, x) => s + (x.awarded || 0), 0); a.status = 'evaluated'; a.needsManual = false;
  await a.save();
  res.json(a);
}));
module.exports = router;
