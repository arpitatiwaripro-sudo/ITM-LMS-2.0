import { Fragment, useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg, downloadFile } from '../services/api';
import {
  Page,
  Alert,
  Loader,
  Empty,
  Chip,
  Table,
  fmtDate,
  fmtDateTime
} from '../components/ui';

export const CATEGORIES = {
  Academic: 'Academic Issues',
  Administration: 'Administration Issues',
  Maintenance: 'Maintenance Issues',
  Bus: 'Bus-related Issues',
  Misbehaviour: 'Misbehaviour or Harassment',
  Fighting: 'Fighting or Physical Altercations',
  Other: 'Other College-related Issues'
};

const ISSUES = {
  Academic: [
    'Faculty-related issue',
    'Teaching-related issue',
    'Examination problem',
    'Assignment-related problem',
    'Academic scheduling issue'
  ],
  Administration: [
    'Documentation problem',
    'Office-related issue',
    'ID card problem',
    'Administrative support',
    'Other administrative issue'
  ],
  Maintenance: [
    'Classroom maintenance',
    'Electricity problem',
    'Water supply issue',
    'Washroom maintenance',
    'Furniture problem',
    'Laboratory maintenance'
  ],
  Bus: [
    'Bus delay',
    'Driver behaviour',
    'Route or stop problem',
    'Bus condition',
    'Other bus issue'
  ],
  Misbehaviour: [
    'Misbehaviour',
    'Harassment',
    'Ragging',
    'Other'
  ],
  Fighting: [
    'Fight or physical altercation',
    'Threat',
    'Other'
  ],
  Other: [
    'General college issue'
  ]
};

// Main complaint departments
export const DEPARTMENTS = [
  { value: 'dsw', label: 'DSW' },
  { value: 'wec', label: 'Women Empowerment Cell (WEC)' },
  { value: 'hod', label: 'HOD' },
  { value: 'bus_incharge', label: 'Bus Incharge' },
  { value: 'dean_admin', label: 'Dean Administration' }
];

// Departments under HOD
export const HOD_DEPARTMENTS = [
  'CSE',
  'Emerging Technologies',
  'IT',
  'Civil',
  'EC',
  'Mechanical'
];

export const TONE = {
  Submitted: 'blue',
  Pending: 'lavender',
  'Under Review': 'lavender',
  Forwarded: 'blue',
  'In Progress': 'peach',
  Resolved: 'green',
  Rejected: 'red'
};

const empty = {
  title: '',
  category: 'Academic',
  issueType: '',
  department: '',
  hodDepartment: '',
  description: ''
};

export default function ComplaintPortal() {
  const list = useFetch('/complaints/mine');

  const [f, setF] = useState(empty);
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);

  // Form field handler
  const set = (key) => (e) => {
    const value =
      e.target.type === 'checkbox'
        ? e.target.checked
        : e.target.value;

    setF((prev) => ({
      ...prev,
      [key]: value,

      // Reset issue type when category changes
      ...(key === 'category'
        ? { issueType: '' }
        : {}),

      // Reset HOD department when another department is selected
      ...(key === 'department'
        ? { hodDepartment: '' }
        : {})
    }));
  };

  // Submit complaint
  const submit = async (e) => {
    e.preventDefault();

    setMsg(null);

    // HOD department validation
    if (f.department === 'hod' && !f.hodDepartment) {
      setMsg({
        type: 'error',
        text: 'Please select the HOD department.'
      });
      return;
    }

    setBusy(true);

    try {
      const fd = new FormData();

      Object.entries(f).forEach(([key, value]) => {
        fd.append(key, value);
      });

      if (file) {
        fd.append('file', file);
      }

      const response = await api.post('/complaints', fd);

      setMsg({
        type: 'success',
        text: `Complaint submitted successfully. Your complaint ID is ${response.data.complaintId}.`
      });

      setF(empty);
      setFile(null);

      e.target.reset();

      // Refresh complaint history
      list.reload();

    } catch (error) {
      setMsg({
        type: 'error',
        text: errMsg(error)
      });

    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      title="Complaint Box"
      subtitle="Submit a complaint and track it until it is resolved."
    >

      {/* NEW COMPLAINT FORM */}
      <form
        className="panel form form--grid"
        onSubmit={submit}
      >

        <h2 className="full">New complaint</h2>

        <div className="full">
          <Alert type={msg?.type}>
            {msg?.text}
          </Alert>
        </div>

        {/* Complaint title */}
        <label className="full">
          Complaint title

          <input
            type="text"
            value={f.title}
            onChange={set('title')}
            maxLength={150}
            placeholder="Enter complaint title"
            required
          />
        </label>

        {/* Category */}
        <label>
          Category

          <select
            value={f.category}
            onChange={set('category')}
            required
          >
            {Object.entries(CATEGORIES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>

        {/* Issue type */}
        <label>
          Issue type

          <select
            value={f.issueType}
            onChange={set('issueType')}
            required
          >
            <option value="">Select issue type...</option>

            {ISSUES[f.category].map((issue) => (
              <option key={issue} value={issue}>
                {issue}
              </option>
            ))}
          </select>
        </label>

        {/* Main department */}
        <label>
          Forward complaint to

          <select
            value={f.department}
            onChange={set('department')}
            required
          >
            <option value="">Select department...</option>

            {DEPARTMENTS.map((department) => (
              <option
                key={department.value}
                value={department.value}
              >
                {department.label}
              </option>
            ))}
          </select>
        </label>

        {/* HOD department - appears only when HOD is selected */}
        {f.department === 'hod' && (
          <label>
            Select HOD Department

            <select
              value={f.hodDepartment}
              onChange={set('hodDepartment')}
              required
            >
              <option value="">
                Select department...
              </option>

              {HOD_DEPARTMENTS.map((department) => (
                <option
                  key={department}
                  value={department}
                >
                  {department}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Submission date */}
        <label>
          Submission date

          <input
            value={fmtDate(new Date())}
            readOnly
          />
        </label>

        {/* Description */}
        <label className="full">
          Description

          <textarea
            rows={4}
            value={f.description}
            onChange={set('description')}
            maxLength={2000}
            placeholder="Explain your complaint in detail..."
            required
          />
        </label>

        {/* Attachment */}
        <label className="full">
          Photo, video or document

          <small className="muted">
            Optional: JPG, PNG, PDF, DOC, MP4, MOV. Maximum size 25 MB.
          </small>

          <input
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,.doc,.docx,.mp4,.mov,.webm"
            onChange={(e) =>
              setFile(e.target.files[0] || null)
            }
          />
        </label>

        {/* Privacy information */}
        <div className="full">
          <p className="muted">
            Your complaint will be routed to the selected department.
            HOD complaints will be visible only to the responsible HOD
            and authorized personnel of the selected department.
          </p>
        </div>

        {/* Submit button */}
        <div className="full">
          <button
            className="btn"
            type="submit"
            disabled={busy}
          >
            {busy ? 'Submitting...' : 'Submit complaint'}
          </button>
        </div>

      </form>

      {/* COMPLAINT HISTORY */}
      <h2 className="section-title mt">
        Complaint history
      </h2>

      <Loader state={list}>

        {!list.data?.length ? (

          <Empty>
            You have not submitted any complaints yet.
          </Empty>

        ) : (

          <Table
            head={[
              'ID',
              'Title',
              'Category',
              'Submitted',
              'Assigned to',
              'Status',
              'Remarks',
              'Updated'
            ]}
          >

            {list.data.map((complaint) => (

              <Fragment key={complaint._id}>

                <tr
                  className="clickable"
                  onClick={() =>
                    setOpen(
                      open === complaint._id
                        ? null
                        : complaint._id
                    )
                  }
                >

                  <td>{complaint.complaintId}</td>

                  <td>{complaint.title}</td>

                  <td>
                    {CATEGORIES[complaint.category] ||
                      complaint.category}
                  </td>

                  <td>
                    {fmtDate(complaint.createdAt)}
                  </td>

                  <td>
                    {complaint.assignedDepartment || '-'}
                  </td>

                  <td>
                    <Chip tone={TONE[complaint.status]}>
                      {complaint.status}
                    </Chip>
                  </td>

                  <td>
                    {complaint.remarks || '-'}
                  </td>

                  <td>
                    {fmtDate(complaint.updatedAt)}
                  </td>

                </tr>

                {/* Complaint details */}
                {open === complaint._id && (

                  <tr>
                    <td colSpan={8} className="detail">

                      <p>
                        <strong>Department:</strong>{' '}
                        {complaint.department}

                        {' · '}

                        <strong>Issue:</strong>{' '}
                        {complaint.issueType || '-'}
                      </p>

                      <p>
                        {complaint.description}
                      </p>

                      {/* Reply attachments */}
                      {complaint.responseFiles?.map((file, index) => (

                        <div key={index}>

                          <button
                            type="button"
                            className="link-btn"
                            onClick={() =>
                              downloadFile(
                                `/complaints/${complaint._id}/files/${index}`,
                                file.originalName
                              )
                            }
                          >
                            Download reply: {file.originalName}
                          </button>

                        </div>

                      ))}

                      {/* Student attachment */}
                      {complaint.attachment?.path && (

                        <button
                          type="button"
                          className="link-btn"
                          onClick={() =>
                            downloadFile(
                              `/complaints/${complaint._id}/attachment`,
                              complaint.attachment.originalName
                            )
                          }
                        >
                          Download attachment
                        </button>

                      )}

                      {/* Complaint timeline */}
                      <ol className="timeline">

                        {complaint.history?.map((history, index) => (

                          <li key={index}>

                            <Chip tone={TONE[history.status]}>
                              {history.status}
                            </Chip>

                            {' '}

                            {fmtDateTime(history.at)}

                            {history.remarks
                              ? ` · ${history.remarks}`
                              : ''}

                          </li>

                        ))}

                      </ol>

                    </td>
                  </tr>

                )}

              </Fragment>

            ))}

          </Table>

        )}

      </Loader>

    </Page>
  );
}