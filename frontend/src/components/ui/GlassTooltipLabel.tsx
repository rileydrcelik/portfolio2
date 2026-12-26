'use client';

import React from 'react';

const GlassTooltipLabel: React.FC<{ text: string }> = ({ text }) => (
  <div className="floating-glass rounded-lg px-3 py-2 text-sm font-medium text-white">
    {text}
  </div>
);

export default GlassTooltipLabel;
