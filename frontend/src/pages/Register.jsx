import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/AuthShell.jsx';
import { validateEmail } from '../utils/emailValidation';
import { cooldownSecondsFromError } from '../services/cooldown';

const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export default function Register() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const back = location.state?.from ? `${location.state.from.pathname || '/'}${location.state.from.search || ''}` : '/';
  const [form, setForm] = useState({ email:'', phone:'', password:'', dobMonth:'', dobDay:'', dobYear:'', name:'', username:'' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [otpStep, setOtpStep] = useState(null);
  const [otp, setOtp] = useState('');
  const [infoModal, setInfoModal] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const emailValidation = validateEmail(form.email);
  const isEmail = emailValidation.valid;
  const validPhone = /^[6-9]\d{9}$/.test(form.phone);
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
  const valid = isEmail && validPhone && form.password.length >= 8 && validDob && form.name.trim() && /^[a-z0-9._]{3,24}$/.test(form.username);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault(); setError(''); setInfoMessage('');
    const emailValidation = validateEmail(form.email);
    if (!emailValidation.valid) { setError(emailValidation.error); return; }
    if (!validPhone) { setError('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.'); return; }
    if (!valid) { setError(validDob ? 'Please complete all fields and use a valid lowercase username.' : 'You must be at least 18 years old to register.'); return; }
    setBusy(true);
    try {
      const r = await api.post('/auth/register', { ...form, email: emailValidation.email, phone: form.phone });
      setOtpStep({ email:r.data.email, devOtp:r.data.devOtp });
      setResendSeconds(60);
    } catch (e) {
      const cooldown = cooldownSecondsFromError(e);
      if (cooldown) { setCooldownSeconds(cooldown); setError(''); }
      else setError(errMsg(e));
    }
    finally { setBusy(false); }
  };
  const verifyOtp = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); setInfoMessage('');
    try { const r=await api.post('/auth/verify-otp',{email:otpStep.email,otp,purpose:'register'}); setSession(r.data.token,r.data.user); navigate(back,{replace:true}); }
    catch(e){setError(errMsg(e));} finally{setBusy(false);}
  };
  const resend = async () => {
    if (resendSeconds || cooldownSeconds) return;
    setError(''); setInfoMessage('');
    try { const r=await api.post('/auth/resend-otp',{email:otpStep.email,purpose:'register'}); setInfoMessage('A new code was sent.'); setOtpStep((s)=>({...s,devOtp:r.data.devOtp})); setResendSeconds(60); }
    catch(e){
      const cooldown = cooldownSecondsFromError(e);
      if (cooldown) { setCooldownSeconds(cooldown); setError(''); }
      else setError(errMsg(e));
    }
  };

  useEffect(() => {
    if (!resendSeconds) return;
    const t=setInterval(()=>setResendSeconds((n)=>n>0?n-1:0),1000); return ()=>clearInterval(t);
  }, [resendSeconds]);
  useEffect(() => {
    if (!cooldownSeconds) return undefined;
    const timer = window.setInterval(() => setCooldownSeconds((seconds) => Math.max(seconds - 1, 0)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds > 0]);

  const modalCopy = {
    contact:'Planet Salvages uses your email only for OTP verification, live auction activity, bid alerts, and post-auction settlement communication.',
    terms:'Auction Terms: bids are binding, accounts have a 3-bid maximum per vehicle, and settlement follows quorum and reserve rules.',
    privacy:'Privacy Policy: contact details are protected and are never sold to third-party advertisers.',
    fair:'The 3-Bid Fair Auction Policy limits each bidder to three increases per vehicle per auction round.',
  };

  return (
    <AuthShell title={otpStep?'Verify your email':'Get started on Planet Salvages'} subtitle={otpStep?'Enter the code to activate your bidder account.':'Create a bidder account to join live salvage vehicle auctions.'}>
      {otpStep ? (
        <form onSubmit={verifyOtp} noValidate>
          {cooldownSeconds>0&&<div className="alert alert-danger" role="status" aria-live="polite">Please wait {cooldownSeconds} second{cooldownSeconds===1?'':'s'} before requesting another code.</div>}
          {error&&<div className="alert alert-danger">{error}</div>}
          {infoMessage&&<div className="alert alert-success">{infoMessage}</div>}
          {otpStep.devOtp&&<div className="alert alert-warning small">Development OTP: <strong>{otpStep.devOtp}</strong></div>}
          <p className="ps-auth-copy">Enter the 6-digit code sent to <strong>{otpStep.email}</strong>.</p>
          <input className="ps-auth-input otp-input" inputMode="numeric" maxLength="6" value={otp} onChange={(e)=>setOtp(e.target.value.replace(/\D/g,''))} autoFocus />
          <button className="ps-auth-primary" disabled={busy||otp.length!==6}>{busy?'Verifying…':'Verify and continue'}</button>
          <button type="button" className="ps-auth-link" disabled={resendSeconds>0||cooldownSeconds>0} onClick={resend}>{Math.max(resendSeconds,cooldownSeconds)?`Resend in ${Math.max(resendSeconds,cooldownSeconds)}s`:'Resend code'}</button>
          <button type="button" className="ps-auth-link" onClick={()=>setOtpStep(null)}>Change email / go back</button>
        </form>
      ) : (
        <form onSubmit={submit} noValidate>
          {cooldownSeconds>0&&<div className="alert alert-danger" role="status" aria-live="polite">Please wait {cooldownSeconds} second{cooldownSeconds===1?'':'s'} before requesting another code.</div>}
          {error&&<div className="alert alert-danger">{error}</div>}
          <label className="ps-auth-label" htmlFor="reg-email">Email address</label>
          <input id="reg-email" type="email" autoComplete="email" className="ps-auth-input" value={form.email} onChange={set('email')} placeholder="name@example.com" />
          {form.email.trim()&&!emailValidation.valid&&<div className="alert alert-danger small py-2">{emailValidation.error}</div>}
          <label className="ps-auth-label" htmlFor="reg-phone">Mobile Number</label>
          <div className="input-group mb-2">
            <span className="input-group-text">+91</span>
            <input id="reg-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} required className="form-control" value={form.phone} onChange={(e)=>setForm((f)=>({...f,phone:e.target.value.replace(/\D/g,'').slice(0,10)}))} placeholder="10-digit mobile number" aria-invalid={Boolean(form.phone)&&!validPhone} />
          </div>
          {!form.phone&&<div className="ps-auth-helper">Required: 10-digit Indian mobile number</div>}
          {form.phone&&!validPhone&&<div className="alert alert-danger small py-2">Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.</div>}
          <div className="ps-auth-helper">You may receive auction, bid, and verification notifications. <button type="button" onClick={()=>setInfoModal('contact')}>Learn why we ask for your contact information</button></div>
          <label className="ps-auth-label" htmlFor="reg-password">Password</label>
          <div className="ps-password-wrap"><input id="reg-password" type={showPassword?'text':'password'} autoComplete="new-password" className="ps-auth-input" value={form.password} onChange={set('password')} placeholder="Password" /><button type="button" onClick={()=>setShowPassword((v)=>!v)} aria-label="Show or hide password">◉</button></div>
          <div className="ps-auth-helper">Minimum 8 characters</div>
          <label className="ps-auth-label">Birthday <button type="button" className="ps-info" title="You must be at least 18 years old to register and bid in Planet Salvages vehicle auctions." aria-label="Age information">?</button></label>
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
          <button className="ps-auth-primary" disabled={!valid||busy||cooldownSeconds>0}>{busy?'Creating account…':'Submit'}</button>
          <button type="button" className="ps-auth-secondary" onClick={()=>navigate('/login',{state:{from:location.state?.from}})}>I already have an account</button>
        </form>
      )}
      {infoModal&&<div className="ps-modal-backdrop" role="dialog" aria-modal="true" onMouseDown={(e)=>{if(e.target===e.currentTarget)setInfoModal('')}}><div className="ps-auth-modal"><button type="button" onClick={()=>setInfoModal('')}>×</button><h2>{infoModal==='contact'?'Why we ask for contact details':infoModal==='terms'?'Auction Terms':infoModal==='privacy'?'Privacy Policy':'3-Bid Fair Auction Policy'}</h2><p>{modalCopy[infoModal]}</p></div></div>}
    </AuthShell>
  );
}
