const StudentProfile = require('../models/StudentProfile');

// What a student is allowed to see for class-based data (timetable, quizzes, assignments)
exports.studentScope = async (userId) => {
  const p = await StudentProfile.findOne({ user: userId }).lean();
  if (!p || !p.course || !p.semester) return { _id: null }; // no class set up yet: show nothing
  return { course: p.course, semester: p.semester, section: { $in: [p.section, 'All'] }, branch: { $in: [p.branch, 'All'] } };
};

// Students matching a class entry (used for notifications)
exports.studentsOfClass = async (c) => {
  const q = { course: c.course, semester: c.semester };
  if (c.section && c.section !== 'All') q.section = c.section;
  if (c.branch && c.branch !== 'All') q.branch = c.branch;
  const profiles = await StudentProfile.find(q).select('user').lean();
  return profiles.map((p) => p.user);
};
