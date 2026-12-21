import { useEffect, useState } from 'react';
import api, { errMsg } from '../../services/api';
import Pager from '../Pager.jsx';
import { fmtDate } from '../../services/format';

export default function EmailLogsPanel() {
  const [eventType, setEventType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/email-logs', { params: { eventType, status, page } }).then((r) => setData(r.data)).catch((e) => setError(errMsg(e)));
  }, [eventType, status, page]);

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <h2 className="h5 mb-0">Email notification logs ({data.total})</h2>
        <select className="form-select w-auto" value={eventType} onChange={(e) => { setPage(1); setEventType(e.target.value); }} aria-label="Event type">
          <option value="">All events</option><option value="otp">OTP</option><option value="user_login">User login</option><option value="bid_placed">Bid placed</option><option value="auction_settled">Auction settled</option><option value="inquiry">Inquiry</option>
        </select>
        <select className="form-select w-auto" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} aria-label="Delivery status">
          <option value="">Any status</option><option value="sent">Sent</option><option value="pending_smtp">Pending SMTP</option><option value="failed">Failed</option>
        </select>
      </div>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <div className="table-responsive panel p-0">
        <table className="table align-middle mb-0 ps-table">
          <thead><tr><th>Time</th><th>Event</th><th>Subject</th><th>Recipients</th><th>Status</th><th>Error</th></tr></thead>
          <tbody>
            {data.items.map((l) => (
              <tr key={l._id}>
                <td className="small text-nowrap">{fmtDate(l.createdAt)}</td>
                <td><span className="badge bg-light text-dark border">{l.eventType}</span></td>
                <td>{l.subject}</td>
                <td className="small">{(l.recipients || []).join(', ')}</td>
                <td><span className={`badge ${l.status === 'sent' ? 'bg-success' : l.status === 'failed' ? 'bg-danger' : 'bg-warning text-dark'}`}>{l.status}</span></td>
                <td className="small text-danger">{l.errorMessage}</td>
              </tr>
            ))}
            {data.items.length === 0 && <tr><td colSpan="6" className="text-center text-muted py-4">No emails logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={data.pages} onChange={setPage} />
    </div>
  );
}
