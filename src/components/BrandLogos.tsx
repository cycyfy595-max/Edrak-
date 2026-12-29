import React from 'react';

interface EdrakLogoProps {
  compact?: boolean;
  className?: string;
  titleEn?: string;
  titleAr?: string;
}

/**
 * EDRAK | إدراك official glowing open-book emblem matching the approved reference images.
 */
export function EDRAKLogo({ compact = false, className = '', titleEn, titleAr }: EdrakLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none shrink-0 ${className}`}>
      <svg
        width={compact ? 36 : 44}
        height={compact ? 28 : 34}
        viewBox="0 0 64 46"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="drop-shadow-[0_0_12px_rgba(20,241,198,0.55)] shrink-0"
      >
        <defs>
          <linearGradient id="edrakBookGrad" x1="0" y1="0" x2="64" y2="46" gradientUnits="userSpaceOnUse">
            <stop stopColor="#5eead4" />
            <stop offset="0.5" stopColor="#14f1c6" />
            <stop offset="1" stopColor="#059669" />
          </linearGradient>
        </defs>
        {/* Outer open cover */}
        <path
          d="M4 34C13 31 23 32 32 39C41 32 51 31 60 34V16C51 13 41 14 32 21C23 14 13 13 4 16V34Z"
          stroke="url(#edrakBookGrad)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="rgba(20,241,198,0.12)"
        />
        {/* Inner glowing fanned pages */}
        <path
          d="M32 39V21M32 21C25 11 16 7 8 10M32 21C39 11 48 7 56 10M32 26C24 19 16 17 8 19M32 26C40 19 48 17 56 19M32 32C24 26 16 24 8 26M32 32C40 26 48 24 56 26"
          stroke="url(#edrakBookGrad)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Center radiant apex */}
        <path
          d="M27 9L32 3L37 9"
          stroke="#5eead4"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex flex-col leading-none">
        <span className="font-[Outfit] font-bold tracking-[0.14em] text-slate-900 dark:text-white text-base whitespace-nowrap">
          {titleEn || 'EDRAK'}
        </span>
        {!compact && (
          <span className="text-xs font-semibold text-emerald-600 dark:text-[#14f1c6] tracking-wide whitespace-nowrap">
            {titleAr || 'إدراك'}
          </span>
        )}
      </div>
    </div>
  );
}

interface AtharLogoProps {
  size?: number;
  state?: 'idle' | 'listening' | 'thinking' | 'speaking';
  showLabel?: boolean;
  className?: string;
}

/**
 * ATHAR | أثَر official circular light-wave emblem with glowing dot (no robot icon replacement).
 */
export function ATHARLogo({
  size = 64,
  state = 'idle',
  showLabel = false,
  className = '',
}: AtharLogoProps) {
  const active = state !== 'idle';
  return (
    <div className={`inline-flex flex-col items-center justify-center select-none ${className}`}>
      <div
        className={`relative rounded-full flex items-center justify-center ${active ? 'athar-ring-anim' : ''}`}
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="ATHAR | أثَر"
          className="drop-shadow-[0_0_20px_rgba(20,241,198,0.45)]"
        >
          <defs>
            <radialGradient id="atharCore" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#082422" />
              <stop offset="72%" stopColor="#040c0f" />
              <stop offset="100%" stopColor="#061918" />
            </radialGradient>
            <linearGradient id="atharRing" x1="12" y1="12" x2="108" y2="108" gradientUnits="userSpaceOnUse">
              <stop stopColor="#22d3ee" />
              <stop offset="0.55" stopColor="#14f1c6" />
              <stop offset="1" stopColor="#10b981" />
            </linearGradient>
            <linearGradient id="atharWave" x1="18" y1="78" x2="104" y2="44" gradientUnits="userSpaceOnUse">
              <stop stopColor="#10b981" stopOpacity="0.2" />
              <stop offset="0.5" stopColor="#14f1c6" />
              <stop offset="1" stopColor="#5eead4" />
            </linearGradient>
          </defs>
          {/* Outer subtle aura */}
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="url(#atharCore)"
            stroke="url(#atharRing)"
            strokeWidth={state === 'speaking' ? '3.5' : '2.6'}
          />
          {/* Sweeping luminous curved line inside circle */}
          <path
            d="M12 76C34 72 52 54 106 46"
            stroke="url(#atharWave)"
            strokeWidth={state === 'listening' ? '4.2' : '3.2'}
            strokeLinecap="round"
          />
          <path
            d="M18 79C40 74 60 58 100 50"
            stroke="#14f1c6"
            strokeOpacity="0.28"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {/* Signature glowing dot on lower-right rim */}
          <circle cx="96" cy="96" r="8" fill="#14f1c6" />
          <circle cx="96" cy="96" r="13" fill="#14f1c6" fillOpacity="0.22" />
        </svg>
      </div>
      {showLabel && (
        <div className="mt-2 text-center leading-tight">
          <div className="text-lg font-bold text-slate-900 dark:text-white tracking-wider">أثَــــر</div>
          <div className="text-[11px] font-[Outfit] font-semibold tracking-[0.28em] text-emerald-600 dark:text-[#5eead4]">
            ATHAR
          </div>
        </div>
      )}
    </div>
  );
}
