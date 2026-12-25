import { useState } from 'react';
import Modal from './Modal.jsx';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';

export default function InquiryModal({ show, onClose, vehicleId = null, vehicleTitle = '' }) {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const val = (k) => form[k] || (k === 'name' ? user?.name : k === 'email' ? user?.email : k === 'phone' ? user?.phone : '') || '';
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const close = () => {
    setDone('');
    setError('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/public/inquiries', {
        name: val('name'),
        email: val('email'),
        phone: val('phone'),
        message: form.message || (vehicleTitle ? `I'd like to know more about ${vehicleTitle}.` : ''),
        vehicleId,
      });
      setDone(r.data.message);
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal show={show} onClose={close} title={vehicleTitle ? `Ask about ${vehicleTitle}` : 'Contact Planet Salvages'}>
      {done ? (
        <div className="text-center py-3">
          <p className="fw-semibold mb-3">{done}</p>
          <button className="btn btn-ps" onClick={close}>Close</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          {error && <div className="alert alert-danger py-2">{error}</div>}
          <div className="mb-3">
            <label className="form-label" htmlFor="iq-name">Your name</label>
            <input id="iq-name" className="form-control" value={val('name')} onChange={set('name')} required />
          </div>
          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label" htmlFor="iq-email">Email</label>
              <input id="iq-email" type="email" className="form-control" value={val('email')} onChange={set('email')} required />
            </div>
            <div className="col-sm-6">
              <label className="form-label" htmlFor="iq-phone">Phone</label>
              <input id="iq-phone" className="form-control" value={val('phone')} onChange={set('phone')} />
            </div>
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="iq-msg">How can we help?</label>
            <textarea
              id="iq-msg"
              rows="4"
              className="form-control"
              value={form.message || (vehicleTitle ? `I'd like to know more about ${vehicleTitle}.` : '')}
              onChange={set('message')}
              required
            />
          </div>
          <button className="btn btn-ps w-100" disabled={busy}>{busy ? 'Sending…' : 'Send inquiry'}</button>
        </form>
      )}
    </Modal>
  );
}
