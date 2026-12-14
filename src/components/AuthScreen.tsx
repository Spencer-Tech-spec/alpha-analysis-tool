"use client";

import React, { useState } from 'react';
import { User, Mail, Phone, Lock, Eye, EyeOff, Loader2, ArrowRight, ArrowLeft, CheckCircle2 } from 'lucide-react';
import BrandMark from './BrandMark';
import AuthBackdrop from './AuthBackdrop';
import FlowSteps from './FlowSteps';
import type { DerivAccount } from '@/lib/derivAuth';
import type { AppUser } from '@/lib/types';

interface AuthScreenProps {
  derivAccount: DerivAccount;
  onAuthenticated: (user: AppUser) => void;
  onChangeDeriv: () => void;
}

const AuthScreen: React.FC<AuthScreenProps> = ({ derivAccount, onAuthenticated, onChangeDeriv }) => {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(mode === 'signup' ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'signup' ? { name, phone, email, password } : { email, password }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'Something went wrong. Please try again.');
      else onAuthenticated(data.user);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (m: 'signup' | 'signin') => { setMode(m); setError(''); };

  return (
    <div className="ax-page">
      <AuthBackdrop />
      <div className="ax-shell ax-shell-single">
        <section className="ax-card ax-rise">
          <div className="ax-logo-row ax-logo-center">
            <BrandMark size={38} />
            <span className="ax-wordmark">Alpha<b>Dollars</b></span>
          </div>
          <FlowSteps current={1} />

          <div className="ax-connected">
            <CheckCircle2 size={16} />
            <span>
              Deriv connected: <b>{derivAccount.loginid}</b>
              <em>{derivAccount.isVirtual ? 'Demo' : 'Real'}</em>
            </span>
            <button type="button" onClick={onChangeDeriv}><ArrowLeft size={12} /> Change</button>
          </div>

          <div className="ax-toggle" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'active' : ''} onClick={() => switchMode('signup')}>Create account</button>
            <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'active' : ''} onClick={() => switchMode('signin')}>Sign in</button>
          </div>

          <form onSubmit={submit} className="ax-form" key={mode}>
            {mode === 'signup' && (
              <>
                <Field icon={<User size={16} />} label="Full name">
                  <input type="text" placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
                </Field>
                <Field icon={<Phone size={16} />} label="M-Pesa phone number">
                  <input type="tel" placeholder="e.g. 0712345678" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
                </Field>
              </>
            )}
            <Field icon={<Mail size={16} />} label={mode === 'signup' ? 'Email' : 'Email or username'}>
              <input
                type={mode === 'signup' ? 'email' : 'text'}
                placeholder={mode === 'signup' ? 'you@example.com' : 'you@example.com or username'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete={mode === 'signup' ? 'email' : 'username'}
                required
              />
            </Field>
            <Field
              icon={<Lock size={16} />}
              label="Password"
              trailing={
                <button type="button" className="ax-eye" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              }
            >
              <input
                type={showPw ? 'text' : 'password'}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={mode === 'signup' ? 8 : undefined}
                required
              />
            </Field>

            {error && <div className="ax-error" role="alert">{error}</div>}

            <button className="ax-btn ax-btn-primary" type="submit" disabled={loading}>
              {loading
                ? <><Loader2 size={18} className="ax-spin" /> Please wait…</>
                : mode === 'signup' ? <>Continue to payment <ArrowRight size={18} /></> : <>Sign in <ArrowRight size={18} /></>}
            </button>
          </form>

          {mode === 'signup' && <p className="ax-fine">Access fee is paid on the next step.</p>}
        </section>
      </div>
    </div>
  );
};

const Field: React.FC<{ icon: React.ReactNode; label: string; trailing?: React.ReactNode; children: React.ReactNode }> = ({ icon, label, trailing, children }) => (
  <label className="ax-field">
    <span className="ax-label">{label}</span>
    <span className="ax-input-wrap">
      <span className="ax-input-icon">{icon}</span>
      {children}
      {trailing}
    </span>
  </label>
);

export default AuthScreen;
