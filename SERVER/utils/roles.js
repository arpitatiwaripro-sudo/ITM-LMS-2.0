// Designation roles. Faculty/Student/Admin are the base account roles; these are extra, assigned per person.
exports.DESIGNATIONS = ['hr', 'accounts', 'bus_incharge', 'director', 'dean_academic', 'dean_admin', 'dean_iqac', 'dean_alumni', 'dean_research', 'dsw', 'proctor', 'wec', 'hod'];
exports.LABELS = { hr: 'HR', accounts: 'Accounts', bus_incharge: 'Bus Incharge', director: 'Director', dean_academic: 'Dean Academic', dean_admin: 'Dean Administration', dean_iqac: 'Dean IQAC', dean_alumni: 'Dean Alumni', dean_research: 'Dean Research', dsw: 'Dean Student Welfare (DSW)', proctor: 'Proctor', wec: 'Women Empowerment Cell (WEC)', hod: 'HOD' };
exports.deptsOf = (req, role) => (req.designations || []).filter((d) => d.role === role).map((d) => d.department).filter(Boolean);
exports.has = (req, ...roles) => roles.some((r) => (req.roles || []).includes(r));
