import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errMsg, imageSource, imgUrl } from '../../services/api';
import Modal from '../Modal.jsx';
import Pager from '../Pager.jsx';
import { fmtDate, inr, statusLabel } from '../../services/format';
import { useNavigate } from 'react-router-dom';

const EMPTY = {
  title: '', make: '', model: '', year: '', fuelType: 'Petrol', transmission: 'Manual', regNumberMasked: '',
  damageCategory: 'Accidental', damageDescription: '', location: '', initialBid: '', minIncrement: 5000,
  reservePrice: '', minBiddersForQuorum: 1, durationHours: 72, auctionEndsAt: '', isFeatured: true, imageUrls: '',
  inspection: { keyAvailable: 'Unknown', engineStatus: 'Unknown', rcStatus: 'Unknown', primaryImpact: 'Unknown', odometerKm: '' },
};

const toLocalInput = (d) => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 16);
};

export default function VehicleManager({ slot }) {
  const navigate = useNavigate();
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | vehicle
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [stats, setStats] = useState(null);
  const [activeTab, setActiveTab] = useState('details');
  const [photoItems, setPhotoItems] = useState([]);
  const [urlDraft, setUrlDraft] = useState('');
  const photoItemsRef = useRef(photoItems);
  photoItemsRef.current = photoItems;

  const load = useCallback(() => {
    api
      .get('/vehicles', { params: { status, page, limit: 10 } })
      .then((r) => setData(r.data))
      .catch((e) => setError(errMsg(e)));
  }, [status, page]);
  useEffect(() => { load(); }, [load]);
  const refreshStats = useCallback(() => {
    api.get('/admin/stats').then((r) => setStats(r.data)).catch(() => {});
  }, []);
  useEffect(() => { refreshStats(); }, [refreshStats]);
  useEffect(() => () => {
    photoItemsRef.current.forEach((item) => { if (item.kind === 'new') URL.revokeObjectURL(item.src); });
  }, []);

  const openNew = () => navigate(`/admin-${slot}/vehicles/new`);
  const openEdit = (v) => {
    navigate(`/admin-${slot}/vehicles/${v._id}/edit`);
    setForm({
      ...EMPTY, ...v,
      inspection: { ...EMPTY.inspection, ...(v.inspection || {}) },
      year: v.year ?? '', reservePrice: v.reservePrice ?? '', durationHours: '',
      auctionEndsAt: toLocalInput(v.auctionEndsAt), imageUrls: (v.images || []).map(imageSource).filter(Boolean).join('\n'),
    });
    setFiles([]); setPhotoItems((v.images || []).map(imageSource).filter(Boolean).map((src) => ({ id: `existing-${src}`, src, kind: 'existing', name: src }))); setUrlDraft(''); setActiveTab('details'); setFormError(''); setEditing(v);
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const addFiles = (fileList) => {
    const selected = Array.from(fileList || []);
    const accepted = selected.filter((f) => /^image\/(jpeg|jpg|png|webp)$/i.test(f.type) && f.size <= 5 * 1024 * 1024);
    if (selected.length !== accepted.length) setFormError('Rejected: only JPG, PNG or WEBP files up to 5 MB are allowed.');
    if (photoItems.length + accepted.length > 20) {
      setFormError('A vehicle can have a maximum of 20 photos.');
      return;
    }
    setPhotoItems((items) => [...items, ...accepted.map((file, i) => ({ id: `new-${Date.now()}-${i}-${file.name}`, file, src: URL.createObjectURL(file), kind: 'new', name: file.name }))]);
  };

  const removePhoto = (id) => setPhotoItems((items) => {
    const found = items.find((item) => item.id === id);
    if (found?.kind === 'new') URL.revokeObjectURL(found.src);
    return items.filter((item) => item.id !== id);
  });

  const setCover = (id) => setPhotoItems((items) => {
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) return items;
    const copy = [...items];
    const [cover] = copy.splice(index, 1);
    return [cover, ...copy];
  });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      const fd = new FormData();
      const keys = ['title', 'make', 'model', 'year', 'fuelType', 'transmission', 'regNumberMasked', 'damageCategory', 'damageDescription', 'location', 'initialBid', 'minIncrement', 'reservePrice', 'minBiddersForQuorum', 'isFeatured', 'imageUrls'];
      keys.forEach((k) => fd.append(k, form[k] ?? ''));
      fd.append('inspection', JSON.stringify(form.inspection || {}));
      const newItems = photoItems.filter((item) => item.kind === 'new');
      const manifest = photoItems.map((item) => item.kind === 'existing' ? item.src : `__upload_${newItems.findIndex((newItem) => newItem.id === item.id)}`);
      fd.append('imageManifest', JSON.stringify(manifest));
      fd.append('coverIndex', '0');
      if (editing === 'new') {
        if (form.auctionEndsAt) fd.append('auctionEndsAt', new Date(form.auctionEndsAt).toISOString());
        else fd.append('durationHours', form.durationHours || 72);
      } else if (form.auctionEndsAt) {
        fd.append('auctionEndsAt', new Date(form.auctionEndsAt).toISOString());
      }
      newItems.forEach((item) => fd.append('images', item.file));
      if (editing === 'new') await api.post('/vehicles', fd);
      else await api.put(`/vehicles/${editing._id}`, fd);
      setEditing(null);
      setNotice(editing === 'new' ? 'Vehicle posted.' : 'Vehicle updated.');
      load();
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn, okMsg) => {
    setError(''); setNotice('');
    try {
      await fn();
      setNotice(okMsg);
      load();
      refreshStats();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div>
      {stats && (
        <div className="row g-3 mb-3">
          {[
            ['Live Auctions', stats.liveAuctions || 0],
            ['Total Bids Today', stats.bidsToday || 0],
            ['Sold / Pending Settlement', `${stats.soldOrPending?.sold || 0} / ${stats.soldOrPending?.pendingSettlement || 0}`],
            ['Total Bid Volume (₹)', inr(stats.totalBidVolume || 0)],
          ].map(([label, value]) => (
            <div className="col-6 col-xl-3" key={label}>
              <div className="stat-card kpi-card"><span>{label}</span><strong>{value}</strong></div>
            </div>
          ))}
        </div>
      )}
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
        <div className="d-flex gap-2 align-items-center">
          <h2 className="h5 mb-0">Vehicle ads ({data.total})</h2>
          <select className="form-select form-select-sm w-auto" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} aria-label="Filter by status">
            <option value="all">All</option><option value="live">Live</option><option value="sold">Sold</option><option value="unsold">Unsold</option><option value="expired">Expired</option><option value="closed">Closed</option>
          </select>
        </div>
        <button className="btn btn-ps" onClick={openNew}>+ Post new vehicle</button>
      </div>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      {notice && <div className="alert alert-success py-2">{notice}</div>}

      <div className="table-responsive panel p-0">
        <table className="table align-middle mb-0 ps-table">
          <thead><tr><th>Vehicle</th><th>Status</th><th>Initial</th><th>Highest</th><th>Reserve</th><th>Bids</th><th>Ends</th><th>Posted by</th><th /></tr></thead>
          <tbody>
            {data.items.map((v) => (
              <tr key={v._id}>
                <td>
                  <div className="vehicle-table-title">
                    {v.images?.[0] ? <img src={imgUrl(v.images[0])} alt="" className="vehicle-cover-thumb" /> : <span className="vehicle-cover-thumb vehicle-cover-fallback">▰</span>}
                    <div><strong className="text-uppercase">{v.title}</strong><div className="small text-muted">{v.regNumberMasked}</div><div className="inspection-mini">{v.inspection?.keyAvailable && <span>Key: {v.inspection.keyAvailable}</span>}{v.inspection?.rcStatus && <span>{v.inspection.rcStatus}</span>}{v.inspection?.primaryImpact && <span>{v.inspection.primaryImpact}</span>}</div></div>
                  </div>
                </td>
                <td><span className={`badge ${v.status === 'live' ? 'bg-primary' : v.status === 'sold' ? 'bg-success' : 'bg-secondary'}`}>{statusLabel[v.status]}</span></td>
                <td>{inr(v.initialBid)}</td>
                <td>{v.bidCount ? inr(v.currentHighestBid) : '—'}{v.highestBidderName && <div className="small text-muted">{v.highestBidderName}</div>}</td>
                <td>{v.reservePrice ? inr(v.reservePrice) : '—'}{v.reservePrice > 0 && v.bidCount > 0 && <div className={`small ${v.reserveMet ? 'text-success' : 'text-danger'}`}>{v.reserveMet ? 'met' : 'not met'}</div>}</td>
                <td>{v.bidCount} <span className="small text-muted">({v.uniqueBidderCount} bidders / quorum {v.minBiddersForQuorum})</span></td>
                <td className="small">{fmtDate(v.auctionEndsAt)}</td>
                <td>{v.postedByAdmin === 'admin1' ? 'Admin 1' : 'Admin 2'}</td>
                <td className="text-nowrap">
                  <button className="btn btn-sm btn-outline-primary me-1" onClick={() => openEdit(v)}>Edit</button>
                  {v.status === 'live' ? (
                    <>
                      <button className="btn btn-sm btn-outline-success me-1" onClick={() => window.confirm('Settle this auction now using the quorum and reserve rules?') && act(() => api.post(`/vehicles/${v._id}/close`, { settle: true }), 'Auction settled.')}>Settle</button>
                      <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => window.confirm('Close this auction without a sale?') && act(() => api.post(`/vehicles/${v._id}/close`, {}), 'Auction closed.')}>Close</button>
                    </>
                  ) : (
                    <button className="btn btn-sm btn-outline-success me-1" onClick={() => { const h = window.prompt('Relist for how many hours?', '72'); if (h) act(() => api.post(`/vehicles/${v._id}/relist`, { durationHours: Number(h) }), 'Vehicle relisted.'); }}>Relist</button>
                  )}
                  <button className="btn btn-sm btn-outline-danger" onClick={() => window.confirm(`Delete "${v.title}" and all its bids? This cannot be undone.`) && act(() => api.delete(`/vehicles/${v._id}`), 'Vehicle deleted.')}>Delete</button>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && <tr><td colSpan="9" className="py-5"><div className="empty-vehicle-card"><div className="empty-car">🚗</div><h3>No vehicle ads yet</h3><p className="text-muted">Post the first salvage vehicle to start an auction.</p><button className="btn btn-ps" onClick={openNew}>+ Post First Vehicle</button></div></td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={data.pages} onChange={setPage} />

      <Modal show={Boolean(editing)} onClose={() => setEditing(null)} size="modal-lg" title={editing === 'new' ? 'Post new vehicle' : 'Edit vehicle'}>
        <form onSubmit={save} noValidate>
          {formError && <div className="alert alert-danger py-2">{formError}</div>}
          <ul className="nav nav-tabs studio-tabs mb-3">
            {[['details', 'Details & Pricing'], ['inspection', 'Salvage Inspection'], ['photos', 'Photo Studio']].map(([key, label]) => (
              <li className="nav-item" key={key}><button type="button" className={`nav-link ${activeTab === key ? 'active' : ''}`} onClick={() => setActiveTab(key)}>{label}</button></li>
            ))}
          </ul>
          {activeTab === 'details' && (
            <div className="row g-3">
              <div className="col-12"><label className="form-label">Title</label><input className="form-control" value={form.title} onChange={set('title')} placeholder="HYUNDAI CRETA 1.6 SX (O)" required /></div>
              <div className="col-md-4"><label className="form-label">Make</label><input className="form-control" value={form.make} onChange={set('make')} /></div>
              <div className="col-md-4"><label className="form-label">Model</label><input className="form-control" value={form.model} onChange={set('model')} /></div>
              <div className="col-md-4"><label className="form-label">Year</label><input type="number" className="form-control" value={form.year} onChange={set('year')} /></div>
              <div className="col-md-4"><label className="form-label">Fuel</label><select className="form-select" value={form.fuelType} onChange={set('fuelType')}><option>Petrol</option><option>Diesel</option><option>CNG</option><option>Electric</option><option>Hybrid</option></select></div>
              <div className="col-md-4"><label className="form-label">Transmission</label><select className="form-select" value={form.transmission} onChange={set('transmission')}><option>Manual</option><option>Automatic</option><option>CVT</option></select></div>
              <div className="col-md-4"><label className="form-label">Registration (masked)</label><input className="form-control" value={form.regNumberMasked} onChange={set('regNumberMasked')} placeholder="TN 38 XX XXXX" /></div>
              <div className="col-md-6"><label className="form-label">Damage type</label><select className="form-select" value={form.damageCategory} onChange={set('damageCategory')}><option>Accidental</option><option>Flood</option><option>Total Loss</option><option>Damaged</option></select></div>
              <div className="col-md-6"><label className="form-label">Location</label><input className="form-control" value={form.location} onChange={set('location')} /></div>
              <div className="col-md-3"><label className="form-label">Initial bid (₹)</label><input type="number" className="form-control" value={form.initialBid} onChange={set('initialBid')} disabled={editing !== 'new' && editing?.bidCount > 0} required /></div>
              <div className="col-md-3"><label className="form-label">Min increment (₹)</label><input type="number" className="form-control" value={form.minIncrement} onChange={set('minIncrement')} disabled={editing !== 'new' && editing?.bidCount > 0} /></div>
              <div className="col-md-3"><label className="form-label">Reserve price (₹)</label><input type="number" className="form-control" value={form.reservePrice} onChange={set('reservePrice')} /></div>
              <div className="col-md-3"><label className="form-label">Quorum (bidders)</label><input type="number" min="1" className="form-control" value={form.minBiddersForQuorum} onChange={set('minBiddersForQuorum')} /></div>
              {editing === 'new' && <div className="col-md-4"><label className="form-label">Duration (hours)</label><input type="number" className="form-control" value={form.durationHours} onChange={set('durationHours')} disabled={Boolean(form.auctionEndsAt)} /></div>}
              <div className="col-md-5"><label className="form-label">{editing === 'new' ? 'Or exact end time' : 'Auction end time'}</label><input type="datetime-local" className="form-control" value={form.auctionEndsAt} onChange={set('auctionEndsAt')} /></div>
              <div className="col-md-3 d-flex align-items-end"><div className="form-check"><input id="feat" type="checkbox" className="form-check-input" checked={Boolean(form.isFeatured)} onChange={set('isFeatured')} /><label className="form-check-label" htmlFor="feat">Show first on homepage</label></div></div>
            </div>
          )}
          {activeTab === 'inspection' && (
            <div>
              {[
                ['keyAvailable', 'Key Available', ['Yes', 'No', 'Unknown']],
                ['engineStatus', 'Engine Starts', ['Starts', 'Cranks', 'No', 'Unknown']],
                ['rcStatus', 'RC Status', ['Original RC', 'Insurance Salvage', 'NOC Pending', 'Duplicate RC', 'Unknown']],
                ['primaryImpact', 'Primary Impact', ['Front', 'Rear', 'Side', 'Rollover', 'Flood', 'Total Loss', 'Multiple']],
              ].map(([key, label, options]) => (
                <div className="inspection-toggle-group" key={key}>
                  <label className="form-label">{label}</label>
                  <div className="d-flex flex-wrap gap-2">{options.map((option) => <button type="button" key={option} className={`inspection-pill ${form.inspection[key] === option ? 'active' : ''}`} onClick={() => setForm((f) => ({ ...f, inspection: { ...f.inspection, [key]: option } }))}>{option}</button>)}</div>
                </div>
              ))}
              <div className="row g-3 mt-1"><div className="col-md-4"><label className="form-label">Odometer (km)</label><input type="number" min="0" className="form-control" value={form.inspection.odometerKm ?? ''} onChange={(e) => setForm((f) => ({ ...f, inspection: { ...f.inspection, odometerKm: e.target.value } }))} /></div><div className="col-md-8"><label className="form-label">Damage Notes</label><textarea rows="3" className="form-control" value={form.damageDescription} onChange={set('damageDescription')} /></div></div>
            </div>
          )}
          {activeTab === 'photos' && (
            <div>
              <label className="photo-dropzone" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>
                <input type="file" accept=".jpg,.jpeg,.png,.webp" multiple onChange={(e) => addFiles(e.target.files)} />
                <strong>Drop photos here or click to browse</strong><span>JPG, PNG or WEBP · up to 20 photos · 5 MB each</span>
              </label>
              <div className="photo-url-add"><input className="form-control" value={urlDraft} onChange={(e) => setUrlDraft(e.target.value)} placeholder="Add image URL" /><button type="button" className="btn btn-outline-primary" onClick={() => { try { const u = new URL(urlDraft); if (photoItems.length >= 20) return setFormError('A vehicle can have a maximum of 20 photos.'); setPhotoItems((items) => [...items, { id: `url-${u.href}`, src: u.href, kind: 'existing', name: u.href }]); setUrlDraft(''); } catch { setFormError('Enter a valid image URL.'); } }}>Add</button></div>
              <div className="photo-grid">
                {photoItems.map((item, index) => (
                  <div className={`photo-card ${index === 0 ? 'cover' : ''}`} key={item.id}>
                    <img src={imgUrl(item.src)} alt={item.name} />
                    {index === 0 && <span className="cover-pill">COVER</span>}
                    <div className="photo-actions"><button type="button" onClick={() => setCover(item.id)} title="Set cover">★</button><button type="button" onClick={() => removePhoto(item.id)} title="Remove">×</button></div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="d-flex justify-content-end gap-2 mt-4">
            <button type="button" className="btn btn-outline-secondary" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn btn-ps" disabled={busy}>{busy ? 'Saving…' : editing === 'new' ? 'Post vehicle' : 'Save changes'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
