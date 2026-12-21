import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';

const BRANDS = ['Maruti Suzuki','Hyundai','Honda','Tata','Mahindra','Volkswagen','Toyota','Ford','Kia','MG','Skoda','Renault','Nissan','BMW','Mercedes-Benz','Audi','Chevrolet','Jeep','Other'];
const STATES = ['Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal'];

const EMPTY = {
  make:'', customBrand:'', model:'', year:'', fuelType:'', transmission:'', odometerKm:'',
  owners:'', regNumberMasked:'', damageCategory:'Accidental', inspection:{
    keyAvailable:'Unknown', engineStatus:'Unknown', rcStatus:'Unknown', primaryImpact:'Unknown'
  },
  title:'', damageDescription:'', initialBid:'', minIncrement:5000, reservePrice:'',
  minBiddersForQuorum:1, durationHours:72, auctionEndsAt:'', isFeatured:true,
  state:'', city:'', contactName:'', contactPhone:'',
};

export default function PostVehiclePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const slot = window.location.pathname.startsWith('/admin-1') ? 1 : 2;
  const dashboard = `/admin-${slot}/dashboard`;
  const [form, setForm] = useState({ ...EMPTY, contactName: user?.name || '' });
  const [baseline, setBaseline] = useState('');
  const [photos, setPhotos] = useState([]);
  const photosRef = useRef([]);
  const [urlDraft, setUrlDraft] = useState('');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [locationTab, setLocationTab] = useState('list');
  const [locStatus, setLocStatus] = useState('');
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(id));
  photosRef.current = photos;

  useEffect(() => {
    if (!id) {
      const next = { ...EMPTY, contactName: user?.name || '' };
      setForm(next); setBaseline(JSON.stringify(next));
      return;
    }
    api.get(`/vehicles/admin/${id}`).then((r) => {
      const v = r.data.vehicle;
      const next = {
        ...EMPTY, ...v,
        make: BRANDS.includes(v.make) ? v.make : (v.make ? 'Other' : ''),
        customBrand: BRANDS.includes(v.make) ? '' : (v.make || ''),
        model: v.model || v.variant || '',
        odometerKm: v.inspection?.odometerKm ?? '',
        owners: v.owners || '',
        title: v.title || '',
        damageDescription: v.damageDescription || '',
        inspection: { ...EMPTY.inspection, ...(v.inspection || {}) },
        state: v.state || '',
        city: v.city || (v.location?.split(',')[0]?.trim() || ''),
        contactName: v.contactName || user?.name || '',
        contactPhone: v.contactPhone || '',
        reservePrice: v.reservePrice ?? '',
        auctionEndsAt: v.auctionEndsAt ? new Date(v.auctionEndsAt).toISOString().slice(0,16) : '',
        durationHours: '',
      };
      setForm(next); setBaseline(JSON.stringify(next));
      setPhotos((v.images || []).map((src) => ({ id:`existing-${src}`, src, kind:'existing', name:src })));
    }).catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
  }, [id, user?.name]);

  useEffect(() => () => {
    photosRef.current.forEach((p) => { if (p.kind === 'new') URL.revokeObjectURL(p.src); });
  }, []);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setNested = (key, value) => setForm((f) => ({ ...f, inspection: { ...f.inspection, [key]: value } }));
  const touch = (key) => setTouched((t) => ({ ...t, [key]: true }));
  const dirty = baseline ? JSON.stringify(form) !== baseline : false;

  const goBack = () => {
    if (dirty && !window.confirm('Discard unsaved changes and leave this page?')) return;
    navigate(dashboard);
  };

  const addFiles = (fileList) => {
    const selected = Array.from(fileList || []);
    const remaining = 20 - photos.length;
    const accepted = selected.filter((f) => /^image\/(jpe?g|png|webp)$/i.test(f.type) && f.size <= 5*1024*1024).slice(0, Math.max(0, remaining));
    if (selected.length !== accepted.length) setError('Skipped unsupported or oversized photos. Maximum 20 photos, 5 MB each.');
    else setError('');
    setPhotos((items) => [...items, ...accepted.map((file, i) => ({
      id:`new-${Date.now()}-${i}-${file.name}`, file, src:URL.createObjectURL(file), kind:'new', name:file.name
    }))]);
  };
  const removePhoto = (id) => setPhotos((items) => {
    const found = items.find((p) => p.id === id);
    if (found?.kind === 'new') URL.revokeObjectURL(found.src);
    return items.filter((p) => p.id !== id);
  });
  const setCover = (id) => setPhotos((items) => {
    const i = items.findIndex((p) => p.id === id);
    if (i < 0) return items;
    const copy = [...items]; const [cover] = copy.splice(i,1); return [cover,...copy];
  });
  const addUrl = () => {
    try {
      const u = new URL(urlDraft);
      if (photos.length >= 20) return setError('Maximum 20 photos.');
      setPhotos((items) => [...items,{id:`url-${u.href}`,src:u.href,kind:'existing',name:u.href}]);
      setUrlDraft('');
    } catch { setError('Enter a valid image URL.'); }
  };

  const writeForMe = () => {
    const brand = form.make === 'Other' ? (form.customBrand || 'Vehicle') : (form.make || 'Vehicle');
    const model = form.model || 'Salvage';
    const title = `${form.year || ''} ${brand} ${model} ${form.damageCategory || 'Salvage'} Vehicle`.replace(/\s+/g,' ').trim().slice(0,70);
    const parts = [
      `${form.year || 'Year'} ${brand} ${model} available for salvage auction.`,
      `${form.damageCategory} damage, primary impact: ${form.inspection.primaryImpact}.`,
      `${form.fuelType || 'Fuel type'} fuel, ${form.transmission || 'Transmission'} transmission, ${form.odometerKm || 'KM not disclosed'} km driven.`,
      `${form.owners ? `${form.owners} owner` : 'Ownership details available'}, key ${form.inspection.keyAvailable.toLowerCase()}, engine ${form.inspection.engineStatus.toLowerCase()}, RC: ${form.inspection.rcStatus}.`,
      `${form.city || 'City'}${form.state ? `, ${form.state}` : ''}. Inspection and auction terms apply.`,
    ];
    setForm((f) => ({ ...f, title, damageDescription: parts.join(' ').slice(0,4096) }));
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) { setLocStatus('Geolocation is not supported by this browser.'); return; }
    setLocStatus('Locating...');
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}`);
        const d = await r.json();
        const address = d.address || {};
        setForm((f) => ({ ...f, city: address.city || address.town || address.village || f.city, state: address.state || f.state }));
        setLocStatus('Location detected. Review State and City below.');
      } catch { setLocStatus('Location detected, but address lookup failed. Please enter State and City manually.'); }
    }, (e) => setLocStatus(e.code === 1 ? 'Location permission was blocked. Please use the LIST tab.' : 'Unable to detect location. Please enter manually.'));
  };

  const missing = [];
  const hasValue = (value) => String(value ?? '').trim() !== '';
  if (!hasValue(form.make)) missing.push(['make','Brand']);
  else if (form.make === 'Other' && !hasValue(form.customBrand)) missing.push(['customBrand','Custom Brand']);
  if (!hasValue(form.model)) missing.push(['model','Model / Variant']);
  const year = Number(form.year);
  if (!/^\d{4}$/.test(form.year) || year < 1990 || year > new Date().getFullYear()+1) missing.push(['year','Year']);
  if (!form.fuelType) missing.push(['fuelType','Fuel']);
  if (!form.transmission) missing.push(['transmission','Transmission']);
  if (!hasValue(form.odometerKm)) missing.push(['odometerKm','KM driven']);
  if (!hasValue(form.owners)) missing.push(['owners','Owners']);
  if (!hasValue(form.regNumberMasked)) missing.push(['regNumberMasked','Registration']);
  if (!hasValue(form.title)) missing.push(['title','Ad title']);
  if (!hasValue(form.damageDescription)) missing.push(['damageDescription','Description']);
  if (!(Number.isFinite(Number(form.initialBid)) && Number(form.initialBid)>0)) missing.push(['initialBid','Starting bid']);
  if (!(Number.isFinite(Number(form.minIncrement)) && Number(form.minIncrement)>0)) missing.push(['minIncrement','Minimum increment']);
  if (!hasValue(form.state)) missing.push(['state','State']);
  if (!hasValue(form.city)) missing.push(['city','City']);
  const contactPhone = String(form.contactPhone || '').trim();
  if (contactPhone && !/^\d{10}$/.test(contactPhone)) missing.push(['contactPhone','Valid 10-digit mobile phone']);
  const valid = missing.length === 0;

  const jumpToMissing = () => {
    if (!missing.length) return;
    const [key] = missing[0];
    setTouched((current) => ({
      ...current,
      ...Object.fromEntries(missing.map(([field]) => [field,true])),
    }));
    window.requestAnimationFrame(() => {
      const field = document.getElementById(`pv-${key}`);
      if (!field) return;
      field.scrollIntoView({ behavior:'smooth', block:'start' });
      const focusTarget = field.matches('input, select, textarea, button')
        ? field
        : field.querySelector('input, select, textarea, button');
      focusTarget?.focus({ preventScroll:true });
    });
  };
  const isMissing = (key) => missing.some(([field]) => field === key);
  const controlClass = (key) => `pv-control${touched[key] && isMissing(key) ? ' is-invalid' : ''}`;

  const submit = async (e) => {
    e.preventDefault();
    setTouched(Object.fromEntries(missing.map(([key]) => [key,true])));
    if (!valid) { jumpToMissing(); return; }
    setBusy(true); setError('');
    try {
      const fd = new FormData();
      const brand = form.make === 'Other' ? form.customBrand : form.make;
      const fields = {
        title:form.title, make:brand, model:form.model, variant:form.model, year:Number(form.year),
        fuelType:form.fuelType, transmission:form.transmission, regNumberMasked:form.regNumberMasked,
        damageCategory:form.damageCategory, damageDescription:form.damageDescription,
        owners:form.owners, state:form.state, city:form.city, contactName:form.contactName,
        contactPhone:form.contactPhone, location:`${form.city}, ${form.state}`,
        initialBid:Number(form.initialBid), minIncrement:Number(form.minIncrement),
        reservePrice:form.reservePrice === '' ? 0 : Number(form.reservePrice),
        minBiddersForQuorum:Number(form.minBiddersForQuorum), isFeatured:form.isFeatured,
      };
      Object.entries(fields).forEach(([k,v]) => fd.append(k,String(v)));
      fd.append('inspection',JSON.stringify({...form.inspection, odometerKm:Number(form.odometerKm)}));
      const newItems = photos.filter((p) => p.kind === 'new');
      const manifest = photos.map((p) => p.kind === 'existing' ? p.src : `__upload_${newItems.findIndex((n) => n.id === p.id)}`);
      fd.append('imageManifest',JSON.stringify(manifest)); fd.append('coverIndex','0');
      if (form.auctionEndsAt) fd.append('auctionEndsAt',new Date(form.auctionEndsAt).toISOString());
      else fd.append('durationHours',form.durationHours || 72);
      newItems.forEach((p) => fd.append('images',p.file));
      if (id) await api.put(`/vehicles/${id}`,fd,{headers:{'Content-Type':'multipart/form-data'}});
      else await api.post('/vehicles',fd,{headers:{'Content-Type':'multipart/form-data'}});
      navigate(dashboard);
    } catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  };

  const requiredError = (key) => touched[key] && isMissing(key) ? <div id={`pv-${key}-error`} className="pv-field-error">{key === 'contactPhone' ? 'Enter a 10-digit number or leave this optional field blank.' : 'This field is required.'}</div> : null;
  const chip = (key, value, label=value) => <button type="button" className={`pv-chip ${form[key] === value ? 'active' : ''}`} onClick={() => { setField(key,value); touch(key); }}>{label}</button>;

  if (loading) return <div className="pv-page"><div className="pv-container">Loading vehicle…</div></div>;

  return (
    <div className="pv-page">
      <header className="pv-topbar"><button type="button" className="pv-back" onClick={goBack} aria-label="Back">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
      </button><h1>{id ? 'EDIT VEHICLE AD' : 'POST YOUR AD'}</h1><span /></header>
      <form className="pv-container" onSubmit={submit} noValidate>
        {error && <div className="alert alert-danger py-2">{error}</div>}
        <section className="pv-section" id="pv-category">
          <h2>SELECTED CATEGORY</h2>
          <div className="pv-category-row"><span>Salvage Vehicles / {form.damageCategory}</span><button type="button" onClick={() => setCategoryOpen((v) => !v)}>Change</button></div>
          {categoryOpen && <div className="pv-chip-row">{['Accidental','Flood','Total Loss','Damaged'].map((c)=><button type="button" key={c} className={`pv-category-chip ${form.damageCategory===c?'active':''}`} onClick={()=>{setField('damageCategory',c);setCategoryOpen(false);}}>{c}</button>)}</div>}
        </section>

        <section className="pv-section"><h2>INCLUDE SOME DETAILS</h2>
          <div className="pv-field"><label>Brand *</label><select id="pv-make" className={controlClass('make')} value={form.make} onChange={(e)=>{setField('make',e.target.value);touch('make');}}><option value="">Select brand</option>{BRANDS.map((b)=><option key={b}>{b}</option>)}</select>{requiredError('make')}</div>
          {form.make==='Other' && <div className="pv-field"><label>Custom Brand *</label><input id="pv-customBrand" className={controlClass('customBrand')} value={form.customBrand} onChange={(e)=>{setField('customBrand',e.target.value);touch('customBrand');}} />{requiredError('customBrand')}</div>}
          <div className="pv-field"><label>Model / Variant *</label><input id="pv-model" className={controlClass('model')} value={form.model} onChange={(e)=>{setField('model',e.target.value);touch('model');}} />{requiredError('model')}</div>
          <div className="pv-field"><label>Year *</label><input id="pv-year" className={controlClass('year')} type="number" min="1990" max={new Date().getFullYear()+1} value={form.year} onChange={(e)=>{setField('year',e.target.value.replace(/\D/g,'').slice(0,4));touch('year');}} />{requiredError('year')}</div>
          <div className="pv-field"><label>Fuel *</label><div id="pv-fuelType" className={`pv-chip-row${touched.fuelType && isMissing('fuelType') ? ' is-invalid' : ''}`}>{['CNG & Hybrids','Diesel','Electric','LPG','Petrol'].map((v)=><button type="button" key={v} className={`pv-chip ${form.fuelType===v?'active':''}`} onClick={()=>{setField('fuelType',v);touch('fuelType');}}>{v}</button>)}</div>{requiredError('fuelType')}</div>
          <div className="pv-field"><label>Transmission *</label><div id="pv-transmission" className={`pv-chip-row${touched.transmission && isMissing('transmission') ? ' is-invalid' : ''}`}>{['Automatic','Manual','CVT','AMT'].map((v)=><span key={v}>{chip('transmission',v)}</span>)}</div>{requiredError('transmission')}</div>
          <div className="pv-field"><label>KM driven *</label><input id="pv-odometerKm" className={controlClass('odometerKm')} inputMode="numeric" maxLength="6" value={form.odometerKm} onChange={(e)=>{setField('odometerKm',e.target.value.replace(/\D/g,'').slice(0,6));touch('odometerKm');}} /><div className="pv-counter">{String(form.odometerKm).length} / 6</div>{requiredError('odometerKm')}</div>
          <div className="pv-field"><label>No. of Owners *</label><div id="pv-owners" className={`pv-chip-row${touched.owners && isMissing('owners') ? ' is-invalid' : ''}`}>{['1st','2nd','3rd','4th','4+'].map((v)=><span key={v}>{chip('owners',v)}</span>)}</div>{requiredError('owners')}</div>
          <div className="pv-field"><label>Registration (masked) *</label><input id="pv-regNumberMasked" className={controlClass('regNumberMasked')} value={form.regNumberMasked} onChange={(e)=>{setField('regNumberMasked',e.target.value);touch('regNumberMasked');}} placeholder="TN 38 XX XXXX" /><div className="pv-helper">Never expose the full plate number publicly</div>{requiredError('regNumberMasked')}</div>

          <div className="pv-inspection"><h3>SALVAGE INSPECTION</h3>
            {[['keyAvailable','Key Available',['Yes','No','Unknown']],['engineStatus','Engine Status',['Starts','Cranks','No','Unknown']],['rcStatus','RC Status',['Original RC','Insurance Salvage','NOC Pending','Duplicate RC','Unknown']],['primaryImpact','Primary Impact',['Front','Rear','Side','Rollover','Flood','Total Loss','Multiple']]].map(([key,label,options])=><div className="pv-field" key={key}><label>{label}</label><div className="pv-chip-row">{options.map((v)=><button type="button" key={v} className={`pv-chip ${form.inspection[key]===v?'active':''}`} onClick={()=>setNested(key,v)}>{v}</button>)}</div></div>)}
          </div>

          <div className="pv-suggested">
            <div className="pv-suggested-header"><span className="pv-sparkle-badge">✦ Planet Salvage Suggested</span><button type="button" onClick={writeForMe}>↻ Write for me</button></div>
            <div className="pv-field"><label>Ad title *</label><input id="pv-title" className={controlClass('title')} maxLength="70" value={form.title} onChange={(e)=>{setField('title',e.target.value);touch('title');}} /><div className="pv-counter-row"><span>Mention key features (e.g. brand, model, year, damage type)</span><span>{form.title.length} / 70</span></div>{requiredError('title')}</div>
            <div className="pv-field"><label>Description *</label><textarea id="pv-damageDescription" className={controlClass('damageDescription')} rows="4" maxLength="4096" value={form.damageDescription} onChange={(e)=>{setField('damageDescription',e.target.value);touch('damageDescription');}} /><div className="pv-counter-row"><span>Include condition, damage details, RC/key status and auction notes</span><span>{form.damageDescription.length} / 4096</span></div>{requiredError('damageDescription')}</div>
          </div>
        </section>

        <section className="pv-section"><h2>SET A PRICE</h2>
          <div className="pv-field pv-price-field"><label>Starting / Initial Bid *</label><div className="pv-prefix-input"><span>₹</span><input id="pv-initialBid" className={touched.initialBid && isMissing('initialBid') ? 'is-invalid' : ''} type="number" min="1" value={form.initialBid} onChange={(e)=>{setField('initialBid',e.target.value);touch('initialBid');}} /></div><div className="pv-price-preview">{form.initialBid ? `₹${Number(form.initialBid).toLocaleString('en-IN')}` : '₹0'}</div>{requiredError('initialBid')}</div>
          <div className="pv-auction-grid">
            <div className="pv-field"><label>Min Bid Increment (₹) *</label><input id="pv-minIncrement" type="number" className={controlClass('minIncrement')} value={form.minIncrement} onChange={(e)=>{setField('minIncrement',e.target.value);touch('minIncrement');}} />{requiredError('minIncrement')}</div>
            <div className="pv-field"><label>Reserve Price (₹) <small className="pv-admin-badge">Hidden from buyers</small></label><input id="pv-reservePrice" type="number" className="pv-control" value={form.reservePrice} onChange={(e)=>setField('reservePrice',e.target.value)} /></div>
            <div className="pv-field"><label>Quorum (min bidders)</label><input type="number" min="1" className="pv-control" value={form.minBiddersForQuorum} onChange={(e)=>setField('minBiddersForQuorum',e.target.value)} /></div>
            {id ? <div className="pv-field"><label>Exact End Time</label><input type="datetime-local" className="pv-control" value={form.auctionEndsAt} onChange={(e)=>setField('auctionEndsAt',e.target.value)} /></div> : <div className="pv-field"><label>Duration (hours)</label><input type="number" className="pv-control" value={form.durationHours} onChange={(e)=>setField('durationHours',e.target.value)} /></div>}
          </div>
          <label className="pv-check"><input type="checkbox" checked={Boolean(form.isFeatured)} onChange={(e)=>setField('isFeatured',e.target.checked)} /> Show first on homepage</label>
        </section>

        <section className="pv-section"><h2>UPLOAD UP TO 20 PHOTOS</h2>
          <div className="pv-photo-grid" onDragOver={(e)=>e.preventDefault()} onDrop={(e)=>{e.preventDefault();addFiles(e.dataTransfer.files);}}>
            {Array.from({length:20}).map((_,i)=>{
              const p=photos[i];
              if (p) return <div className={`pv-photo-slot filled ${i===0?'cover':''}`} key={p.id}><img src={p.src} alt={p.name} />{i===0&&<span>COVER</span>}<button type="button" className="pv-photo-remove" onClick={()=>removePhoto(p.id)}>×</button>{i>0&&<button type="button" className="pv-photo-cover" onClick={()=>setCover(p.id)}>★</button>}</div>;
              return <label className={`pv-photo-slot empty ${i===0?'first':''}`} key={i}><input type="file" accept=".jpg,.jpeg,.png,.webp" multiple onChange={(e)=>addFiles(e.target.files)} /><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h3l2-2h6l2 2h3v12H4z"/><circle cx="12" cy="13" r="3"/></svg>{i===0&&<strong>Add Photo</strong>}</label>;
            })}
          </div>
          <details className="pv-url"><summary>Or add image URL</summary><div><input className="pv-control" value={urlDraft} onChange={(e)=>setUrlDraft(e.target.value)} placeholder="https://..." /><button type="button" onClick={addUrl}>Add</button></div></details>
        </section>

        <section className="pv-section"><h2>CONFIRM YOUR LOCATION</h2>
          <div className="pv-location-tabs"><button type="button" className={locationTab==='list'?'active':''} onClick={()=>setLocationTab('list')}>LIST</button><button type="button" className={locationTab==='current'?'active':''} onClick={()=>{setLocationTab('current');useCurrentLocation();}}>CURRENT LOCATION</button></div>
          {locStatus && locationTab==='current' && <div className="pv-loc-status">{locStatus}</div>}
          <div className="pv-location-grid"><div className="pv-field"><label>State *</label><select id="pv-state" className={controlClass('state')} value={form.state} onChange={(e)=>{setField('state',e.target.value);touch('state');}}><option value="">Select state</option>{STATES.map((s)=><option key={s}>{s}</option>)}</select>{requiredError('state')}</div><div className="pv-field"><label>City / Yard Location *</label><input id="pv-city" className={controlClass('city')} list="pv-city-list" value={form.city} onChange={(e)=>{setField('city',e.target.value);touch('city');}} /><datalist id="pv-city-list">{['Coimbatore','Chennai','Madurai','Trichy','Salem','Erode','Tiruppur'].map((c)=><option key={c} value={c}/>)}</datalist>{requiredError('city')}</div></div>
        </section>

        <section className="pv-section pv-review"><h2>REVIEW YOUR DETAILS</h2><div className="pv-review-profile"><div className="pv-avatar">{(form.contactName || user?.name || 'A').trim().charAt(0).toUpperCase()}<span>●</span></div><div className="pv-field pv-name-field"><label>Name</label><input className="pv-control" maxLength="30" value={form.contactName} onChange={(e)=>setField('contactName',e.target.value)} /><div className="pv-counter">{form.contactName.length} / 30</div></div></div>
          <div className="pv-verification"><h3>Admin Contact & Verification</h3><div className="pv-field"><label>Mobile Phone Number</label><div className="pv-prefix-input"><span>+91</span><input id="pv-contactPhone" className={touched.contactPhone && isMissing('contactPhone') ? 'is-invalid' : ''} inputMode="numeric" maxLength="10" value={form.contactPhone} onChange={(e)=>{setField('contactPhone',e.target.value.replace(/\D/g,'').slice(0,10));touch('contactPhone');}} /></div>{requiredError('contactPhone')}</div><p>✓ Verified Admin Session (Admin {slot}) — Ready to publish immediately (no SMS OTP required).</p></div>
        </section>

        <footer className="pv-actionbar"><button type="submit" className="pv-publish" disabled={busy} aria-disabled={!valid||busy}>{busy?'Uploading photos & publishing...':id?'Save changes':'Post now'}</button>{!valid&&!busy&&<div className="pv-missing" role="status" aria-live="polite"><div>Complete {missing.length} required field{missing.length===1?'':'s'} to publish</div><div>Still missing: {missing.map(([,label])=>label).join(', ')}</div><button type="button" onClick={jumpToMissing}>Review</button></div>}</footer>
      </form>
    </div>
  );
}
