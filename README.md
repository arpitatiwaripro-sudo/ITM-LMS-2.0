# ITM LMS 2.0

React + Node/Express + MongoDB Atlas. Student portal with 8 portals, admin/faculty panel, notifications and PDF downloads.

## Setup (once)

1. Install Node.js 18 or newer.
2. Create a free MongoDB Atlas cluster. Create a database user, and under Network Access add your IP address. Copy the connection string.
3. In this folder run:
   ```
   npm install
   npm run install-all
   ```
4. Create `SERVER/.env` by copying `SERVER/.env.example`, then fill in:
   - `MONGO_URI` (your Atlas connection string, with your password)
   - `JWT_SECRET` (any random text, 32+ characters)
5. Create the first accounts and demo records:
   ```
   npm run seed
   ```
   This prints passwords for `ADMIN001`, `FAC001` and `DEMO0001`. They are shown only once, so save them.

## Run

```
npm run dev
```
Open http://localhost:5173

## First things to do after login (as ADMIN001)

1. Admin Panel > **Gallery**: upload your campus photos for the home page slider.
2. Admin Panel > **Students / Faculty**: create the real accounts.
3. Fill in real data in Buses, Fees, Timetable, Results and so on.
4. When your real data is in, remove the demo records and accounts: `npm run seed -- --clear --prefix SERVER` (or `cd SERVER && npm run seed -- --clear`).
5. Add your social media links and check the contact details in `CLIENT/src/config/site.js`.

## Roles

| Role | Can do |
|---|---|
| Student | See only their own data in all 8 portals, submit complaints and assignments, edit phone/address/guardian details, change password |
| Faculty | Mark attendance, manage timetable, quizzes, assignments and study materials (edit/delete only their own) |
| Admin | Everything: accounts, complaints, buses, fees and payments, results, announcements, activities, blog, gallery, notifications |

## Notes

- Fee payments are entered by the admin (Admin Panel > Fees) and create receipts. There is no online payment gateway.
- Grades, SGPA and CGPA are entered exactly as issued; the system only adds internal + external marks.
- Required attendance is 75%. Change `ATTENDANCE_TARGET` in `SERVER/.env` to alter it.
- Reminders for assignment deadlines, quizzes and fee due dates are created automatically every 6 hours.
- Uploaded files are stored in `SERVER/uploads`. Only gallery and profile photos are public; complaint attachments, study files and submissions are served only to authorised users. For production hosting use cloud storage or a persistent disk.
- The login token is stored in the browser (localStorage). Serve the site over HTTPS in production.

## Tests

With the server running and the three demo accounts: `BASE=http://localhost:5000 ADMIN_PW=... FAC_PW=... STU_PW=... npm run smoke`
(72 API checks). Attendance maths: `cd SERVER && npm test`.
