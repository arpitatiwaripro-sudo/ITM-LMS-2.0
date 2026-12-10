// Pure calculation, covered by utils/attendance.test.js
exports.attendanceStats = function (attended, total, target = 75) {
  const pct = total > 0 ? (attended / total) * 100 : 0;
  const achieved = total > 0 && pct >= target;
  let needed = 0; // extra classes to attend (all of them) to reach target
  if (total > 0 && !achieved) needed = target >= 100 ? null : Math.ceil((target * total - 100 * attended) / (100 - target));
  const canMiss = achieved && target > 0 ? Math.floor((100 * attended - target * total) / target) : 0;
  return { percentage: Math.round(pct * 100) / 100, target, achieved, needed, canMiss, missed: total - attended };
};
