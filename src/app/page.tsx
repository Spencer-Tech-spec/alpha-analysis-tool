"use client";

import React, { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import SidebarMenu from '@/components/SidebarMenu';
import AnalysisDashboard from '@/components/AnalysisDashboard';
import LandingDashboard from '@/components/LandingDashboard';
import WelcomeGate from '@/components/WelcomeGate';
import AuthScreen from '@/components/AuthScreen';
import PaymentScreen from '@/components/PaymentScreen';
import { Loader2 } from 'lucide-react';
import { clearDerivSession, DerivSession, loadDerivSession, saveDerivSession } from '@/lib/derivAuth';
import type { AppUser } from '@/lib/types';

/**
 * Access flow:  Deriv token  →  create account / sign in  →  pay $80  →  tool
 * Each stage is derived from state, so nothing later can render until the earlier ones pass.
 */
export default function Home() {
  const [ready, setReady] = useState(false);
  const [deriv, setDeriv] = useState<DerivSession | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [currentView, setCurrentView] = useState('dashboard');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = loadDerivSession();
      if (stored) {
        setDeriv(stored);
        try {
          const res = await fetch('/api/auth/me');
          if (res.ok && !cancelled) setUser((await res.json()).user);
        } catch { /* stay signed out */ }
      }
      if (!cancelled) setReady(true);
    })();
    return () => { cancelled = true; };
  }, []);

  const signOut = async () => {
    try { await fetch('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    clearDerivSession();
    setDeriv(null);
    setUser(null);
    setSidebarOpen(false);
    setCurrentView('dashboard');
  };

  const refreshUser = async () => {
    const res = await fetch('/api/auth/me');
    if (res.ok) setUser((await res.json()).user);
  };

  if (!ready) {
    return (
      <div className="ax-boot"><Loader2 size={28} className="ax-spin" /></div>
    );
  }

  // 1. Deriv credentials are mandatory
  if (!deriv) {
    return <WelcomeGate onVerified={(s) => { saveDerivSession(s); setDeriv(s); }} />;
  }

  // 2. Account
  if (!user) {
    return (
      <AuthScreen
        derivAccount={deriv.account}
        onAuthenticated={setUser}
        onChangeDeriv={() => { clearDerivSession(); setDeriv(null); }}
      />
    );
  }

  // 3. Payment
  if (user.status !== 'active') {
    return <PaymentScreen userName={user.name} onPaid={refreshUser} onSignOut={signOut} />;
  }

  // 4. The tool
  return (
    <div className="app-container">
      <Navbar
        isSidebarOpen={isSidebarOpen}
        setSidebarOpen={setSidebarOpen}
        userName={user.name || user.email}
        derivAccount={deriv.account}
      />

      <SidebarMenu 
        isOpen={isSidebarOpen} 
        onClose={() => setSidebarOpen(false)}
        onNavigate={setCurrentView}
        activeView={currentView}
        onLogout={signOut}
      />

      <main className="main-content">
        {currentView === 'dashboard' && (
          <LandingDashboard onNavigate={setCurrentView} />
        )}
        {(currentView === 'analysis-tool' || 
          currentView === 'rise-fall' ||
          currentView === 'even-odd' || 
          currentView === 'matches-differs' || 
          currentView === 'over-under') && (
          <AnalysisDashboard activeView={currentView} onNavigate={setCurrentView} />
        )}
        
        {/* Placeholders for other views */}
        {(currentView === 'trading-bots' || 
          currentView === 'trade-signals' || 
          currentView === 'copy-trading') && (
          <div className="placeholder-view animate-fade">
            <h2>{currentView.replace('-', ' ').toUpperCase()}</h2>
            <p>This feature is coming soon to AlphaDollars Premium.</p>
          </div>
        )}
      </main>

      <style jsx>{`
        .app-container {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
        }

        .main-content {
          flex: 1;
          background: var(--bg-primary);
        }

        .placeholder-view {
          padding: 40px 20px;
          text-align: center;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .placeholder-view h2 {
          color: var(--accent-orange);
          font-size: 1.25rem;
        }

        .placeholder-view p {
          color: var(--text-secondary);
          font-size: 0.875rem;
        }
      `}</style>
    </div>
  );
}
