import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/AuthShell.jsx';
import { validateEmail } from '../utils/emailValidation';

const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export default function Register() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const back = location.state?.from ? `${location.state.from.pathname || '/'}${location.state.from.search || ''}` : '/';
  const [form, setForm] = useState({ contact:'', email:'', password:'', dobMonth:'', dobDay:'', dobYear:'', name:'', username:'' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [otpStep, setOtpStep] = useState(null);
  const [otp, setOtp] = useState('');
  const [infoModal, setInfoModal] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);

  const isPhone = /^\+?91?\s*\d{10}$/.test(form.contact.replace(/[ -]/g,''));
  const contactEmailValidation = validateEmail(form.contact);
  const alternateEmailValidation = validateEmail(form.email);
  const isEmail = contactEmailValidation.valid;
  const contactLooksPhone = /^[+\d\s()-]*$/.test(form.contact);
  const year = Number(form.dobYear);
  const month = Number(form.dobMonth);
  const dayCount = month ? new Date(year || 2000, month, 0).getDate() : 31;
  const validDob = useMemo(() => {
    if (!year || !month || !form.dobDay) return false;
    const dob = new Date(year, month - 1, Number(form.dobDay));
    if (dob.getFullYear() !== year || dob.getMonth() !== month - 1 || dob.getDate() !== Number(form.dobDay)) return false;
    const now = new Date(); let age = now.getFullYear()-year;
    if (now.getMonth()+1 < month || (now.getMonth()+1 === month && now.getDate() < dob.getDate())) age--;
    return age >= 18;
  }, [year, month, form.dobDay]);
  const valid = (isEmail || (isPhone && alternateEmailValidation.valid)) && form.password.length >= 8 && validDob && form.name.trim() && /^[a-z0-9._]{3,24}$/.test(form.username);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault(); setError('');
    const emailValidation = validateEmail(isEmail ? form.contact : form.email);
    if (!emailValidation.valid) { setError(emailValidation.error); return; }
    if (!valid) { setError(validDob ? 'Please complete all fields and use a valid lowercase username.' : 'You must be at least 18 years old to register.'); return; }
    setBusy(true);
    try {
      const r = await api.post('/auth/register', { ...form, email: emailValidation.email, phone: isPhone ? form.contact : '' });
      setOtpStep({ email:r.data.email, devOtp:r.data.devOtp });
      setResendSeconds(60);
    } catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  };
  const verifyOtp = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { const r=await api.post('/auth/verify-otp',{email:otpStep.email,otp,purpose:'register'}); setSession(r.data.token,r.data.user); navigate(back,{replace:true}); }
    catch(e){setError(errMsg(e));} finally{setBusy(false);}
  };
  const resend = async () => {
    if (resendSeconds) return;
    try { const r=await api.post('/auth/resend-otp',{email:otpStep.email,purpose:'register'}); setInfo('A new code was sent.'); setOtpStep((s)=>({...s,devOtp:r.data.devOtp})); setResendSeconds(60); }
    catch(e){setError(errMsg(e));}
  };

  useEffect(() => {
    if (!resendSeconds) return;
    const t=setInterval(()=>setResendSeconds((n)=>n>0?n-1:0),1000); return ()=>clearInterval(t);
  }, [resendSeconds]);

  const modalCopy = {
    contact:'Planet Salvage uses your email only for OTP verification, live auction activity, bid alerts, and post-auction settlement communication.',
    terms:'Auction Terms: bids are binding, accounts have a 3-bid maximum per vehicle, and settlement follows quorum and reserve rules.',
    privacy:'Privacy Policy: contact details are protected and are never sold to third-party advertisers.',
    fair:'The 3-Bid Fair Auction Policy limits each bidder to three increases per vehicle per auction round.',
  };

  return (
    <AuthShell title={otpStep?'Verify your email':'Get started on Planet Salvage'} subtitle={otpStep?'Enter the code to activate your bidder account.':'Create a bidder account to join live salvage vehicle auctions.'}>
      {otpStep ? (
        <form onSubmit={verifyOtp} noValidate>
          {error&&<div className="alert alert-danger">{error}</div>}
          {otpStep.devOtp&&<div className="alert alert-warning small">Development OTP: <strong>{otpStep.devOtp}</strong></div>}
          <p className="ps-auth-copy">Enter the 6-digit code sent to <strong>{otpStep.email}</strong>.</p>
          <input className="ps-auth-input otp-input" inputMode="numeric" maxLength="6" value={otp} onChange={(e)=>setOtp(e.target.value.replace(/\D/g,''))} autoFocus />
          <button className="ps-auth-primary" disabled={busy||otp.length!==6}>{busy?'Verifying…':'Verify and continue'}</button>
          <button type="button" className="ps-auth-link" onClick={resend}>{resendSeconds?`Resend in ${resendSeconds}s`:'Resend code'}</button>
          <button type="button" className="ps-auth-link" onClick={()=>setOtpStep(null)}>Change email / go back</button>
        </form>
      ) : (
        <form onSubmit={submit} noValidate>
          {error&&<div className="alert alert-danger">{error}</div>}
          <label className="ps-auth-label" htmlFor="reg-contact">Mobile number or email</label>
          <input id="reg-contact" className="ps-auth-input" value={form.contact} onChange={set('contact')} placeholder="Mobile number or email" />
          {form.contact.trim()&&!isPhone&&!contactLooksPhone&&!contactEmailValidation.valid&&<div className="alert alert-danger small py-2">{contactEmailValidation.error}</div>}
          {isPhone&&!isEmail&&<><label className="ps-auth-label" htmlFor="reg-email">Email address (for OTP & auction alerts)</label><input id="reg-email" type="email" className="ps-auth-input" value={form.email} onChange={set('email')} placeholder="Email address" />{form.email.trim()&&!alternateEmailValidation.valid&&<div className="alert alert-danger small py-2">{alternateEmailValidation.error}</div>}</>}
          <div className="ps-auth-helper">You may receive auction, bid, and verification notifications. <button type="button" onClick={()=>setInfoModal('contact')}>Learn why we ask for your contact information</button></div>
          <label className="ps-auth-label" htmlFor="reg-password">Password</label>
          <div className="ps-password-wrap"><input id="reg-password" type={showPassword?'text':'password'} className="ps-auth-input" value={form.password} onChange={set('password')} placeholder="Password" /><button type="button" onClick={()=>setShowPassword((v)=>!v)} aria-label="Show or hide password">◉</button></div>
          <div className="ps-auth-helper">Minimum 8 characters</div>
          <label className="ps-auth-label">Birthday <button type="button" className="ps-info" title="You must be at least 18 years old to register and bid in Planet Salvage vehicle auctions." aria-label="Age information">?</button></label>
          <div className="ps-dob-row">
            <select className="ps-auth-input" value={form.dobMonth} onChange={set('dobMonth')}><option value="">Month</option>{months.map((m,i)=><option value={i+1} key={m}>{m}</option>)}</select>
            <select className="ps-auth-input" value={form.dobDay} onChange={set('dobDay')}><option value="">Day</option>{Array.from({length:dayCount},(_,i)=>i+1).map((d)=><option key={d}>{d}</option>)}</select>
            <select className="ps-auth-input" value={form.dobYear} onChange={set('dobYear')}><option value="">Year</option>{Array.from({length:new Date().getFullYear()-1925+1},(_,i)=>new Date().getFullYear()-i).map((y)=><option key={y}>{y}</option>)}</select>
          </div>
          {!validDob&&form.dobMonth&&form.dobDay&&form.dobYear&&<div className="ps-auth-error">You must be at least 18 years old.</div>}
          <label className="ps-auth-label" htmlFor="reg-name">Name</label>
          <input id="reg-name" className="ps-auth-input" value={form.name} onChange={set('name')} placeholder="Full name" />
          <label className="ps-auth-label" htmlFor="reg-username">Username</label>
          <input id="reg-username" className="ps-auth-input" value={form.username} onChange={(e)=>setForm((f)=>({...f,username:e.target.value.toLowerCase().replace(/[^a-z0-9._]/g,'')}))} placeholder="Username" />
          <div className="ps-auth-helper">lowercase letters, numbers, underscores or dots • 3–24 characters</div>
          <p className="ps-auth-disclosure">Your contact details are used solely for OTP verification, live auction notifications, and post-auction settlement communication—never sold to third-party advertisers.<br/>By clicking <strong>Submit</strong>, you agree to <button type="button" onClick={()=>setInfoModal('terms')}>Auction Terms</button>, <button type="button" onClick={()=>setInfoModal('privacy')}>Privacy Policy</button>, and <button type="button" onClick={()=>setInfoModal('fair')}>3-Bid Fair Auction Policy</button>.</p>
          <button className="ps-auth-primary" disabled={!valid||busy}>{busy?'Creating account…':'Submit'}</button>
          <button type="button" className="ps-auth-secondary" onClick={()=>navigate('/login',{state:{from:location.state?.from}})}>I already have an account</button>
        </form>
      )}
      {infoModal&&<div className="ps-modal-backdrop" role="dialog" aria-modal="true" onMouseDown={(e)=>{if(e.target===e.currentTarget)setInfoModal('')}}><div className="ps-auth-modal"><button type="button" onClick={()=>setInfoModal('')}>×</button><h2>{infoModal==='contact'?'Why we ask for contact details':infoModal==='terms'?'Auction Terms':infoModal==='privacy'?'Privacy Policy':'3-Bid Fair Auction Policy'}</h2><p>{modalCopy[infoModal]}</p></div></div>}
    </AuthShell>
  );
}
