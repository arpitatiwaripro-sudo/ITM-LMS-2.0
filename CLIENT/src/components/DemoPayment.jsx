import { useEffect, useState } from 'react';
import api, { errMsg, downloadFile } from '../services/api';
import { Modal, Alert, inr } from './ui';

const FIELDS = {
  UPI: [['UPI ID (demo)', 'demo@upi']], 'Debit Card': [['Card number (demo)', '4111 1111 1111 1111'], ['Expiry', 'MM/YY']], 'Credit Card': [['Card number (demo)', '5555 5555 5555 4444'], ['Expiry', 'MM/YY']],
  'Net Banking': [['Bank (demo)', 'Demo Bank']], Wallet: [['Wallet mobile number (demo)', '9999999999']],
};

// DEMO payment: what is typed on the "details" step is kept only in this component and is never sent to the server.
export default function DemoPayment({ record, onClose, onDone }) {
  const [rules, setRules] = useState(null);
  const [step, setStep] = useState('select');
  const [method, setMethod] = useState('');
  const [amount, setAmount] = useState('');
  const [outcome, setOutcome] = useState('success');
  const [pay, setPay] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => { api.get(`/demo-payments/rules/${record._id}`).then((r) => { setRules(r.data); setAmount(String(r.data.max)); }).catch((e) => setErr(errMsg(e))); }, [record._id]);

  const next = () => {
    setErr('');
    if (!method) return setErr('Choose a payment method.');
    const a = Number(amount);
    if (!(a >= rules.min && a <= rules.max)) return setErr(`Enter an amount between ${inr(rules.min)} and ${inr(rules.max)}.`);
    setStep('details');
  };
  const confirm = async () => {
    setErr(''); setStep('processing');
    try {
      const r = await api.post('/demo-payments', { feeRecord: record._id, amount: Number(amount), method });
      await new Promise((ok) => setTimeout(ok, 1800)); // short pause so the processing screen is visible, as a real gateway would show
      const c = await api.post(`/demo-payments/${r.data._id}/complete`, { outcome });
      setPay(c.data); setStep('result'); onDone?.();
    } catch (e) { setErr(errMsg(e)); setStep('select'); }
  };
  const cancel = async () => {
    if (step === 'details' || step === 'select') return onClose();
  };

  return (
    <Modal title="Pay fees (DEMO PAYMENT)" onClose={step === 'processing' ? undefined : onClose}>
      <div className="demo-banner">DEMO PAYMENT: no real money moves, nothing here is saved against your real fee record.</div>
      <p><strong>{record.category}</strong> · Semester {record.semester}</p>
      <Alert>{err}</Alert>
      {!rules && !err && <p className="muted">Loading…</p>}
      {rules && step === 'select' && (
        <>
          <p className="muted">Balance due: <strong>{inr(rules.due)}</strong>. You may pay from {inr(rules.min)} up to the full balance.</p>
          <label className="form">Amount to pay (₹)
            <input type="number" min={rules.min} max={rules.max} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <div className="btn-row" style={{ margin: '8px 0' }}><button className="link-btn" onClick={() => setAmount(String(rules.max))}>Pay full balance</button>{rules.min < rules.max && <button className="link-btn" onClick={() => setAmount(String(rules.min))}>Pay minimum</button>}</div>
          <fieldset className="methods"><legend>Payment method</legend>
            {rules.methods.map((m) => <label key={m} className={method === m ? 'is-on' : ''}><input type="radio" name="m" checked={method === m} onChange={() => setMethod(m)} /> {m}</label>)}
          </fieldset>
          <div className="btn-row"><button className="btn" onClick={next}>Continue</button><button className="btn btn--ghost" onClick={onClose}>Cancel</button></div>
        </>
      )}
      {step === 'details' && (
        <>
          <h3>{method}: enter demonstration details</h3>
          <p className="muted">Type anything. These details are not sent or stored. Do not enter real card, UPI or bank details.</p>
          <div className="form">{(FIELDS[method] || []).map(([l, ph]) => <label key={l}>{l}<input placeholder={ph} autoComplete="off" /></label>)}</div>
          <label className="form">Demo scenario to test
            <select value={outcome} onChange={(e) => setOutcome(e.target.value)}><option value="success">Payment succeeds</option><option value="failed">Payment fails</option><option value="cancelled">Payment is cancelled</option></select>
          </label>
          <h3>Confirm</h3>
          <p>Pay <strong>{inr(amount)}</strong> by <strong>{method}</strong> for {record.category}.</p>
          <div className="btn-row"><button className="btn" onClick={confirm}>Pay {inr(amount)} (DEMO)</button><button className="btn btn--ghost" onClick={() => setStep('select')}>Back</button><button className="btn btn--ghost" onClick={cancel}>Cancel</button></div>
        </>
      )}
      {step === 'processing' && <div className="processing"><i className="spinner" /><p>Processing your demo payment…</p><p className="muted">Please do not close this window.</p></div>}
      {step === 'result' && pay && (
        <div className={`result result--${pay.status}`}>
          <h3>{pay.status === 'success' ? 'Demo payment successful' : pay.status === 'failed' ? 'Demo payment failed' : 'Demo payment cancelled'}</h3>
          <p>Demo transaction ID: <strong>{pay.demoTxnId}</strong></p>
          {pay.status === 'success' && <><p>Demo receipt no.: <strong>{pay.demoReceiptNo}</strong> · Amount {inr(pay.amount)} · {pay.method}</p>
            <button className="btn" onClick={() => downloadFile(`/demo-payments/${pay._id}/receipt`, `${pay.demoReceiptNo}.pdf`).catch((e) => setErr(errMsg(e)))}>Download demo receipt (PDF)</button></>}
          {pay.status === 'failed' && <p>{pay.failureReason}. You can try again.</p>}
          <p className="muted">This was a demonstration. Your real fee balance has not changed.</p>
          <div className="btn-row"><button className="btn btn--ghost" onClick={onClose}>Close</button></div>
        </div>
      )}
    </Modal>
  );
}
