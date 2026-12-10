import { useState } from 'react';
import useFetch from '../hooks/useFetch';
import { downloadFile, errMsg } from '../services/api';
import { Page, Loader, Empty, Stat, Chip, Table, Alert, fmtDate, inr } from '../components/ui';

const TONE = { Paid: 'green', Partial: 'peach', Pending: 'red' };

export default function FeesDashboard() {
  const s = useFetch('/fees/me');
  const [err, setErr] = useState('');
  const dl = (url, name) => { setErr(''); downloadFile(url, name).catch((e) => setErr(errMsg(e))); };
  const d = s.data;
  const sems = d ? [...new Set(d.records.map((r) => r.semester))].sort((a, b) => b - a) : [];

  return (
    <Page title="Fees Dashboard" subtitle="Fee records are maintained by the accounts office. Contact them if something looks wrong.">
      <Alert>{err}</Alert>
      <Loader state={s}>
        {!d?.records.length ? <Empty>No fee records have been added for you yet.</Empty> : (
          <>
            <div className="stats">
              <Stat label="Total fees" value={inr(d.summary.total)} /><Stat label="Paid" value={inr(d.summary.paid)} tone="green" />
              <Stat label="Pending" value={inr(d.summary.pending)} tone={d.summary.pending ? 'peach' : 'green'} /><Stat label="Next due date" value={fmtDate(d.summary.nextDueDate)} />
            </div>
            {d.upcoming.length > 0 && <section className="panel mt"><h2>Upcoming deadlines</h2><ul className="plain">{d.upcoming.map((r) => <li key={r._id}><strong>{fmtDate(r.dueDate)}</strong> · {r.category} · {inr(r.amount - r.paidAmount)} due{new Date(r.dueDate) < new Date() && <Chip tone="red">Overdue</Chip>}</li>)}</ul></section>}

            <h2 className="section-title mt">Fee breakdown</h2>
            <Table head={['Semester', 'Category', 'Amount', 'Paid', 'Due amount', 'Due date', 'Status']}>
              {d.records.map((r) => <tr key={r._id}><td>{r.semester}</td><td>{r.category}</td><td>{inr(r.amount)}</td><td>{inr(r.paidAmount)}</td><td>{inr(r.amount - r.paidAmount)}</td><td>{fmtDate(r.dueDate)}</td><td><Chip tone={TONE[r.status]}>{r.status}</Chip></td></tr>)}
            </Table>

            <div className="page__head mt"><h2 className="section-title">Payment history</h2>
              <div className="btn-row no-print">{sems.map((sem) => <button key={sem} className="btn btn--ghost" onClick={() => dl(`/fees/slip/pdf?semester=${sem}`, `fee-slip-sem-${sem}.pdf`)}>Fee slip: Sem {sem} (PDF)</button>)}</div></div>
            {!d.receipts.length ? <Empty>No payments recorded yet.</Empty> : (
              <Table head={['Receipt no.', 'Date', 'Category', 'Amount', 'Transaction ID', 'Mode', '']}>
                {d.receipts.map((r) => <tr key={r._id}><td>{r.receiptNo}</td><td>{fmtDate(r.paymentDate)}</td><td>{r.feeRecord?.category}</td><td>{inr(r.amount)}</td><td>{r.transactionId || '-'}</td><td>{r.mode}</td>
                  <td><button className="link-btn" onClick={() => dl(`/fees/receipts/${r._id}/pdf`, `${r.receiptNo}.pdf`)}>Download receipt</button></td></tr>)}
              </Table>
            )}
          </>
        )}
      </Loader>
    </Page>
  );
}
