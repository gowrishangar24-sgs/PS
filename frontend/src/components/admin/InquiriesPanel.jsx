import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../services/api';
import { fmtDate } from '../../services/format';

export default function InquiriesPanel() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get('/admin/inquiries', { params: { status } }).then((r) => setItems(r.data.items)).catch((e) => setError(errMsg(e)));
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const update = async (id, s) => {
    try { await api.patch(`/admin/inquiries/${id}`, { status: s }); load(); } catch (e) { setError(errMsg(e)); }
  };

  return (
    <div>
      <div className="d-flex gap-2 align-items-center mb-3">
        <h2 className="h5 mb-0">Inquiries</h2>
        <select className="form-select w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
        </select>
      </div>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <div className="table-responsive panel p-0">
        <table className="table align-middle mb-0 ps-table">
          <thead><tr><th>From</th><th>Message</th><th>Vehicle</th><th>Received</th><th>Status</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i._id}>
                <td>{i.name}<div className="small text-muted">{i.email}{i.phone ? ` · ${i.phone}` : ''}</div></td>
                <td style={{ maxWidth: 360 }}>{i.message}</td>
                <td>{i.vehicleId?.title || '—'}</td>
                <td className="small">{fmtDate(i.createdAt)}</td>
                <td>
                  <select className="form-select form-select-sm" value={i.status} onChange={(e) => update(i._id, e.target.value)} aria-label="Update status">
                    <option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
                  </select>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan="5" className="text-center text-muted py-4">No inquiries yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
