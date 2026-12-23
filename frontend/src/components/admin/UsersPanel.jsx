import { useEffect, useState } from 'react';
import api, { errMsg } from '../../services/api';
import Pager from '../Pager.jsx';
import { fmtDate } from '../../services/format';

export default function UsersPanel() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      api.get('/admin/users', { params: { search, page } }).then((r) => setData(r.data)).catch((e) => setError(errMsg(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [search, page]);

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
        <h2 className="h5 mb-0">Customer directory ({data.total})</h2>
        <input className="form-control w-auto" placeholder="Search name, email or phone" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} aria-label="Search customers" />
      </div>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <div className="table-responsive panel p-0">
        <table className="table align-middle mb-0 ps-table">
          <thead><tr><th>Name</th><th>Email</th><th>Mobile Number</th><th>Verified</th><th>Bids</th><th>Last login</th><th>Joined</th></tr></thead>
          <tbody>
            {data.items.map((u) => (
              <tr key={u._id}>
                <td>{u.name}</td><td>{u.email}</td><td>{u.phone
                  ? <a href={`tel:+91${String(u.phone).replace(/\D/g, '').slice(-10)}`}>{u.phone}</a>
                  : <span className="text-muted">Not provided</span>}</td>
                <td>{u.isVerified ? <span className="badge bg-success">Yes</span> : <span className="badge bg-warning text-dark">No</span>}</td>
                <td>{u.bidsCount}</td><td className="small">{fmtDate(u.lastLoginAt)}</td><td className="small">{fmtDate(u.createdAt)}</td>
              </tr>
            ))}
            {data.items.length === 0 && <tr><td colSpan="7" className="text-center text-muted py-4">No customers found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={data.pages} onChange={setPage} />
    </div>
  );
}
