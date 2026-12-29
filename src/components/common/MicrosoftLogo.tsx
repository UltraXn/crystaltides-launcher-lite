import React from 'react';

/** Colores oficiales de la marca: no siguen al acento. */
export const MicrosoftLogo: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 21 21" aria-hidden="true" style={{ flexShrink: 0 }}>
    <rect width="10" height="10" fill="#f25022" />
    <rect x="11" width="10" height="10" fill="#7fba00" />
    <rect y="11" width="10" height="10" fill="#00a4ef" />
    <rect x="11" y="11" width="10" height="10" fill="#ffb900" />
  </svg>
);
