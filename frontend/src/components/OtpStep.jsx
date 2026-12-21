import { useState } from 'react';
import api, { errMsg } from '../services/api';

export default function OtpStep({ email, purpose, devOtp, onVerified }) {
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [dev, setDev] = useState(devOtp);

  const verify = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/auth/verify-otp', { email, otp, purpose });
      onVerified(r.data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError('');
    setInfo('');
    try {
      const r = await api.post('/auth/resend-otp', { email, purpose });
      setInfo(r.data.message);
      setDev(r.data.devOtp);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <form onSubmit={verify} noValidate>
      <p>Enter the 6-digit code sent to <strong>{email}</strong>. It expires in 10 minutes.</p>
      {dev && <div className="alert alert-warning py-2 small">Email is not configured on the server (dev mode). Your code is <strong>{dev}</strong>.</div>}
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      {info && <div className="alert alert-success py-2">{info}</div>}
      <label htmlFor="otp" className="form-label">Verification code</label>
      <input id="otp" className="form-control otp-input" inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} autoFocus />
      <button className="btn btn-ps w-100 mt-3" disabled={busy || otp.length !== 6}>{busy ? 'Verifying…' : 'Verify and continue'}</button>
      <button type="button" className="btn btn-link w-100 mt-1" onClick={resend}>Send a new code</button>
    </form>
  );
}
