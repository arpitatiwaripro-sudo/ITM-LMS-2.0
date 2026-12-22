const router = require('express').Router();
const path = require('path');
const crypto = require('crypto');

const Complaint = require('../models/Complaint');
const StudentProfile = require('../models/StudentProfile');

const { protect, authorize } = require('../middleware/auth');
const { upload, fileInfo, uploadsRoot } = require('../middleware/upload');

const {
  wrap,
  str,
  pick,
  httpError,
  escapeRe
} = require('../utils/helpers');

const { notifyUsers } = require('../utils/notify');
const { LABELS } = require('../utils/roles');

router.use(protect);

// --------------------------------------------------
// COMPLAINT ROUTING CONFIGURATION
// --------------------------------------------------

const STUDENT_TARGETS = {
  dsw: 'dsw',
  wec: 'wec',
  hod: 'hod',
  bus_incharge: 'bus_incharge',
  dean_admin: 'dean_admin'
};

const HOD_DEPARTMENTS = [
  'CSE',
  'Emerging Technologies',
  'IT',
  'Civil',
  'EC',
  'Mechanical'
];

const TARGETS = [
  'hod',
  'bus_incharge',
  'dean_admin',
  'dsw',
  'wec',
  'director',
  'proctor'
];

const label = (role, dept) => {
  if (role === 'hod') {
    return `HOD${dept ? ` - ${dept}` : ''}`;
  }

  if (role === 'bus_incharge') {
    return 'Bus Incharge';
  }

  if (role === 'director') {
    return 'Management (Director)';
  }

  return LABELS[role] || role;
};

// --------------------------------------------------
// VALIDATION HELPERS
// --------------------------------------------------

function validateHodDepartment(department) {
  return HOD_DEPARTMENTS.includes(department);
}

function getStudentDestination(req) {
  const selected = str(req.body.department);
  const role = STUDENT_TARGETS[selected];

  if (!role) {
    throw httpError(400, 'Please select a valid complaint department.');
  }

  let department;

  if (role === 'hod') {
    department = str(req.body.hodDepartment);

    if (!validateHodDepartment(department)) {
      throw httpError(400, 'Please select a valid HOD department.');
    }
  }

  return {
    role,
    department,
    assignedDepartment: label(role, department)
  };
}

// --------------------------------------------------
// BACKEND ACCESS CONTROL
// --------------------------------------------------

function staffScope(req) {

  // DIRECTOR CAN SEE ALL COMPLAINTS
  // Regardless of the assigned department.
  // This includes WEC confidential complaints.
  if ((req.roles || []).includes('director')) {
    return {};
  }

  // Admin can see all complaints except WEC-confidential complaints.
  if ((req.roles || []).includes('admin')) {
    return {
      assignedRole: { $ne: 'wec' }
    };
  }

  // Other staff can only see complaints assigned to
  // their designation and, for HODs, their own department.
  const ors = (req.designations || [])
    .filter((d) => TARGETS.includes(d.role))
    .map((d) => {
      if (d.role === 'hod') {
        return {
          assignedRole: 'hod',
          assignedDept: d.department || '__none__'
        };
      }

      return {
        assignedRole: d.role
      };
    });

  return ors.length
    ? { $or: ors }
    : { _id: null };
}

// --------------------------------------------------
// STUDENT: VIEW OWN COMPLAINTS
// --------------------------------------------------

router.get(
  '/mine',
  authorize('student'),
  wrap(async (req, res) => {
    const list = await Complaint.find({
      student: req.user._id
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json(
      list.map((c) => ({
        ...c,
        history: c.history.map(({ by, ...h }) => h)
      }))
    );
  })
);

// --------------------------------------------------
// STUDENT: SUBMIT COMPLAINT
// --------------------------------------------------

router.post(
  '/',
  authorize('student'),
  upload('complaints', 'evidence'),
  wrap(async (req, res) => {
    const data = pick(req.body, [
      'title',
      'category',
      'issueType',
      'description'
    ]);

    data.student = req.user._id;

    data.complaintId =
      `CMP-${Date.now().toString(36).toUpperCase()}${crypto.randomInt(100, 999)}`;

    // Validate complaint category.
    if (!Complaint.CATEGORIES.includes(data.category)) {
      throw httpError(400, 'Choose a valid complaint category.');
    }

    // Validate required fields.
    if (!data.title || !str(data.title)) {
      throw httpError(400, 'Complaint title is required.');
    }

    if (!data.description || !str(data.description)) {
      throw httpError(400, 'Complaint description is required.');
    }

    // Get destination selected by the student.
    const destination = getStudentDestination(req);

    const role = destination.role;
    const assignedDept = destination.department;

    // Store complaint routing information.
    data.assignedRole = role;

    data.assignedDept =
      role === 'hod' ? assignedDept : undefined;

    data.assignedDepartment = destination.assignedDepartment;

    // Store selected destination in the department field.
    data.department = destination.assignedDepartment;

    // WEC complaints are marked confidential.
    data.confidential = role === 'wec';

    // Save attachment if uploaded.
    if (req.file) {
      data.attachment = fileInfo('complaints', req.file);
    }

    // Initial complaint history.
    data.history = [
      {
        status: 'Submitted',
        action: 'Submitted',
        remarks: `Submitted and sent to ${data.assignedDepartment}.`,
        assignedDepartment: data.assignedDepartment,
        by: req.user._id
      }
    ];

    const complaint = await Complaint.create(data);

    res.status(201).json(complaint);
  })
);

// --------------------------------------------------
// STAFF: VIEW COMPLAINTS
// --------------------------------------------------

router.get(
  '/',
  authorize(...TARGETS, 'admin'),
  wrap(async (req, res) => {
    const q = {
      ...staffScope(req)
    };

    // Category and status filters.
    for (const f of ['category', 'status']) {
      const value = str(req.query[f]);

      if (value) {
        q[f] = value;
      }
    }

    // Search filter.
    const search = str(req.query.q);

    if (search) {
      q.$and = [
        {
          $or: [
            'title',
            'complaintId',
            'description'
          ].map((field) => ({
            [field]: new RegExp(escapeRe(search), 'i')
          }))
        }
      ];
    }

    const list = await Complaint.find(q)
      .sort({ createdAt: -1 })
      .limit(300)
      .populate('student', 'name enrollmentNo')
      .lean();

    res.json(list);
  })
);

// --------------------------------------------------
// LOAD COMPLAINT WITH STAFF PERMISSION
// --------------------------------------------------

async function loadForStaff(req) {
  const complaint = await Complaint.findOne({
    _id: req.params.id,
    ...staffScope(req)
  });

  if (!complaint) {
    throw httpError(404, 'Complaint not found.');
  }

  return complaint;
}

// --------------------------------------------------
// STAFF: UPDATE COMPLAINT STATUS
// --------------------------------------------------

router.patch(
  '/:id',
  authorize(...TARGETS, 'admin'),
  upload('complaints', 'evidence'),
  wrap(async (req, res) => {
    const complaint = await loadForStaff(req);

    const { status, remarks } = req.body;

    if (
      status &&
      !Complaint.STATUSES.includes(status)
    ) {
      throw httpError(400, 'Invalid status.');
    }

    if (status) {
      complaint.status = status;
    }

    if (typeof remarks === 'string') {
      complaint.remarks = remarks;
    }

    // Add response attachment.
    if (req.file) {
      complaint.responseFiles.push({
        ...fileInfo('complaints', req.file),
        by: req.user._id
      });
    }

    complaint.history.push({
      status: complaint.status,
      action: 'Updated',
      remarks: complaint.remarks,
      assignedDepartment: complaint.assignedDepartment,
      by: req.user._id
    });

    await complaint.save();

    // Notify student.
    await notifyUsers(
      [complaint.student],
      {
        title: `Complaint ${complaint.complaintId}: ${complaint.status}`,
        message: complaint.remarks || 'Your complaint was updated.',
        type: 'complaint',
        link: '/complaints'
      }
    );

    res.json(complaint);
  })
);

// --------------------------------------------------
// STAFF: FORWARD COMPLAINT
// --------------------------------------------------

router.post(
  '/:id/forward',
  authorize(...TARGETS, 'admin'),
  wrap(async (req, res) => {
    const complaint = await loadForStaff(req);

    const {
      role,
      department,
      remarks
    } = req.body;

    if (!TARGETS.includes(role)) {
      throw httpError(400, 'Choose a valid department to forward to.');
    }

    // Validate HOD department.
    if (role === 'hod') {
      if (!validateHodDepartment(department)) {
        throw httpError(400, 'Choose a valid department for the HOD.');
      }
    }

    const assignedDept =
      role === 'hod' ? department : undefined;

    complaint.assignedRole = role;
    complaint.assignedDept = assignedDept;

    complaint.assignedDepartment = label(
      role,
      assignedDept
    );

    complaint.confidential =
      role === 'wec' || complaint.confidential;

    complaint.status = 'Forwarded';

    complaint.history.push({
      status: 'Forwarded',
      action: 'Forwarded',
      remarks:
        remarks ||
        `Forwarded to ${complaint.assignedDepartment}.`,
      assignedDepartment: complaint.assignedDepartment,
      by: req.user._id
    });

    await complaint.save();

    await notifyUsers(
      [complaint.student],
      {
        title: `Complaint ${complaint.complaintId} forwarded`,
        message: `Now with ${complaint.assignedDepartment}.`,
        type: 'complaint',
        link: '/complaints'
      }
    );

    res.json(complaint);
  })
);

// --------------------------------------------------
// STUDENT / STAFF: DOWNLOAD ORIGINAL ATTACHMENT
// --------------------------------------------------

router.get(
  '/:id/attachment',
  wrap(async (req, res) => {
    const complaint = await Complaint.findById(req.params.id);

    const owner =
      complaint &&
      String(complaint.student) === String(req.user._id);

    const staff =
      complaint &&
      !owner &&
      req.roles.some((role) =>
        TARGETS.concat('admin').includes(role)
      ) &&
      await Complaint.exists({
        _id: complaint._id,
        ...staffScope(req)
      });

    if (
      !complaint ||
      !(owner || staff) ||
      !complaint.attachment?.path
    ) {
      throw httpError(404, 'No attachment.');
    }

    res.download(
      path.join(uploadsRoot, complaint.attachment.path),
      complaint.attachment.originalName
    );
  })
);

// --------------------------------------------------
// STUDENT / STAFF: DOWNLOAD RESPONSE FILE
// --------------------------------------------------

router.get(
  '/:id/files/:i',
  wrap(async (req, res) => {
    const complaint = await Complaint.findById(req.params.id);

    const owner =
      complaint &&
      String(complaint.student) === String(req.user._id);

    const staff =
      complaint &&
      !owner &&
      await Complaint.exists({
        _id: complaint._id,
        ...staffScope(req)
      });

    const file =
      complaint?.responseFiles?.[Number(req.params.i)];

    if (
      !complaint ||
      !(owner || staff) ||
      !file
    ) {
      throw httpError(404, 'File not found.');
    }

    res.download(
      path.join(uploadsRoot, file.path),
      file.originalName
    );
  })
);

module.exports = router;