import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { fmtDate, inr } from '../services/format';

export default function MyBids() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/bids/my-history').then((r) => setItems(r.data.items)).catch((e) => setError(errMsg(e)));
  }, []);

  return (
    <section className="section">
      <div className="container">
        <h1 className="section-title-sm mb-3">My <span className="accent">Bids</span></h1>
        {error && <div className="alert alert-danger">{error}</div>}
        {items === null && !error && <div className="text-muted">Loading…</div>}
        {items && items.length === 0 && (
          <div className="table-responsive panel p-0">
            <table className="table align-middle mb-0 ps-table">
              <thead><tr><th>Vehicle</th><th>Attempt</th><th>Your bid</th><th>Placed</th></tr></thead>
              <tbody><tr><td colSpan={4}><div className="empty-state border-0">You haven't placed any bids yet. <Link to="/vehicles">Browse live vehicles</Link>.</div></td></tr></tbody>
            </table>
          </div>
        )}
        {items && items.length > 0 && (
          <div className="table-responsive panel p-0">
            <table className="table align-middle mb-0 ps-table">
              <thead><tr><th>Vehicle</th><th>Attempt</th><th>Your bid</th><th>Placed</th></tr></thead>
              <tbody>
                {items.map((b) => (
                  <tr key={b._id}>
                    <td>{b.vehicle ? <Link to={`/vehicles/${b.vehicle._id}`}>{b.vehicle.title}</Link> : 'Removed vehicle'}</td>
                    <td>{b.attemptNumber} / 3</td>
                    <td>{inr(b.amount)}</td>
                    <td className="small text-muted">{fmtDate(b.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
