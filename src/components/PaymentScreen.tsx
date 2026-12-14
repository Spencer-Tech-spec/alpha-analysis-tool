"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Smartphone, CheckCircle2, XCircle, ShieldCheck, ArrowRight, LogOut, Infinity as InfinityIcon, Radio, Zap } from 'lucide-react';
import BrandMark from './BrandMark';
import AuthBackdrop from './AuthBackdrop';
import FlowSteps from './FlowSteps';
import { PRICE_USD, PRICE_KES } from '@/lib/pricing';

interface PaymentScreenProps {
  userName: string | null;
  onPaid: () => void;
  onSignOut: () => void;
}

type Step = 'enter_phone' | 'waiting' | 'confirmed' | 'failed';
const MAX_POLLS = 40; // 40 × 3s = 2 minutes

const PaymentScreen: React.FC<PaymentScreenProps> = ({ userName, onPaid, onSignOut }) => {
  const [step, setStep] = useState<Step>('enter_phone');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [polls, setPolls] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => { if (timer.current) { clearInterval(timer.current); timer.current = null; } };
  useEffect(() => stop, []);

  const validatePhone = (p: string) => {
    const c = p.replace(/\D/g, '');
    if (!c) return 'Phone number is required.';
    if (c.startsWith('0') && c.length !== 10) return 'Enter a valid Kenyan number (e.g. 0712345678).';
    if (c.startsWith('254') && c.length !== 12) return 'Enter a valid number starting with 254.';
    if (!c.startsWith('0') && !c.startsWith('254')) return 'Enter a valid Kenyan number (e.g. 0712345678).';
    return '';
  };

  const fail = (msg: string) => { stop(); setErrorMessage(msg); setStep('failed'); };

  const poll = (id: string) => {
    let count = 0;
    timer.current = setInterval(async () => {
      count += 1;
      setPolls(count);
      if (count > MAX_POLLS) return fail('Payment timed out. If money was deducted, contact support with your M-Pesa receipt.');
      try {
        const res = await fetch(`/api/mpesa/status?checkoutRequestId=${encodeURIComponent(id)}`);
        const data = await res.json();
        if (data.status === 'confirmed') { stop(); setStep('confirmed'); }
        else if (data.status === 'failed') fail(data.errorMessage || 'Payment was cancelled or failed.');
      } catch { /* network hiccup, keep polling */ }
    }, 3000);
  };

  const pay = async () => {
    const err = validatePhone(phone);
    if (err) { setPhoneError(err); return; }
    setPhoneError('');
    setPolls(0);
    setStep('waiting');
    try {
      const res = await fetch('/api/mpesa/stk-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) return fail(data.error || 'Failed to start the payment.');
      poll(data.checkoutRequestId);
    } catch {
      fail('Network error. Please try again.');
    }
  };

  return (
    <div className="ax-page">
      <AuthBackdrop />
      <div className="ax-shell ax-shell-single">
        <section className="ax-card ax-rise">
          <div className="ax-logo-row ax-logo-center">
            <BrandMark size={38} />
            <span className="ax-wordmark">Alpha<b>Dollars</b></span>
          </div>
          <FlowSteps current={step === 'confirmed' ? 3 : 2} />

          {step === 'enter_phone' && (
            <div className="ax-pane">
              <p className="ax-greet">Almost there{userName ? `, ${userName.split(' ')[0]}` : ''}. Unlock the full tool.</p>
              <div className="ax-price">
                <span className="ax-price-amt">${PRICE_USD}</span>
                <span className="ax-price-meta">one-time · lifetime access<small>Charged as KES {PRICE_KES.toLocaleString()} via M-Pesa</small></span>
              </div>
              <ul className="ax-perks">
                <li><Radio size={15} /> Live Deriv tick analysis</li>
                <li><Zap size={15} /> Entry signals across all four markets</li>
                <li><InfinityIcon size={15} /> No subscription, pay once</li>
              </ul>
              <label className="ax-field">
                <span className="ax-label">M-Pesa phone number</span>
                <span className={`ax-input-wrap ${phoneError ? 'has-error' : ''}`}>
                  <span className="ax-input-icon"><Smartphone size={16} /></span>
                  <input type="tel" placeholder="e.g. 0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && pay()} />
                </span>
              </label>
              {phoneError && <div className="ax-error" role="alert">{phoneError}</div>}
              <button className="ax-btn ax-btn-primary" onClick={pay}>Pay ${PRICE_USD} with M-Pesa <ArrowRight size={18} /></button>
              <div className="ax-note"><ShieldCheck size={16} /><span>You&apos;ll get an STK prompt on your phone. Enter your M-Pesa PIN to approve.</span></div>
            </div>
          )}

          {step === 'waiting' && (
            <div className="ax-pane ax-center">
              <div className="ax-pulse"><Smartphone size={30} /></div>
              <h2>Check your phone</h2>
              <p className="ax-muted">An M-Pesa prompt was sent to <b>{phone}</b>. Enter your PIN to complete the payment.</p>
              <div className="ax-progress"><div style={{ width: `${Math.min((polls / MAX_POLLS) * 100, 100)}%` }} /></div>
              <span className="ax-fine">Waiting for confirmation…</span>
            </div>
          )}

          {step === 'confirmed' && (
            <div className="ax-pane ax-center">
              <div className="ax-success"><CheckCircle2 size={56} /></div>
              <h2>Payment confirmed</h2>
              <p className="ax-muted">Your account is active. Welcome to AlphaDollars.</p>
              <button className="ax-btn ax-btn-primary" onClick={onPaid}>Launch the tool <ArrowRight size={18} /></button>
            </div>
          )}

          {step === 'failed' && (
            <div className="ax-pane ax-center">
              <div className="ax-fail"><XCircle size={56} /></div>
              <h2>Payment didn&apos;t go through</h2>
              <p className="ax-muted">{errorMessage}</p>
              <button className="ax-btn ax-btn-primary" onClick={() => { setStep('enter_phone'); setErrorMessage(''); }}>Try again</button>
            </div>
          )}

          {step !== 'confirmed' && (
            <button className="ax-signout" onClick={onSignOut}><LogOut size={13} /> Sign out</button>
          )}
        </section>
      </div>
    </div>
  );
};

export default PaymentScreen;
