// One-time, safe migration for databases created before this update. Run once: node utils/migrate-v2.js
// It only fills in values that are missing and never deletes anything. Running it again does nothing.
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Bus = require('../models/Bus');
const Quiz = require('../models/Quiz');
const Complaint = require('../models/Complaint');
const ROUTE = { Academic: 'hod', Administration: 'dean_admin', Maintenance: 'dean_admin', Bus: 'bus_incharge', Misbehaviour: 'dsw', Fighting: 'dsw', Other: 'director' };

(async () => {
  await connectDB();
  const bus = await Bus.collection.updateMany({ status: { $exists: false } }, { $set: { status: 'available' } });
  const qz = await Quiz.collection.updateMany({ status: { $exists: false } }, { $set: { status: 'published', attemptLimit: 1, questions: [] } });
  let routed = 0;
  for (const c of await Complaint.find({ assignedRole: { $exists: false } })) {
    c.assignedRole = ROUTE[c.category] || 'director'; c.assignedDept = c.assignedRole === 'hod' ? c.department : undefined;
    await Complaint.collection.updateOne({ _id: c._id }, { $set: { assignedRole: c.assignedRole, ...(c.assignedDept ? { assignedDept: c.assignedDept } : {}) } });
    routed++;
  }
  console.log(`Buses set to available: ${bus.modifiedCount}. Old quizzes kept visible: ${qz.modifiedCount}. Old complaints routed to a department: ${routed}.`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
