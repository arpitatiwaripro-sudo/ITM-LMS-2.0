const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { wrap, httpError } = require('../utils/helpers');

// The token says HOW the person signed in ("id" = student/faculty/admin ID, "designation" = email login).
// Permissions are always rebuilt from the database, never trusted from the token alone.
exports.protect = wrap(async (req, res, next) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) throw httpError(401, 'Please sign in.');
  let payload;
  try { payload = jwt.verify(h.slice(7), process.env.JWT_SECRET); } catch { throw httpError(401, 'Your session has expired. Please sign in again.'); }
  const user = await User.findById(payload.id);
  if (!user || !user.isActive) throw httpError(401, 'This account is not active.');
  req.user = user;
  req.mode = payload.mode === 'designation' ? 'designation' : 'id';
  if (user.role === 'admin') { req.roles = ['admin']; req.designations = []; }
  else if (req.mode === 'designation') { req.designations = (user.designations || []).map((d) => ({ role: d.role, department: d.department })); req.roles = [...new Set(req.designations.map((d) => d.role))]; }
  else { req.designations = []; req.roles = [user.role]; }
  next();
});

exports.authorize = (...roles) => (req, res, next) =>
  (req.roles || []).some((r) => roles.includes(r)) ? next() : next(httpError(403, 'You do not have permission to do this.'));
