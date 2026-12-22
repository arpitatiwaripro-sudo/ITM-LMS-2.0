const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { upload, removeFile } = require('../middleware/upload');
const { wrap, str, pick, httpError, escapeRe } = require('./helpers');
const { studentScope } = require('./scope');

// Builds list / get / create / update / delete routes for a model.
module.exports = function crud(Model, o = {}) {
  const {
    read = ['student', 'faculty', 'admin'], write = ['faculty', 'admin'], publicRead = false,
    filters = [], search = [], fields, sort = { createdAt: -1 }, scoped = false, populate = '',
    up, ownerOnly = true, afterCreate, defaults, force, canTouch, queryHook, transform, limit: defLimit = 200,
  } = o;
  const router = express.Router();
  const readAuth = publicRead ? [] : [protect, authorize(...read)];
  const writeAuth = [protect, authorize(...write)];
  const fileMw = up ? [upload(up.dest, up.kind)] : [];
  const out = (docs, req) => (transform ? docs.map((d) => transform(d, req)) : docs);
  const own = (doc, user, req) => (canTouch ? canTouch(doc, req) : user.role === 'admin' || !ownerOnly || !doc.createdBy || String(doc.createdBy) === String(user._id));

  router.get('/', ...readAuth, wrap(async (req, res) => {
    const q = {};
    for (const f of filters) { const v = str(req.query[f]); if (v) q[f] = v; }
    const s = str(req.query.q);
    if (s && search.length) q.$or = search.map((f) => ({ [f]: new RegExp(escapeRe(s), 'i') }));
    if (scoped && req.user?.role === 'student' && !(req.roles || []).includes('admin')) Object.assign(q, await studentScope(req.user._id));
    if (queryHook) queryHook(req, q);
    const limit = Math.min(parseInt(req.query.limit, 10) || defLimit, 500);
    res.json(out(await Model.find(q).sort(sort).limit(limit).populate(populate).lean(), req));
  }));

  router.get('/:id', ...readAuth, wrap(async (req, res) => {
    const doc = await Model.findById(req.params.id).populate(populate).lean();
    if (!doc) throw httpError(404, 'Not found.');
    res.json(out([doc], req)[0]);
  }));

  router.post('/', ...writeAuth, ...fileMw, wrap(async (req, res) => {
    const data = { ...(defaults ? defaults(req) : {}), ...pick(req.body, fields), ...(force ? force(req) : {}) };
    if (up && req.file) Object.assign(data, up.map(req.file));
    data.createdBy = req.user._id;
    const doc = await Model.create(data);
    if (afterCreate) await afterCreate(doc, req);
    res.status(201).json(doc);
  }));

  router.put('/:id', ...writeAuth, ...fileMw, wrap(async (req, res) => {
    const doc = await Model.findById(req.params.id);
    if (!doc) throw httpError(404, 'Not found.');
    if (!own(doc, req.user, req)) throw httpError(403, 'You can only change items you created.');
    const data = { ...pick(req.body, fields), ...(force ? force(req) : {}) };
    if (up && req.file) { removeFile(doc.file?.path); Object.assign(data, up.map(req.file)); }
    doc.set(data);
    await doc.save();
    res.json(doc);
  }));

  router.delete('/:id', ...writeAuth, wrap(async (req, res) => {
    const doc = await Model.findById(req.params.id);
    if (!doc) throw httpError(404, 'Not found.');
    if (!own(doc, req.user, req)) throw httpError(403, 'You can only delete items you created.');
    removeFile(doc.file?.path);
    if (doc.imageUrl?.startsWith('/uploads/')) removeFile(doc.imageUrl.replace('/uploads/', ''));
    await doc.deleteOne();
    res.json({ ok: true });
  }));
  return router;
};
