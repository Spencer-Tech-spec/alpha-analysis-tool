import React from 'react';
import { Check } from 'lucide-react';

const STEPS = ['Connect Deriv', 'Create account', 'Pay $80', 'Start trading'];

/** Progress indicator. `current` is 0-based. */
const FlowSteps: React.FC<{ current: number }> = ({ current }) => (
  <ol className="ax-steps" aria-label="Progress">
    {STEPS.map((label, i) => (
      <li key={label} className={i < current ? 'done' : i === current ? 'active' : ''}>
        <span className="ax-step-dot">{i < current ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
        <span className="ax-step-label">{label}</span>
      </li>
    ))}
  </ol>
);

export default FlowSteps;
