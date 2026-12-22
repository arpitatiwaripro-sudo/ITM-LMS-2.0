import { FiMessageSquare, FiAlertCircle, FiTruck, FiCreditCard, FiPieChart, FiCalendar, FiBookOpen, FiUser, FiAward } from 'react-icons/fi';

export const navLinks = [
  { label: 'Home', to: '/', end: true },
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Academics', to: '/academics' },
  { label: 'Student Portals', to: '/portals' },
  { label: 'Announcements', to: '/announcements' },
  { label: 'Activities', to: '/activities' },
  { label: 'Contact Us', to: '/contact' },
];

export const portals = [
  { title: 'Complaint Box', to: '/complaints', icon: FiAlertCircle, text: 'Submit academic, administration or maintenance complaints and track their status.' },
  { title: 'Bus Details', to: '/bus', icon: FiTruck, text: 'See your bus, route, pickup point, driver and coordinator contacts.' },
  { title: 'Fees Dashboard', to: '/fees', icon: FiCreditCard, text: 'Check paid and pending fees, payment history and download fee slips.' },
  { title: 'Attendance', to: '/attendance', icon: FiPieChart, text: 'Track overall and subject-wise attendance against your target.' },
  { title: 'Class Dashboard', to: '/classes', icon: FiCalendar, text: 'View your weekly timetable, quiz schedule and assignment deadlines.' },
  { title: 'Study Dashboard', to: '/study', icon: FiBookOpen, text: 'Find notes, presentations, question papers and learning videos.' },
  { title: 'Student Profile', to: '/profile', icon: FiUser, text: 'View your academic details and update your personal information.' },
  { title: 'Feedback', to: '/feedback', icon: FiMessageSquare, text: 'Share academic or college feedback with ratings and suggestions.' },
  { title: 'Results', to: '/results', icon: FiAward, text: 'Open semester-wise marks, SGPA, CGPA and download result PDFs.' },
];

// Fill in your official social media URLs. Icons with an empty URL are hidden.
export const social = { facebook: '', instagram: '', linkedin: '', youtube: '' };

export const contact = {
  address: 'ITM Campus, Opp. Sithouli Railway Station, NH-75 Sithouli, Jhansi Road, Gwalior - 474001, (M.P.), INDIA',
  phone: '+91-751-2440058',
  email: 'admission@itmgoi.in',
};

export const instituteBlurb =
  'To develop the institute into a centre of excellence in education, research, training and consultancy to the extent that it becomes a significant player in the technical and overall development of the country.';

// Official RGPV result portal. Change with VITE_RGPV_RESULT_URL in CLIENT/.env if the university moves it.
export const RGPV_RESULT_URL = import.meta.env.VITE_RGPV_RESULT_URL || 'https://result.rgpv.ac.in';
