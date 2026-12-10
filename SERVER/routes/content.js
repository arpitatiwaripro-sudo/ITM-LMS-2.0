const router = require('express').Router();
const Announcement = require('../models/Announcement');
const Activity = require('../models/Activity');
const BlogPost = require('../models/BlogPost');
const GalleryImage = require('../models/GalleryImage');
const crud = require('../utils/crud');
const { notifyAllStudents } = require('../utils/notify');

// Anyone can read. Only administrators can change.
const open = { publicRead: true, write: ['admin'], ownerOnly: false };

router.use('/announcements', crud(Announcement, {
  ...open, fields: ['title', 'summary', 'body', 'postedByName', 'publishedAt'], sort: { publishedAt: -1 },
  defaults: (req) => ({ postedByName: req.user.name }),
  afterCreate: (d) => notifyAllStudents({ title: `New announcement: ${d.title}`, message: d.summary, type: 'announcement', link: '/announcements' }),
}));
router.use('/activities', crud(Activity, {
  ...open, fields: ['title', 'type', 'description', 'startsAt', 'venue'], sort: { startsAt: 1 },
  queryHook: (req, q) => { if (req.query.upcoming === '1') q.startsAt = { $gte: new Date() }; },
}));
router.use('/blogs', crud(BlogPost, { ...open, fields: ['title', 'summary', 'body', 'publishedAt'], sort: { publishedAt: -1 } }));
router.use('/gallery', crud(GalleryImage, {
  ...open, fields: ['caption', 'altText', 'sortOrder'], sort: { sortOrder: 1, createdAt: -1 },
  queryHook: (req, q) => { q.isActive = true; },
  up: { dest: 'gallery', kind: 'image', map: (f) => ({ imageUrl: `/uploads/gallery/${f.filename}` }) },
}));
module.exports = router;
