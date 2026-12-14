import React from 'react';

/** AlphaDollars logo mark: blue→orange rising chart inside a rounded tile. */
const BrandMark: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="bm-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#1d4ed8" />
        <stop offset="1" stopColor="#0b1b44" />
      </linearGradient>
      <linearGradient id="bm-line" x1="8" y1="38" x2="40" y2="10" gradientUnits="userSpaceOnUse">
        <stop stopColor="#60a5fa" />
        <stop offset="1" stopColor="#ff8a2a" />
      </linearGradient>
    </defs>
    <rect width="48" height="48" rx="12" fill="url(#bm-bg)" />
    <rect x="0.5" y="0.5" width="47" height="47" rx="11.5" stroke="rgba(255,255,255,0.18)" />
    <path d="M9 33 L18 24 L25 29 L38 13" stroke="url(#bm-line)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="38" cy="13" r="3.2" fill="#ff8a2a" />
  </svg>
);

export default BrandMark;
