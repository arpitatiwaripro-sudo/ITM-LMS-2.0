const path = require('path');
const PDFDocument = require('pdfkit');

const LOGO = path.join(__dirname, '..', 'assets', 'itm-logo.png');
const NAVY = '#263653';
const inr = (n) => `Rs. ${Number(n || 0).toLocaleString('en-IN')}`;
const date = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');

function start(res, filename, title) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);
  doc.rect(0, 0, 595, 96).fill('#4ba89c');
  doc.image(LOGO, 40, 6, { height: 84 });
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(15).text('Institute of Technology & Management', 250, 30, { width: 305, align: 'right' });
  doc.font('Helvetica').fontSize(10).text('Gwalior, Madhya Pradesh, India', 250, 52, { width: 305, align: 'right' });
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(16).text(title, 40, 116, { align: 'center', width: 515 });
  doc.moveDown(1);
  return doc;
}

function info(doc, rows) {
  doc.font('Helvetica').fontSize(10.5);
  rows.forEach(([k, v]) => {
    const y = doc.y;
    doc.font('Helvetica-Bold').fillColor(NAVY).text(`${k}:`, 40, y, { width: 150 });
    doc.font('Helvetica').text(String(v ?? '-'), 190, y, { width: 365 });
  });
  doc.moveDown(0.8);
}

function table(doc, headers, widths, rows) {
  let y = doc.y;
  const draw = (cells, bold, fill) => {
    if (y > 760) { doc.addPage(); y = 50; }
    if (fill) doc.rect(40, y - 3, 515, 20).fill(fill);
    doc.fillColor(NAVY).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5);
    let x = 44;
    cells.forEach((c, i) => { doc.text(String(c ?? '-'), x, y, { width: widths[i] - 8, lineBreak: false, ellipsis: true }); x += widths[i]; });
    y += 20;
  };
  draw(headers, true, '#E3EEFB');
  rows.forEach((r) => draw(r));
  doc.y = y + 6;
  doc.x = 40;
}

exports.receiptPdf = (res, { receipt, record, student, profile }) => {
  const doc = start(res, `receipt-${receipt.receiptNo}.pdf`, 'Fee Receipt');
  info(doc, [
    ['Receipt number', receipt.receiptNo], ['Reference / Transaction ID', receipt.transactionId || '-'],
    ['Student name', student.name], ['Enrollment number', profile?.enrollmentNo || student.enrollmentNo],
    ['Course / Branch', [profile?.course, profile?.branch].filter(Boolean).join(' / ') || '-'], ['Semester', record.semester],
    ['Fee category', record.category], ['Payment date', date(receipt.paymentDate)], ['Payment mode', receipt.mode],
  ]);
  table(doc, ['Total fees', 'Paid (this receipt)', 'Total paid so far', 'Remaining'], [130, 130, 130, 125],
    [[inr(record.amount), inr(receipt.amount), inr(record.paidAmount), inr(record.amount - record.paidAmount)]]);
  doc.fontSize(9).fillColor('#54627C').text('This is a computer-generated receipt issued from ITM LMS records.', 40, doc.y + 20);
  doc.end();
};

exports.feeSlipPdf = (res, { records, receipts, student, profile, semester }) => {
  const doc = start(res, `fee-slip-sem-${semester}.pdf`, `Fee Slip - Semester ${semester}`);
  info(doc, [['Student name', student.name], ['Enrollment number', profile?.enrollmentNo || student.enrollmentNo], ['Course / Branch', [profile?.course, profile?.branch].filter(Boolean).join(' / ') || '-'], ['Semester', semester]]);
  table(doc, ['Fee category', 'Amount', 'Paid', 'Remaining', 'Due date', 'Status'], [155, 80, 80, 80, 70, 50],
    records.map((r) => [r.category, inr(r.amount), inr(r.paidAmount), inr(r.amount - r.paidAmount), date(r.dueDate), r.status]));
  const total = records.reduce((s, r) => s + r.amount, 0), paid = records.reduce((s, r) => s + r.paidAmount, 0);
  info(doc, [['Total fees', inr(total)], ['Paid fees', inr(paid)], ['Remaining fees', inr(total - paid)]]);
  if (receipts.length) {
    doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text('Payments', 40, doc.y); doc.moveDown(0.4);
    table(doc, ['Receipt no.', 'Payment date', 'Amount', 'Transaction ID'], [140, 100, 100, 175],
      receipts.map((r) => [r.receiptNo, date(r.paymentDate), inr(r.amount), r.transactionId || '-']));
  }
  doc.end();
};

exports.resultPdf = (res, { result, student, profile }) => {
  const doc = start(res, `result-sem-${result.semester}.pdf`, `Semester ${result.semester} Result - ${result.examSession}`);
  info(doc, [
    ['Student name', student.name], ['Enrollment number', profile?.enrollmentNo || student.enrollmentNo],
    ['Course / Branch', [profile?.course, profile?.branch].filter(Boolean).join(' / ') || '-'], ['Semester', result.semester], ['Examination session', result.examSession],
  ]);
  table(doc, ['Subject', 'Code', 'Internal', 'External', 'Total', 'Grade', 'GP'], [160, 70, 60, 60, 50, 55, 60],
    result.subjects.map((s) => [s.name, s.code, s.internal, s.external, s.total, s.grade, s.gradePoint]));
  info(doc, [['SGPA', result.sgpa], ['CGPA', result.cgpa], ['Result status', result.status]]);
  doc.end();
};

exports.demoReceiptPdf = (res, { payment, record, student, profile }) => {
  const doc = start(res, `demo-receipt-${payment.demoReceiptNo}.pdf`, 'DEMO PAYMENT RECEIPT');
  doc.fillColor('#B3261E').font('Helvetica-Bold').fontSize(11).text('DEMO ONLY: no money was paid and this is NOT a valid fee receipt.', 40, doc.y, { align: 'center', width: 515 });
  doc.moveDown(1);
  info(doc, [['Demo receipt no.', payment.demoReceiptNo], ['Demo transaction ID', payment.demoTxnId], ['Student name', student.name], ['Enrollment number', profile?.enrollmentNo || student.enrollmentNo],
    ['Fee category', record?.category], ['Semester', record?.semester], ['Demo amount', inr(payment.amount)], ['Method', payment.method], ['Date', date(payment.completedAt)]]);
  doc.save().rotate(-30, { origin: [300, 450] }).fontSize(80).fillColor('#E9E8F8').opacity(0.5).text('DEMO', 150, 400).restore();
  doc.end();
};

exports.salaryPdf = (res, { record, faculty }) => {
  const doc = start(res, `salary-${record.month}.pdf`, `Salary Statement - ${record.month}`);
  info(doc, [['Faculty', faculty.name], ['Employee ID', faculty.employeeId], ['Department', faculty.department], ['Month', record.month], ['Status', record.status + (record.paidOn ? ` (${date(record.paidOn)})` : '')]]);
  table(doc, ['Item', 'Amount'], [380, 135], [['Basic salary', inr(record.basic)], ['Allowances', inr(record.allowances)], ['Gross salary', inr(record.gross)],
    ...record.deductions.map((d) => [`Deduction: ${d.reason}`, `- ${inr(d.amount)}`]), ...record.charges.map((c) => [`${c.type}${c.remarks ? ` (${c.remarks})` : ''}`, `- ${inr(c.amount)}`]), ['NET SALARY', inr(record.net)]]);
  doc.end();
};
