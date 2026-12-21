import { useEffect, useState } from 'react';
import api, { errMsg } from '../../services/api';
import { DEFAULT_CONFIG } from '../../services/useSiteConfig';

export default function ConfigPanel() {
  const [cfg, setCfg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    api.get('/public/site-config').then((r) => setCfg({ ...DEFAULT_CONFIG, ...r.data.config })).catch((e) => setMsg({ t: 'danger', m: errMsg(e) }));
  }, []);

  if (!cfg) return msg ? <div className={`alert alert-${msg.t}`}>{msg.m}</div> : <div className="text-muted">Loading…</div>;

  const set = (group, key) => (e) => setCfg((c) => ({ ...c, [group]: { ...c[group], [key]: e.target.value } }));
  const setStat = (i, key) => (e) => setCfg((c) => ({ ...c, stats: c.stats.map((s, idx) => (idx === i ? { ...s, [key]: e.target.value } : s)) }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.put('/admin/site-config', { hero: cfg.hero, stats: cfg.stats, bank: cfg.bank, contact: cfg.contact, buyerFeePercent: cfg.buyerFeePercent });
      setMsg({ t: 'success', m: 'Saved. The homepage now shows these details.' });
    } catch (err) {
      setMsg({ t: 'danger', m: errMsg(err) });
    } finally {
      setBusy(false);
    }
  };

  const field = (group, key, label) => (
    <div className="col-md-6" key={`${group}${key}`}>
      <label className="form-label">{label}</label>
      <input className="form-control" value={cfg[group][key] || ''} onChange={set(group, key)} />
    </div>
  );

  return (
    <form onSubmit={save} className="panel">
      {msg && <div className={`alert alert-${msg.t} py-2`}>{msg.m}</div>}
      <h2 className="h6">Buyer service fee</h2>
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <label className="form-label">Buyer fee percentage</label>
          <input type="number" min="0" max="20" step="0.1" className="form-control" value={cfg.buyerFeePercent ?? 2} onChange={(e) => setCfg((c) => ({ ...c, buyerFeePercent: e.target.value }))} />
          <div className="form-text">Set to 0 for no buyer service fee</div>
        </div>
      </div>
      <h2 className="h6">Bank details (shown on homepage)</h2>
      <div className="row g-3 mb-4">
        {field('bank', 'bankName', 'Bank name')}{field('bank', 'accountName', 'Account name')}{field('bank', 'accountNumber', 'Account number')}{field('bank', 'ifsc', 'IFSC code')}{field('bank', 'accountType', 'Account type')}
      </div>
      <h2 className="h6">Contact</h2>
      <div className="row g-3 mb-4">{field('contact', 'phone', 'Phone')}{field('contact', 'email', 'Email')}{field('contact', 'address', 'Address')}</div>
      <h2 className="h6">Hero text</h2>
      <div className="row g-3 mb-4">{field('hero', 'line1', 'Line 1')}{field('hero', 'line2', 'Line 2')}{field('hero', 'line3', 'Line 3 (blue)')}{field('hero', 'subtitle', 'Subtitle')}{field('hero', 'tagline', 'Tagline')}</div>
      <h2 className="h6">Stats strip</h2>
      <div className="row g-3 mb-4">
        {cfg.stats.map((s, i) => (
          <div className="col-md-6 col-xl-3" key={i}>
            <input className="form-control mb-2" value={s.value} onChange={setStat(i, 'value')} aria-label={`Stat ${i + 1} value`} />
            <input className="form-control" value={s.label} onChange={setStat(i, 'label')} aria-label={`Stat ${i + 1} label`} />
          </div>
        ))}
      </div>
      <button className="btn btn-ps" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
    </form>
  );
}
