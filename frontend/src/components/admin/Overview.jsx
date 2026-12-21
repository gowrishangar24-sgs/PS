import { useEffect, useState } from 'react';
import api, { errMsg } from '../../services/api';

export default function Overview() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const load = () => api.get('/admin/stats').then((r) => setS(r.data)).catch((e) => setError(errMsg(e)));
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);
  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!s) return <div className="text-muted">Loading…</div>;
  const cards = [
    ['Live Auctions', s.liveAuctions ?? s.vehicles?.live ?? 0],
    ['Total Bids Today', s.bidsToday || 0],
    ['Sold / Pending Settlement', `${s.soldOrPending?.sold ?? s.vehicles?.sold ?? 0} / ${s.soldOrPending?.pendingSettlement ?? ((s.vehicles?.unsold || 0) + (s.vehicles?.expired || 0))}`],
    ['Total Bid Volume (₹)', `₹${Number(s.totalBidVolume || 0).toLocaleString('en-IN')}`],
  ];
  return (
    <div className="row g-3">
      {cards.map(([k, v]) => (
        <div className="col-6 col-md-4 col-xl-3" key={k}>
          <div className="stat-card"><span>{k}</span><strong>{v}</strong></div>
        </div>
      ))}
    </div>
  );
}
