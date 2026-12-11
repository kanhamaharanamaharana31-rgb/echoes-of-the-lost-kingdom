import React from 'react';
import { ItemId } from '../game/types';

export const ItemIcon: React.FC<{ itemId: ItemId; className?: string }> = ({
  itemId,
  className = 'w-6 h-6',
}) => {
  switch (itemId) {
    case 'wood':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="4" y="8" width="16" height="8" rx="3" fill="#8b5a2b" stroke="#29170a" strokeWidth="1.5" />
          <circle cx="17.5" cy="12" r="2.2" fill="#d2a679" stroke="#29170a" strokeWidth="1" />
        </svg>
      );
    case 'stone':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M6 17L4 11L9 5L16 6L20 12L17 18H6Z" fill="#9ca3af" stroke="#1f2937" strokeWidth="1.5" />
          <path d="M9 5L12 11L20 12" stroke="#e5e7eb" strokeWidth="1.2" />
        </svg>
      );
    case 'herb':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12 20V11M12 13C12 8 17 5 20 5C20 9 17 13 12 13ZM12 15C12 10 7 7 4 7C4 11 7 15 12 15Z" fill="#4ade80" stroke="#14532d" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'crystal':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <polygon points="12,2 18,9 15,21 9,21 6,9" fill="#22d3ee" stroke="#083344" strokeWidth="1.5" />
          <polyline points="12,2 12,21" stroke="#a5f3fc" strokeWidth="1.2" />
        </svg>
      );
    case 'food':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="13" r="6.5" fill="#ea580c" stroke="#431407" strokeWidth="1.5" />
          <path d="M12 6.5C12 4.5 14 3.5 16 4" stroke="#65a30d" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'water':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12 3C12 3 6 10.5 6 14.5A6 6 0 0 0 18 14.5C18 10.5 12 3 12 3Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.5" />
          <path d="M9.5 14.5A2.5 2.5 0 0 0 12 17" stroke="#e0f2fe" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'torch':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12 3C14 5.5 15 7.5 12 10C9 7.5 10 5.5 12 3Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" />
          <rect x="10.5" y="10" width="3" height="11" rx="1" fill="#78350f" stroke="#29170a" strokeWidth="1.3" />
        </svg>
      );
    case 'healing_potion':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="10" y="3" width="4" height="3" rx="0.8" fill="#d97706" stroke="#451a03" strokeWidth="1.2" />
          <path d="M9 6H15L18 13C18.5 17 16 20 12 20C8 20 5.5 17 6 13L9 6Z" fill="#ef4444" stroke="#450a0a" strokeWidth="1.5" />
          <path d="M9.5 13H14.5M12 10.5V15.5" stroke="#fecaca" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'survival_kit':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="#365314" stroke="#1a2e05" strokeWidth="1.5" />
          <polygon points="12,6 14.5,12 12,18 9.5,12" fill="#bef264" />
        </svg>
      );
    case 'ancient_key':
    case 'treasure_key':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="8" cy="12" r="4" fill="#fbbf24" stroke="#713f12" strokeWidth="1.5" />
          <path d="M12 12H21M18 12V16M21 12V15" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'ancient_map':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M4 6L9 4L15 6L20 4V18L15 20L9 18L4 20V6Z" fill="#fde68a" stroke="#78350f" strokeWidth="1.5" />
          <path d="M9 4V18M15 6V20" stroke="#b45309" strokeWidth="1.2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <polygon points="12,3 20,10 17,20 7,20 4,10" fill="#34d399" stroke="#064e3b" strokeWidth="1.5" />
        </svg>
      );
  }
};
