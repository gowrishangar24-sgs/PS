import { useEffect, useState } from 'react';
import api, { errMsg } from '../services/api';
import VehicleCard from '../components/VehicleCard.jsx';
import Pager from '../components/Pager.jsx';

export default function Vehicles() {
  const [filters, setFilters] = useState({ search: '', status: 'live', fuel: '', damageCategory: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      api
        .get('/vehicles', { params: { ...filters, page, limit: 12 } })
        .then((r) => {
          setData(r.data);
          setError('');
        })
        .catch((e) => setError(errMsg(e)))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [filters, page]);

  const set = (k) => (e) => {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: e.target.value }));
  };

  return (
    <section className="section">
      <div className="container">
        <h1 className="section-title-sm mb-1">All <span className="accent">Vehicles</span></h1>
        <p className="text-muted">{data.total} vehicle{data.total === 1 ? '' : 's'} found</p>

        <div className="filter-bar">
          <input className="form-control" placeholder="Search make, model or location" value={filters.search} onChange={set('search')} aria-label="Search vehicles" />
          <select className="form-select" value={filters.status} onChange={set('status')} aria-label="Status">
            <option value="live">Live auctions</option>
            <option value="sold">Sold</option>
            <option value="unsold">Unsold</option>
            <option value="expired">Expired</option>
            <option value="all">All</option>
          </select>
          <select className="form-select" value={filters.fuel} onChange={set('fuel')} aria-label="Fuel type">
            <option value="">Any fuel</option>
            <option>Petrol</option><option>Diesel</option><option>CNG</option><option>Electric</option><option>Hybrid</option>
          </select>
          <select className="form-select" value={filters.damageCategory} onChange={set('damageCategory')} aria-label="Damage type">
            <option value="">Any damage</option>
            <option>Accidental</option><option>Flood</option><option>Total Loss</option><option>Damaged</option>
          </select>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}
        {loading && <div className="text-muted py-4">Loading…</div>}
        {!loading && !error && data.items.length === 0 && <div className="empty-state">No vehicles match these filters. Try clearing the search or choosing another status.</div>}

        <div className="v-grid v-grid-auto">
          {data.items.map((v) => <VehicleCard key={v._id} vehicle={v} />)}
        </div>
        <Pager page={page} pages={data.pages} onChange={setPage} />
      </div>
    </section>
  );
}
