import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import CarImage from '../components/CarImage.jsx';
import Countdown from '../components/Countdown.jsx';
import { HeartIcon } from '../components/Icons.jsx';
import { fmtDate, inr, statusLabel } from '../services/format';
import { socket, joinVehicleRoom, leaveVehicleRoom } from '../services/socketService';
import NotFoundPage from './NotFoundPage.jsx';

const MAX = 3;

export default function VehicleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, toggleWatch } = useAuth();

  const [v, setV] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loadStatus, setLoadStatus] = useState(0);
  const [mine, setMine] = useState({ attemptsUsed: 0, bids: [] });
  const [img, setImg] = useState(0);
  const [bidValues, setBidValues] = useState({ bid1: '', bid2: '', bid3: '' });
  const [lastFocused, setLastFocused] = useState('bid1');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const flashTimer = useRef(null);

  const isCustomer = user?.role === 'user';

  const load = useCallback(async () => {
    try {
      const r = await api.get(`/vehicles/${id}`);
      setV(r.data.vehicle);
      setLoadError('');
    } catch (e) {
      setLoadError(errMsg(e));
      setLoadStatus(e.response?.status || 0);
    }
  }, [id]);

  const loadMine = useCallback(async () => {
    if (!isCustomer) return;
    try {
      const r = await api.get(`/vehicles/${id}/my-bids`);
      setMine(r.data);
      const submitted = { bid1: '', bid2: '', bid3: '' };
      (r.data.bids || []).forEach((b) => {
        submitted[`bid${b.attemptNumber}`] = String(b.amount);
      });
      setBidValues(submitted);
      const next = [1, 2, 3].find((step) => !(r.data.bids || []).some((b) => b.attemptNumber === step));
      if (next) setLastFocused(`bid${next}`);
    } catch (e) {
      /* ignore */
    }
  }, [id, isCustomer]);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => { loadMine(); }, [loadMine, user?.id]);

  useEffect(() => {
    const onUpdate = (payload) => {
      setV((current) => current ? { ...current, ...payload } : current);
    };
    const onConnect = () => socket.emit('joinVehicleRoom', id);
    const onDisconnect = () => {};
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('vehicle:bid_update', onUpdate);
    socket.connect();
    if (socket.connected) joinVehicleRoom(id);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('vehicle:bid_update', onUpdate);
      leaveVehicleRoom(id);
      socket.disconnect();
      if (flashTimer.current) clearTimeout(flashTimer.current);
    };
  }, [id]);

  if (loadError) {
    if (loadStatus === 404) return <NotFoundPage title="Vehicle not found" message="This vehicle does not exist or may have been removed." />;
    return <div className="container py-5"><div className="alert alert-danger">{loadError}</div><Link to="/vehicles">Back to vehicles</Link></div>;
  }
  if (!v) return <div className="container py-5 text-muted">Loading vehicle…</div>;

  const isLive = v.status === 'live' && new Date(v.auctionEndsAt) > new Date();
  const used = mine.attemptsUsed || 0;
  const remaining = MAX - used;
  const exhausted = used >= MAX;
  const watching = user?.watchlist?.includes(v._id);
  const unlockedKeys = [1, 2, 3]
    .filter((step) => !(mine.bids || []).some((b) => b.attemptNumber === step))
    .map((step) => `bid${step}`);
  const ownLastBid = (mine.bids || []).reduce((last, bid) =>
    bid.attemptNumber > (last?.attemptNumber || 0) ? bid : last, null);
  const baseMin = ownLastBid ? Number(ownLastBid.amount) + Number(v.minIncrement) : Number(v.initialBid);
  const quickValues = [baseMin, baseMin + 5000, baseMin + 10000, baseMin + 25000];
  const filledUnlocked = unlockedKeys
    .filter((key) => String(bidValues[key] ?? '').trim() !== '')
    .map((key) => ({ key, value: Number(bidValues[key]) }));

  const placeBid = async () => {
    if (!user) return navigate('/login', { state: { from: location } });
    if (exhausted) return;
    if (filledUnlocked.length === 0) {
      setMsg({ type: 'danger', text: 'Please enter at least one bid amount.' });
      return;
    }

    const bids = [];
    let previousFilled = null;
    for (const { key, value } of filledUnlocked) {
      const step = Number(key.replace('bid', ''));
      if (!Number.isFinite(value) || value <= 0) {
        setMsg({ type: 'danger', text: `Bid ${step} must be a valid positive number.` });
        return;
      }
      const required = previousFilled === null ? baseMin : previousFilled + v.minIncrement;
      if (value < required) {
        setMsg({ type: 'danger', text: `Bid ${step} must be at least ${inr(required)} (increment ${inr(v.minIncrement)}).` });
        return;
      }
      bids.push(value);
      previousFilled = value;
    }

    setMsg(null);
    setBusy(true);
    try {
      const r = await api.post(`/vehicles/${id}/bids`, { bids });
      setV(r.data.vehicle);
      const count = r.data.placedBids?.length || bids.length;
      const nextUsed = r.data.attemptsUsed;
      const successText = count === 1
        ? `${nextUsed === 3 ? 'Final Bid 3' : `Bid ${nextUsed}`} placed successfully.`
        : `${count} bids placed successfully. All submitted bids were sent to Planet Salvages.`;
      setMsg({ type: 'success', text: successText });
      await loadMine();
    } catch (e) {
      setMsg({ type: 'danger', text: errMsg(e) });
      await Promise.all([load(), loadMine()]);
      const min = e.response?.data?.minAllowed;
    } finally {
      setBusy(false);
    }
  };

  const specs = [
    ['Make', v.make], ['Model', v.model], ['Year', v.year], ['Fuel', v.fuelType], ['Transmission', v.transmission],
    ['Registration', v.regNumberMasked], ['Damage type', v.damageCategory], ['Location', v.location],
    ['Posted by', v.postedByAdmin === 'admin1' ? 'Admin 1' : 'Admin 2'],
  ];

  return (
    <div className="container py-4 py-lg-5">
      <nav className="small mb-3"><Link to="/">Home</Link> / <Link to="/vehicles">Vehicles</Link> / <span className="text-muted">{v.title}</span></nav>

      <div className="row g-4">
        <div className="col-lg-7">
          <div className="gallery-main">
            <CarImage src={v.images?.[img]} alt={v.title} className="gallery-img" />
            <span className={`v-badge ${isLive ? '' : 'v-badge-off'}`}>● {statusLabel[v.status] || v.status}</span>
            {isCustomer && (
              <button className={`v-heart ${watching ? 'on' : ''}`} onClick={() => toggleWatch(v._id)} aria-label="Toggle watchlist" aria-pressed={Boolean(watching)}>
                <HeartIcon size={18} fill={watching ? 'currentColor' : 'none'} />
              </button>
            )}
          </div>
          {v.images?.length > 1 && (
            <div className="gallery-thumbs">
              {v.images.map((src, i) => (
                <button key={src + i} className={i === img ? 'on' : ''} onClick={() => setImg(i)} aria-label={`Photo ${i + 1}`}>
                  <CarImage src={src} alt="" className="thumb-img" />
                </button>
              ))}
            </div>
          )}

          <div className="panel mt-4">
            <h2 className="panel-title">Vehicle details</h2>
            <div className="row g-0 spec-grid">
              {specs.map(([k, val]) => (
                <div className="col-sm-6 spec" key={k}><span>{k}</span><strong>{val || '—'}</strong></div>
              ))}
            </div>
          </div>

          <div className="panel mt-4">
            <h2 className="panel-title">Damage notes</h2>
            <p className="mb-0">{v.damageDescription || 'No damage notes were provided for this vehicle.'}</p>
          </div>
          <div className="panel mt-4">
            <h2 className="panel-title">Salvage inspection report</h2>
            <div className="inspection-grid">
              {[
                ['Key Available', v.inspection?.keyAvailable],
                ['Engine Starts', v.inspection?.engineStatus],
                ['RC Status', v.inspection?.rcStatus],
                ['Primary Impact', v.inspection?.primaryImpact],
                ['Odometer (km)', v.inspection?.odometerKm],
                ['Owners', v.owners ? `${v.owners} Owner` : null],
                ['Location', v.location],
              ].map(([label, value]) => (
                <div className="inspection-card" key={label}><span>{label}</span><strong>{value || 'Not specified'}</strong></div>
              ))}
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="panel bid-panel">
            <h1 className="detail-title">{v.title}</h1>
            <div className="text-muted small mb-3">{[v.year, v.fuelType, v.transmission].filter(Boolean).join(' • ')} · {v.regNumberMasked}</div>

            <div className="mb-3">
              <div className="small text-muted mb-1">{isLive ? 'Time left' : 'Ended'}</div>
              {isLive ? <Countdown endsAt={v.auctionEndsAt} /> : <strong>{fmtDate(v.auctionEndsAt)}</strong>}
              {isLive && <div className="small text-muted mt-1">Ends {fmtDate(v.auctionEndsAt)} IST</div>}
            </div>

            <div className="bid-figures">
              <div><span>Initial bid</span><strong>{inr(v.initialBid)}</strong></div>
            </div>
            <div className="live-status-row mt-3">
              <span className={isLive ? 'live-pill' : 'live-pill ended'}>● {isLive ? 'Live' : statusLabel[v.status] || 'Ended'}</span>
            </div>

            {v.status === 'sold' && <div className="alert alert-success mt-3 mb-0">This vehicle has been sold.</div>}
            {['unsold', 'expired', 'closed'].includes(v.status) && <div className="alert alert-secondary mt-3 mb-0">This auction is {v.status}. {v.settlementReason}</div>}

            {isLive && (!user || isCustomer) && (
              <div className="bid-card-flow">
                {isCustomer && (
                  <div className={`attempts ${exhausted ? 'out' : ''}`} aria-live="polite">
                    <strong>Attempts used: {used} / {MAX}</strong>
                    <span>{remaining} remaining</span>
                  </div>
                )}
                {isCustomer && !exhausted && <div className="quick-bids">
                  {quickValues.slice(0, 4).map((value, index) => (
                    <button type="button" key={value} className="quick-bid-chip" onClick={() => {
                      const target = unlockedKeys.includes(lastFocused) ? lastFocused : unlockedKeys[0];
                      if (target) setBidValues((current) => ({ ...current, [target]: String(value) }));
                    }}>
                      {index === 0 ? 'Minimum Bid' : index === 1 ? '+₹5,000' : index === 2 ? '+₹10,000' : '+₹25,000'}
                    </button>
                  ))}
                </div>}

                {[1, 2, 3].map((step) => {
                  const submitted = (mine.bids || []).find((b) => b.attemptNumber === step);
                  const key = `bid${step}`;
                  const isUnlocked = isCustomer && !submitted;
                  let required = baseMin;
                  for (let prior = 1; prior < step; prior += 1) {
                    const priorKey = `bid${prior}`;
                    const priorSubmitted = (mine.bids || []).find((b) => b.attemptNumber === prior);
                    const priorValue = priorSubmitted ? Number(priorSubmitted.amount) : Number(bidValues[priorKey]);
                    if (priorSubmitted || (Number.isFinite(priorValue) && priorValue > 0)) {
                      required = (priorSubmitted ? priorValue : priorValue) + v.minIncrement;
                    }
                  }
                  return (
                    <div className={`bid-box-row ${submitted ? 'submitted' : ''} ${isUnlocked ? 'active' : ''}`} key={step}>
                      <div className="bid-box-label">
                        <label htmlFor={key}>Bid {step}</label>
                        {submitted && <><span className="submitted-pill">Submitted</span><small>{fmtDate(submitted.createdAt)}</small></>}
                      </div>
                      <div className="input-group">
                        <span className="input-group-text">₹</span>
                        {submitted ? (
                          <input id={key} name={key} className="form-control" value={inr(submitted.amount)} readOnly disabled />
                        ) : isUnlocked ? (
                          <input
                            id={key}
                            name={key}
                            type="number"
                            inputMode="numeric"
                            className="form-control"
                            value={bidValues[key]}
                            min={required}
                            step={v.minIncrement}
                            onChange={(e) => setBidValues((current) => ({ ...current, [key]: e.target.value }))}
                            onFocus={() => setLastFocused(key)}
                            disabled={busy}
                          />
                        ) : (
                          <input id={key} name={key} className="form-control" placeholder="Sign in to place this bid" disabled />
                        )}
                      </div>
                      {isUnlocked && <div className="small text-muted bid-min-helper">Minimum Bid {step}: {inr(required)} (increment {inr(v.minIncrement)})</div>}
                    </div>
                  );
                })}

                {msg && <div className={`alert alert-${msg.type} py-2 mb-0`} role="alert">{msg.text}</div>}
                {exhausted && <div className="alert alert-info py-2 mb-0">You have submitted all 3 allowed bids for this vehicle.</div>}
                {isCustomer && (
                  <button className="btn btn-ps bid-submit-btn" onClick={placeBid} disabled={busy || exhausted}>
                    {busy ? 'Submitting...' : exhausted ? 'All 3 bids submitted for this vehicle.' : 'Submit Bids'}
                  </button>
                )}
                {!user && (
                  <button className="btn btn-ps bid-submit-btn" onClick={placeBid}>Submit Bids</button>
                )}
              </div>
            )}
            {isLive && user && !isCustomer && <div className="alert alert-info mt-3 mb-0">Admin accounts can't place bids.</div>}
          </div>

        </div>
      </div>
    </div>
  );
}
