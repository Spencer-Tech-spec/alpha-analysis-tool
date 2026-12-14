"use client";

import React from 'react';
import { Menu, X } from 'lucide-react';
import BrandMark from './BrandMark';
import type { DerivAccount } from '@/lib/derivAuth';

interface NavbarProps {
  isSidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  userName: string;
  derivAccount: DerivAccount;
}

function maskLoginId(id: string): string {
  if (id.length <= 4) return '••••';
  return `${id.slice(0, 2)}••••${id.slice(-2)}`;
}

const Navbar: React.FC<NavbarProps> = ({ isSidebarOpen, setSidebarOpen, userName, derivAccount }) => {
  return (
    <nav className="navbar">
      <div className="nav-left">
        <button onClick={() => setSidebarOpen(!isSidebarOpen)} className="menu-btn">
          {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
        <div className="brand">
          <BrandMark size={28} />
          <span className="brand-name">Alpha<b>Dollars</b></span>
        </div>
      </div>

      <div className="nav-right">
        <div className="deriv-chip" title="Deriv account connected">
          <span className={`deriv-dot ${derivAccount.isVirtual ? 'demo' : 'real'}`} />
          <span className="deriv-id">{maskLoginId(derivAccount.loginid)}</span>
          <span className="deriv-bal">•••• {derivAccount.currency}</span>
        </div>
        <div className="user-badge">
          <span className="user-name">{userName}</span>
        </div>
      </div>

      <style jsx>{`
        .navbar {
          height: 60px;
          background: var(--bg-primary);
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 16px;
          border-bottom: 1px solid var(--border-color);
          position: sticky;
          top: 0;
          z-index: 5001;
        }

        .nav-left {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .nav-right { display: flex; align-items: center; gap: 10px; }
        .deriv-chip {
          display: flex; align-items: center; gap: 8px;
          padding: 6px 10px; border-radius: 8px;
          background: rgba(59,130,246,0.12); border: 1px solid rgba(59,130,246,0.35);
          font-size: 0.75rem; color: var(--text-primary);
        }
        .deriv-dot { width: 7px; height: 7px; border-radius: 50%; }
        .deriv-dot.real { background: var(--accent-green); box-shadow: 0 0 8px var(--accent-green); }
        .deriv-dot.demo { background: var(--accent-blue); box-shadow: 0 0 8px var(--accent-blue); }
        .deriv-id { font-weight: 700; }
        .deriv-bal { color: var(--text-secondary); font-family: 'JetBrains Mono', monospace; }
        @media (max-width: 640px) { .deriv-bal, .user-badge { display: none; } }

        .menu-btn {
          color: var(--accent-orange);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .brand-name b { color: var(--accent-orange); font-weight: 700; }

        .brand-name {
          font-weight: 700;
          font-size: 1.125rem;
          letter-spacing: -0.025em;
          color: white;
        }

        .user-badge {
          display: flex;
          align-items: center;
          gap: 8px;
          background: linear-gradient(135deg, #ff8a2a, #ff6a00);
          padding: 6px 12px;
          border-radius: 8px;
          color: #1a0d00;
          font-weight: 700;
          font-size: 0.875rem;
        }

        .user-name {
          max-width: 100px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      `}</style>
    </nav>
  );
};

export default Navbar;
