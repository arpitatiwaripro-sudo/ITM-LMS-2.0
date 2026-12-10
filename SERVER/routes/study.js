const router = require('express').Router();
const path = require('path');
const StudyMaterial = require('../models/StudyMaterial');
const { protect } = require('../middleware/auth');
const { fileInfo, uploadsRoot } = require('../middleware/upload');
const crud = require('../utils/crud');
const { wrap, httpError } = require('../utils/helpers');
const { studentsOfClass } = require('../utils/scope');
const { notifyUsers } = require('../utils/notify');

router.use(protect);

router.get('/:id/download', wrap(async (req, res) => {
  const m = await StudyMaterial.findById(req.params.id).lean();
  if (!m?.file?.path) throw httpError(404, 'No file for this item.');
  res.download(path.join(uploadsRoot, m.file.path), m.file.originalName);
}));

router.use('/', crud(StudyMaterial, {
  fields: ['title', 'type', 'department', 'course', 'semester', 'subject', 'unit', 'description', 'facultyName', 'videoUrl'],
  filters: ['semester', 'subject', 'type', 'unit', 'course', 'department'],
  search: ['title', 'subject', 'unit', 'description', 'facultyName'],
  up: { dest: 'materials', kind: 'document', map: (f) => ({ file: fileInfo('materials', f) }) },
  defaults: (req) => ({ facultyName: req.user.name }),
  afterCreate: async (d) => notifyUsers(await studentsOfClass(d), { title: `New study material: ${d.title}`, message: `${d.subject}${d.unit ? ` - ${d.unit}` : ''}`, type: 'study', link: '/study' }),
}));
module.exports = router;
