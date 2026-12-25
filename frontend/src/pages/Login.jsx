import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/AuthShell.jsx';
import { normalizeEmail, validateEmail } from '../utils/emailValidation';
import { cooldownSecondsFromError } from '../services/cooldown';
import HomeBrandLink from '../components/HomeBrandLink.jsx';

export default function Login() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const back = location.state?.from ? `${location.state.from.pathname || '/'}${location.state.from.search || ''}` : '/';
  const [mode,setMode]=useState('password');
  const [identifier,setIdentifier]=useState('');
  const [password,setPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [email,setEmail]=useState('');
  const [resetEmail,setResetEmail]=useState('');
  const [otp,setOtp]=useState('');
  const [newPassword,setNewPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [showNewPassword,setShowNewPassword]=useState(false);
  const [showConfirmPassword,setShowConfirmPassword]=useState(false);
  const [resetStep,setResetStep]=useState(1);
  const [otpStep,setOtpStep]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [success,setSuccess]=useState('');
  const [resendSeconds,setResendSeconds]=useState(0);
  const [cooldownSeconds,setCooldownSeconds]=useState(0);
  const [devOtp,setDevOtp]=useState('');

  const clearResetFields=()=>{
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  useEffect(()=>{ if(!resendSeconds)return; const t=setTimeout(()=>setResendSeconds((n)=>n-1),1000); return()=>clearTimeout(t); },[resendSeconds]);
  useEffect(()=>{
    if(!cooldownSeconds)return undefined;
    const timer=window.setInterval(()=>setCooldownSeconds((seconds)=>Math.max(seconds-1,0)),1000);
    return()=>window.clearInterval(timer);
  },[cooldownSeconds>0]);
  useEffect(()=>{
    if(mode==='forgot'&&resetStep===2&&!resetEmail){
      clearResetFields();
      setResetStep(1);
    }
  },[mode,resetStep,resetEmail]);

  const finish=(r)=>{
    setSession(r.token,r.user);
    if (r.user.role === 'admin1') navigate('/admin-1/dashboard',{replace:true});
    else if (r.user.role === 'admin2') navigate('/admin-2/dashboard',{replace:true});
    else navigate(back,{replace:true});
  };
  const passwordLogin=async(e)=>{
    e.preventEvent?.();
  };
  const submit=async(e)=>{
    e.preventDefault(); setError(''); setSuccess('');
    if(!identifier||!password){setError('Enter your identifier and password.');return;}
    setBusy(true);
    try{const r=await api.post('/auth/login',{identifier,password});finish(r.data);}
    catch(e){setError(errMsg(e));}finally{setBusy(false);}
  };
  const sendOtp=async()=>{
    setError(''); setBusy(true);
    try{const target=email||identifier;if(!target){setError('Enter your registered email or account identifier.');return;}const r=await api.post('/auth/request-login-otp',{email:target.includes('@')?target:''});setOtpStep(true);setEmail(target.includes('@')?target:'');setDevOtp(r.data.devOtp||'');setResendSeconds(60);}
    catch(e){const cooldown=cooldownSecondsFromError(e);if(cooldown){setCooldownSeconds(cooldown);setError('');}else setError(errMsg(e));}finally{setBusy(false);}
  };
  const verifyOtp=async(e)=>{
    e.preventEvent?.();
  };
  const verifyLoginOtp=async(e)=>{
    e.preventDefault();setBusy(true);setError('');
    try{const r=await api.post('/auth/verify-login-otp',{email,otp});finish(r.data);}catch(e){setError(errMsg(e));}finally{setBusy(false);}
  };
  const sendReset=async()=>{
    const validation=validateEmail(identifier);
    if(!validation.valid){setError(validation.error);return;}
    setError('');setResetEmail('');clearResetFields();setBusy(true);
    try{
      const r=await api.post('/auth/forgot-password',{email:validation.email},{timeout:70000});
      if(r.status>=200&&r.status<300){
        setResetEmail(normalizeEmail(r.data?.email||validation.email));
        setResetStep(2);
        setDevOtp(r.data?.devOtp||'');
        setResendSeconds(60);
      }
    }catch(e){
      const cooldown=cooldownSecondsFromError(e);
      if(cooldown){setCooldownSeconds(cooldown);setError('');}else setError(errMsg(e));
    }finally{setBusy(false);}
  };
  const resendReset=async()=>{
    if(!resetEmail||resendSeconds>0||cooldownSeconds>0||busy)return;
    setError('');setBusy(true);
    try{
      const r=await api.post('/auth/forgot-password',{email:resetEmail},{timeout:70000});
      setOtp('');
      setDevOtp(r.data?.devOtp||'');
      setResendSeconds(60);
    }catch(e){
      const cooldown=cooldownSecondsFromError(e);
      if(cooldown){setCooldownSeconds(cooldown);setError('');}else setError(errMsg(e));
    }finally{setBusy(false);}
  };
  const resetPassword=async(e)=>{
    e.preventDefault();setError('');
    if(!resetEmail){setResetStep(1);return;}
    if(!/^\d{6}$/.test(otp)){setError('Enter the 6-digit code.');return;}
    if(newPassword.length<8){setError('Password must be at least 8 characters.');return;}
    if(confirmPassword!==newPassword){setError('Passwords do not match.');return;}
    setBusy(true);
    try{const r=await api.post('/auth/reset-password',{email:resetEmail,otp,password:newPassword},{timeout:70000});setSuccess(r.data.message);setMode('password');setResetStep(1);setResetEmail('');setResendSeconds(0);clearResetFields();}catch(e){setError(errMsg(e));}finally{setBusy(false);}
  };
  const confirmPasswordMismatch=Boolean(newPassword||confirmPassword)&&confirmPassword!==newPassword;
  const resetEmailValidation=validateEmail(identifier);

  return (
    <AuthShell title={mode==='forgot'?'Reset your password':otpStep?'Verify with Email OTP':'Log into Planet Salvages'} subtitle={mode==='forgot'?(resetStep===1?'Send a reset code to your registered email.':'Enter the code and choose a new password.'):(otpStep?'Use the 6-digit code sent to your email.':'Access live salvage auctions and your bid history.')}>
      {success&&<div className="alert alert-success">{success}</div>}
      {cooldownSeconds>0&&<div className="alert alert-danger" role="status" aria-live="polite">Please wait {cooldownSeconds} second{cooldownSeconds===1?'':'s'} before requesting another code.</div>}
      {error&&<div className="alert alert-danger">{error}</div>}
      {mode==='password'&&!otpStep&&(
        <form onSubmit={submit} noValidate>
          <input className="ps-auth-input" aria-label="Mobile number, username or email" placeholder="Mobile number, username or email" value={identifier} onChange={(e)=>setIdentifier(e.target.value)} />
          <div className="ps-password-wrap"><input className="ps-auth-input" aria-label="Password" type={showPassword?'text':'password'} placeholder="Password" value={password} onChange={(e)=>setPassword(e.target.value)} /><button type="button" onClick={()=>setShowPassword((v)=>!v)} aria-label="Show or hide password">◉</button></div>
          <button className="ps-auth-primary" disabled={busy||!identifier||!password}>{busy?'Logging in…':'Log in'}</button>
          <button type="button" className="ps-auth-link" onClick={()=>{clearResetFields();setResetEmail('');setResendSeconds(0);setMode('forgot');setResetStep(1);setError('');}}>Forgot password?</button>
          <div className="ps-auth-divider"><span>or</span></div>
          <button type="button" className="ps-auth-secondary ps-auth-mail" onClick={()=>{setMode('otp');setOtpStep(true);setError('');}}>✉ <span>Log in with Email OTP</span></button>
          <button type="button" className="ps-auth-outline" onClick={()=>navigate('/register',{state:{from:location.state?.from}})}>Create new account</button>
        </form>
      )}
      {mode==='otp'&&otpStep&&(
        !email?(
          <form onSubmit={(e)=>{e.preventDefault();sendOtp();}}><input className="ps-auth-input" type="email" placeholder="Registered email address" value={email} onChange={(e)=>setEmail(e.target.value)} /><button className="ps-auth-primary" disabled={!email||busy}>Send 6-digit code</button><button type="button" className="ps-auth-link" onClick={()=>{setMode('password');setOtpStep(false);}}>Use password instead</button></form>
        ):(
          <form onSubmit={verifyLoginOtp}><p className="ps-auth-copy">Enter the 6-digit code sent to <strong>{email}</strong>.</p>{devOtp&&<div className="alert alert-warning small">Development OTP: <strong>{devOtp}</strong></div>}<input className="ps-auth-input otp-input" inputMode="numeric" maxLength="6" value={otp} onChange={(e)=>setOtp(e.target.value.replace(/\D/g,''))} /><button className="ps-auth-primary" disabled={otp.length!==6||busy}>Verify code</button><button type="button" className="ps-auth-link" disabled={resendSeconds>0||cooldownSeconds>0} onClick={sendOtp}>{Math.max(resendSeconds,cooldownSeconds)?`Resend in ${Math.max(resendSeconds,cooldownSeconds)}s`:'Resend code'}</button><button type="button" className="ps-auth-link" onClick={()=>{setMode('password');setOtpStep(false);setEmail('');}}>Use password instead</button></form>
        )
      )}
      {mode==='forgot'&&(
        resetStep===1?(
          <form onSubmit={(e)=>{e.preventDefault();sendReset();}} noValidate>
            <input className="ps-auth-input" type="email" autoComplete="email" placeholder="Registered email address" value={identifier} onChange={(e)=>setIdentifier(e.target.value)} />
            {identifier&&!resetEmailValidation.valid&&<div className="alert alert-danger small py-2" role="alert">{resetEmailValidation.error}</div>}
            <button className="ps-auth-primary" disabled={!resetEmailValidation.valid||busy||cooldownSeconds>0}>Send reset code</button>
            <button type="button" className="ps-auth-link" onClick={()=>{clearResetFields();setResetEmail('');setResendSeconds(0);setMode('password');}}>Back to login</button>
          </form>
        ):(
          <form onSubmit={resetPassword}>
            {devOtp&&<div className="alert alert-warning small">Development OTP: <strong>{devOtp}</strong></div>}
            <p className="ps-auth-copy">Code sent to <strong>{resetEmail}</strong>.</p>
            <input className="ps-auth-input otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength="6" placeholder="6-digit OTP" value={otp} onChange={(e)=>setOtp(e.target.value.replace(/\D/g,''))}/>
            <div className="ps-password-wrap">
              <input className="ps-auth-input" type={showNewPassword?'text':'password'} placeholder="New password" autoComplete="new-password" value={newPassword} onChange={(e)=>setNewPassword(e.target.value)} />
              <button type="button" onClick={()=>setShowNewPassword((v)=>!v)} aria-label={showNewPassword?'Hide new password':'Show new password'}>◉</button>
            </div>
            <div className="ps-password-wrap">
              <input className="ps-auth-input" type={showConfirmPassword?'text':'password'} placeholder="Confirm password" autoComplete="new-password" value={confirmPassword} onChange={(e)=>setConfirmPassword(e.target.value)} aria-invalid={confirmPasswordMismatch} />
              <button type="button" onClick={()=>setShowConfirmPassword((v)=>!v)} aria-label={showConfirmPassword?'Hide confirm password':'Show confirm password'}>◉</button>
            </div>
            {confirmPasswordMismatch&&<div className="alert alert-danger small py-2" role="alert">Passwords do not match</div>}
            <button className="ps-auth-primary" disabled={!resetEmail||!/^\d{6}$/.test(otp)||newPassword.length<8||confirmPassword!==newPassword||busy}>Reset password</button>
            <button type="button" className="ps-auth-link" disabled={resendSeconds>0||cooldownSeconds>0||busy} onClick={resendReset}>{Math.max(resendSeconds,cooldownSeconds)?`Resend code in ${Math.max(resendSeconds,cooldownSeconds)}s`:'Resend code'}</button>
            <button type="button" className="ps-auth-link" onClick={()=>{setIdentifier(resetEmail);clearResetFields();setResetEmail('');setResendSeconds(0);setResetStep(1);setError('');}}>Back</button>
          </form>
        )
      )}
      <HomeBrandLink className="ps-auth-brand-signature"><svg viewBox="0 0 32 32" width="24" height="24" fill="none" stroke="#0a3b82" strokeWidth="1.8"><path d="M16 2l10 4v8c0 7-4 12-10 16C10 26 6 21 6 14V6z"/><path d="M10 16l3-5h7l3 5v6h-2v-2H12v2h-2z"/></svg><div><strong>Planet Salvages</strong><span>Makes your money worth</span></div></HomeBrandLink>
    </AuthShell>
  );
}
