# ITM LMS 2.0: update package

Only changed and new files are in this zip. Copy them over your project keeping the same paths. Nothing was deleted. Theme, logo, header, footer, sidebar and layout are unchanged.

## How to apply
1. Copy the files from this zip into your project (same folders, overwrite when asked).
2. `cd SERVER` then run `node utils/migrate-v2.js` once (fills in missing values on old records; safe to repeat).
3. Create the demo designation accounts: `npm run seed -- --reset` (removes and recreates only records marked demo, your real data is not touched). It prints every login once. Save them.
4. Restart: `npm run dev` (project root).
5. Real designation holders: Admin Panel > Faculty > set Department, Designation email, Designation password and Designations (example `hod:Computer Science & Engineering` or `hr`).
No new npm packages and no new required environment variables. Optional: `VITE_RGPV_RESULT_URL` in CLIENT/.env.

## A. Files updated
CLIENT
- index.html: first-paint loading screen with the ITM logo.
- src/App.jsx: lazy-loaded pages, loader and error state, new routes (/faculty, /panel, /feedback, /quizzes, /quiz/:id), Home = institution page.
- src/components/AdminCrud.jsx: optional per-row action buttons.
- src/components/Header.jsx: Faculty Dashboard / My Panel / Admin Panel link by login type. The seven nav links are unchanged.
- src/components/ProtectedRoute.jsx: checks roles from the login type.
- src/components/ui.jsx: Modal helper.
- src/config/site.js: Feedback portal card, RGPV link setting.
- src/context/AuthContext.jsx: landing page per login type.
- src/pages/AdminPanel.jsx: admin-only; faculty designation fields, bus availability.
- src/pages/BusPortal.jsx: reporting time, assignment status (also used by faculty).
- src/pages/ClassDashboard.jsx: assignment upload, status, marks, feedback, resubmission; quizzes with Attempt button.
- src/pages/ComplaintPortal.jsx: 7 categories, video/PDF evidence, women-related option, department replies.
- src/pages/FeesDashboard.jsx: Pay Now (Demo) and separate demo history.
- src/pages/Login.jsx: Student/Faculty ID login and Designation login.
- src/pages/ResultDashboard.jsx: four options (Mid-Term, Activity, Internal, RGPV).
- src/styles/global.css: styles for the new screens only (same colours).
SERVER
- middleware/auth.js: roles are rebuilt from the database for every request; token records login type.
- middleware/upload.js: complaint evidence type (images, PDF, DOC, MP4/MOV/WEBM, 25 MB).
- models: User (designations, designation email/password, department), Bus (status), BusAssignment (user type, reporting time), Complaint (routing, 7 categories, statuses, reply files), Timetable (department, faculty user), Quiz (questions, draft/published, attempt limit), Assignment (max marks, reference file, marks/feedback per submission).
- routes/auth.js (two logins), users.js, buses.js (faculty bus, swap, history, availability, dashboard), classes.js (assignment files, evaluation, resubmission; timetable writes are admin only), complaints.js (department privacy and forwarding), fees.js (Accounts role), results.js (marks endpoint).
- server.js: registers the new routes.
- utils/crud.js, utils/pdf.js (demo receipt, salary statement), utils/seed.js (demo designation data), tests/smoke.test.js, package.json (two test scripts).

## B. Files added
CLIENT: public/itm-logo.png; components ComplaintInbox, DemoPayment, FeedbackView, LoadingScreen, MeetingsManager, QuizBuilder, StudentQuizzes, SubmissionsView; pages DesignationPanel, FacultyDashboard, FeedbackDashboard, HomeInfo, QuizAttempt, QuizDashboard.
SERVER: models AttendanceLog, BusHistory, DemoPayment, FacultyAttendance, Feedback, Leave, Marks, Meeting, PanelRecord, QuizAttempt, SalaryProfile, SalaryRecord, TeachingAssignment; routes accounts, faculty, feedback, hod, hr, meetings, panels, payments, quizzes; utils panels, roles, migrate-v2; tests/features.test.js.

## C. Files deleted
None.

## D. Database changes
New collections: demoPayments, busHistory, feedbacks, salaryProfiles, salaryRecords, facultyAttendance, leaves, meetings, teachingAssignments, marks, attendanceLogs, quizAttempts, panelRecords.
New fields: users (department, designationEmail, designationPassword, designations), buses.status, busAssignments (userType, reportingTime), complaints (assignedRole, assignedDept, confidential, responseFiles), timetables (department, facultyUser), quizzes (status, attemptLimit, questions), assignments (maxMarks, file, per-submission marks/feedback/evaluated/allowResubmit).
Existing collections are reused (buses/assignments for faculty too, timetables for faculty schedule). Indexes added on the new collections. Migration: `utils/migrate-v2.js`.

## E. API changes
Login: POST /api/auth/login accepts a Faculty/Student ID or a designation email. The token records the login type. A Faculty ID session never gets designation permissions, and a designation session never gets Faculty Dashboard permissions.
New: /api/faculty/*, /api/hr/*, /api/accounts/*, /api/hod/*, /api/panels/:role/*, /api/meetings/*, /api/feedback/*, /api/demo-payments/*, /api/quizzes/* (create, questions, publish, start, submit, evaluate), /api/assignments/:id/(file|submissions...), /api/bus/(swap|history|availability|dashboard), /api/complaints/:id/forward, /api/results/marks/me.
Changed access: timetable writes (admin only; HOD uses /api/hod/timetable); complaints list is by designation only; fee routes also open to Accounts; the old Admin Panel is admin only.

## F. Testing report (run in this build environment)
- API: 72 earlier checks (regression) and 149 new checks: all passed.
- Browser: 71 checks across public pages, Faculty Dashboard, HOD and 12 designation panels, student screens, admin panel, demo payment, quiz, assignment upload, mobile overflow, console errors: all passed.
- Database used for tests: a MongoDB-compatible server (FerretDB), not MongoDB Atlas. Atlas could not be reached from here.
- Not tested: your deployed Vercel/Render setup, real browsers other than Chromium.

## G. Environment variables
None required. Optional `VITE_RGPV_RESULT_URL` (default https://result.rgpv.ac.in).

## Behaviour you should know
- Home now opens the institution page; the student dashboard is at Dashboard.
- Faculty Dashboard replaces the Admin Panel for faculty. Faculty quiz, assignment, marks, attendance and materials work are inside Study Dashboard > class.
- The Admin account has no automatic access to designation panels, and cannot see WEC confidential complaints.
- Students' Results page now shows the four options. Semester results published earlier in Admin > Results are still stored but are not shown on that page.
- Designation panels for Director, Deans, Proctor, WEC, DSW are record-keeping dashboards with demo records plus the real complaint, meeting and feedback features. They are not deeper modules.
- RGPV address: taken from several news and result-alert sites, not confirmed on RGPV's own page. Please open it once to confirm.
- Salary increments are applied to basic salary when recorded, whatever the effective date.
- Submitted assignment files can be downloaded; there is no in-browser preview.
