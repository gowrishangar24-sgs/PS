import { useEffect, useState } from 'react';
import api, { errMsg } from '../../services/api';
import { fmtDate, inr } from '../../services/format';

export default function BidsPanel() {
  const [attempt, setAttempt] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [vehicles, setVehicles] = useState([]);
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/vehicles', { params: { status: 'all', limit: 100 } }).then((r) => setVehicles(r.data.items)).catch(() => {});
  }, []);

  useEffect(() => {
    const load = () => {
      api.get('/admin/bids', { params: { attempt, vehicleId, limit: 100 } })
        .then((r) => setData(r.data))
        .catch((e) => setError(errMsg(e)));
    };
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [attempt, vehicleId]);

  const cards = data.items.reduce((result, bid) => {
    const user = bid.userId || {};
    const vehicle = bid.vehicleId || {};
    const key = `${user._id || 'unknown'}_${vehicle._id || 'unknown'}`;
    if (!result.has(key)) result.set(key, { key, user, vehicle, bids: [] });
    result.get(key).bids.push(bid);
    return result;
  }, new Map());

  const groupedCards = [...cards.values()].map((card) => ({
    ...card,
    bids: [...card.bids].sort((a, b) => a.attemptNumber - b.attemptNumber),
    newest: Math.max(...card.bids.map((bid) => new Date(bid.createdAt).getTime() || 0)),
  })).sort((a, b) => b.newest - a.newest);

  const totalBidRows = data.items.length;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3">
        <select className="form-select w-auto" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} aria-label="Vehicle">
          <option value="">All vehicles</option>
          {vehicles.map((v) => <option key={v._id} value={v._id}>{v.title}</option>)}
        </select>
        <select className="form-select w-auto" value={attempt} onChange={(e) => setAttempt(e.target.value)} aria-label="Attempt">
          <option value="">Any attempt</option><option value="1">Attempt 1</option><option value="2">Attempt 2</option><option value="3">Attempt 3 (final)</option>
        </select>
      </div>
      {error && <div className="alert alert-danger py-2">{error}</div>}

      <h2 className="h6 mb-3">Customer bids ({groupedCards.length} customer lot(s) • {totalBidRows} bids)</h2>

      {groupedCards.length === 0 ? (
        <div className="empty-state">No bids match these filters.</div>
      ) : (
        <div className="customer-bid-grid">
          {groupedCards.map((card) => {
            const name = card.user.name || 'Customer';
            const initial = name.trim().charAt(0).toUpperCase();
            const username = card.user.username ? `@${card.user.username}` : '';
            const phone = String(card.user.phone || '').replace(/\D/g, '').slice(-10);
            const used = card.bids.length;
            const highest = card.bids.length ? Math.max(...card.bids.map((bid) => bid.amount)) : 0;
            return (
              <article className="customer-bid-card" key={card.key}>
                <header className="customer-bid-header">
                  <div className="customer-bid-person">
                    <span className="customer-avatar">{initial}</span>
                    <div className="customer-bid-details">
                      <div className="customer-name-line">
                        <strong>{name}</strong>
                        {username && <span className="username-pill">{username}</span>}
                      </div>
                      <div className="customer-contact">{card.user.email || '—'}</div>
                      <div className="customer-contact">Mobile: {phone
                        ? <a href={`tel:+91${phone}`}>{card.user.phone}</a>
                        : <span className="text-muted">Not provided</span>}</div>
                    </div>
                  </div>
                  <div className="customer-bid-vehicle">
                    {card.vehicle._id ? (
                      <a href={`/vehicles/${card.vehicle._id}`} className="vehicle-badge">{card.vehicle.title || 'Vehicle'}</a>
                    ) : <span className="vehicle-badge">{card.vehicle.title || 'Vehicle'}</span>}
                    <span className={`bid-progress-pill ${used >= 3 ? 'full' : ''}`}>{used} / 3</span>
                  </div>
                </header>
                <div className="customer-bid-body">
                  <div className="table-responsive customer-bid-table-wrap">
                    <table className="table align-middle mb-0 customer-bid-table">
                      <thead><tr><th>Bid</th><th>Amount</th><th>Previous</th><th>Email</th><th>Time</th></tr></thead>
                      <tbody>
                        {[1, 2, 3].map((slot) => {
                          const bid = card.bids.find((item) => item.attemptNumber === slot);
                          const highlighted = attempt && Number(attempt) === slot;
                          return bid ? (
                            <tr key={slot} className={highlighted ? 'attempt-highlight' : ''}>
                              <td><span className={`bid-slot-pill ${slot === 3 ? 'full' : ''}`}>{slot}/3</span></td>
                              <td><strong>{inr(bid.amount)}</strong></td>
                              <td className="text-muted">{bid.previousHighestBid ? inr(bid.previousHighestBid) : '—'}</td>
                              <td><span className={`email-status-pill ${bid.emailStatus}`}>{bid.emailStatus}</span></td>
                              <td className="small">{fmtDate(bid.createdAt)}</td>
                            </tr>
                          ) : (
                            <tr key={slot} className={highlighted ? 'attempt-highlight unused-row' : 'unused-row'}>
                              <td><span className="bid-slot-pill muted">Bid {slot}/3</span></td>
                              <td colSpan="4" className="text-muted">Not submitted yet</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="customer-bid-summary">Highest bid by this customer: <strong>{inr(highest)}</strong> • {used} / 3 bids used</div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
