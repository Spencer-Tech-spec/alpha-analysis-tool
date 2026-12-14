import React from 'react';

/** Animated backdrop shared by the welcome, sign-in and payment screens. */
const AuthBackdrop: React.FC = () => (
  <div className="ax-backdrop" aria-hidden="true">
    <div className="ax-grid" />
    <div className="ax-orb ax-orb-blue" />
    <div className="ax-orb ax-orb-orange" />
    <svg className="ax-chartline" viewBox="0 0 1200 300" preserveAspectRatio="none">
      <defs>
        <linearGradient id="ax-cl" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3b82f6" stopOpacity="0" />
          <stop offset="0.5" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#ff7a1a" />
        </linearGradient>
      </defs>
      <path
        d="M0 240 L90 200 L170 220 L260 150 L350 170 L440 100 L530 130 L620 70 L710 110 L800 60 L900 90 L1000 30 L1100 55 L1200 15"
        fill="none" stroke="url(#ax-cl)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
      />
    </svg>
  </div>
);

export default AuthBackdrop;
