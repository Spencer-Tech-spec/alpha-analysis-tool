"use client";

import React, { useState } from 'react';
import { KeyRound, ShieldCheck, Loader2, ExternalLink, Eye, EyeOff, ArrowRight, Radio, BarChart3, Zap, Lock } from 'lucide-react';
import BrandMark from './BrandMark';
import AuthBackdrop from './AuthBackdrop';
import FlowSteps from './FlowSteps';
import { authorizeDerivToken, DerivSession } from '@/lib/derivAuth';

interface WelcomeGateProps {
  onVerified: (session: DerivSession) => void;
}

const WelcomeGate: React.FC<WelcomeGateProps> = ({ onVerified }) => {
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const verify = async () => {
    const t = token.trim();
    if (!t) { setError('Paste your Deriv API token to continue.'); return; }
    setError('');
    setLoading(true);
    try {
      const account = await authorizeDerivToken(t);
      onVerified({ token: t, account });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not verify the token.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ax-page">
      <AuthBackdrop />
      <div className="ax-shell">
        <header className="ax-hero ax-rise" style={{ animationDelay: '0s' }}>
          <div className="ax-logo-row">
            <BrandMark size={44} />
            <span className="ax-wordmark">Alpha<b>Dollars</b></span>
          </div>
          <h1 className="ax-title">Trade smarter with <span className="ax-grad-text">live digit analysis</span></h1>
          <p className="ax-lead">
            Real-time scanners for Matches/Differs, Even/Odd, Over/Under and Rise/Fall on Deriv synthetic indices.
            Connect your Deriv account to get started.
          </p>
          <ul className="ax-features">
            <li className="ax-rise" style={{ animationDelay: '0.15s' }}><Radio size={16} /> Live tick stream</li>
            <li className="ax-rise" style={{ animationDelay: '0.25s' }}><BarChart3 size={16} /> Digit statistics</li>
            <li className="ax-rise" style={{ animationDelay: '0.35s' }}><Zap size={16} /> Entry signals</li>
          </ul>
        </header>

        <section className="ax-card ax-rise" style={{ animationDelay: '0.2s' }}>
          <FlowSteps current={0} />

          <div className="ax-card-head">
            <div className="ax-icon-badge"><KeyRound size={20} /></div>
            <div>
              <h2>Connect your Deriv account</h2>
              <p>Enter your Deriv API token. You can&apos;t continue without it.</p>
            </div>
          </div>

          <label className="ax-label" htmlFor="deriv-token">Deriv API token</label>
          <div className={`ax-input-wrap ${error ? 'has-error' : ''}`}>
            <span className="ax-input-icon"><Lock size={16} /></span>
            <input
              id="deriv-token"
              type={showToken ? 'text' : 'password'}
              placeholder="Paste your token here"
              value={token}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => { setToken(e.target.value); if (error) setError(''); }}
              onKeyDown={(e) => e.key === 'Enter' && !loading && verify()}
            />
            <button type="button" className="ax-eye" onClick={() => setShowToken(!showToken)} aria-label={showToken ? 'Hide token' : 'Show token'}>
              {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {error && <div className="ax-error" role="alert">{error}</div>}

          <button className="ax-btn ax-btn-primary" onClick={verify} disabled={loading}>
            {loading ? <><Loader2 size={18} className="ax-spin" /> Verifying with Deriv…</> : <>Verify &amp; continue <ArrowRight size={18} /></>}
          </button>

          <div className="ax-note">
            <ShieldCheck size={16} />
            <span>
              Your token is checked directly with Deriv and kept only in this browser tab. We never store it on our servers.
              A <b>Read</b>-scope token is all that&apos;s needed for analysis.
            </span>
          </div>

          <a className="ax-link" href="https://app.deriv.com/account/api-token" target="_blank" rel="noopener noreferrer">
            Don&apos;t have a token? Create one on Deriv <ExternalLink size={13} />
          </a>
        </section>
      </div>
    </div>
  );
};

export default WelcomeGate;
