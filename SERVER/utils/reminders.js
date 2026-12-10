// Creates deadline reminders (assignments, quizzes, fees). Runs at start and every 6 hours.
// Each reminder is sent once per user thanks to a unique key.
const Assignment = require('../models/Assignment');
const Quiz = require('../models/Quiz');
const FeeRecord = require('../models/FeeRecord');
const { studentsOfClass } = require('./scope');
const { notifyUsers } = require('./notify');

const DAY = 86400000;
const when = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

async function run() {
  const now = new Date(), soon = new Date(Date.now() + 2 * DAY);
  for (const a of await Assignment.find({ deadline: { $gte: now, $lte: soon } })) {
    const done = new Set(a.submissions.map((s) => String(s.student)));
    const ids = (await studentsOfClass(a)).filter((u) => !done.has(String(u)));
    await notifyUsers(ids, { title: `Deadline soon: ${a.title}`, message: `${a.subject}, due ${when(a.deadline)}`, type: 'assignment', link: '/classes', key: `asg-${a._id}` });
  }
  for (const q of await Quiz.find({ date: { $gte: now, $lte: soon } })) {
    await notifyUsers(await studentsOfClass(q), { title: `Quiz soon: ${q.title}`, message: `${q.subject} on ${when(q.date)} at ${q.startTime}`, type: 'quiz', link: '/classes', key: `quiz-${q._id}` });
  }
  for (const f of await FeeRecord.find({ status: { $ne: 'Paid' }, dueDate: { $lte: new Date(Date.now() + 5 * DAY) } })) {
    await notifyUsers([f.student], { title: `Fee due ${when(f.dueDate)}`, message: `${f.category}: Rs. ${f.amount - f.paidAmount} pending`, type: 'fee', link: '/fees', key: `fee-${f._id}` });
  }
}
exports.start = () => {
  const safe = () => run().catch((e) => console.error('Reminder job failed:', e.message));
  safe();
  setInterval(safe, 6 * 3600 * 1000).unref();
};
