exports.wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
exports.httpError = (status, message) => Object.assign(new Error(message), { status });
// Only accept plain strings from query/body filters (blocks NoSQL operator injection like ?status[$ne]=x)
exports.str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
exports.pick = (obj, keys) => keys.reduce((o, k) => (obj && obj[k] !== undefined ? { ...o, [k]: obj[k] } : o), {});
exports.escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
