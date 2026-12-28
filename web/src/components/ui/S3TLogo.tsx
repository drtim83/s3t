import { useId } from 'react';
import { cn } from '../../lib/utils';

type LogoSize = 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<LogoSize, string> = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
};

/**
 * S3T Architectural 3-Tier Prism Mark
 * Three stacked isometric planes represent the 3 S's (Solutioning, Sizing, Scoping)
 * anchored by a central precision axis (T pillar) inside an indigo/violet squircle.
 */
export function S3TLogoMark({
  size = 'md',
  className,
}: {
  size?: LogoSize;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `s3t-grad-${uid}`;
  const glossId = `s3t-gloss-${uid}`;

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="S3T logo"
      className={cn(SIZE_CLASSES[size], 'shrink-0 drop-shadow-sm', className)}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="52%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
        <linearGradient id={glossId} x1="20" y1="1" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>

      {/* Squircle emblem base */}
      <rect x="1" y="1" width="38" height="38" rx="10" fill={`url(#${gradId})`} />
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="9.5"
        stroke="rgba(255,255,255,0.24)"
        strokeWidth="1"
      />
      <rect x="1" y="1" width="38" height="19" rx="10" fill={`url(#${glossId})`} />

      {/* Central precision axis (T pillar) */}
      <path
        d="M20 20 V32"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Tier 1 — Solutioning (solid top prism face) */}
      <path
        d="M20 8.5 L30.5 14.25 L20 20 L9.5 14.25 Z"
        fill="#FFFFFF"
      />

      {/* Tier 2 — Sizing */}
      <path
        d="M9.5 20.25 L20 26 L30.5 20.25"
        stroke="#FFFFFF"
        strokeOpacity="0.88"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Tier 3 — Scoping */}
      <path
        d="M9.5 26.25 L20 32 L30.5 26.25"
        stroke="#C7D2FE"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function S3TLogo({
  size = 'md',
  showSubtitle = true,
  className,
}: {
  size?: LogoSize;
  showSubtitle?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <S3TLogoMark size={size} />
      <div className="min-w-0">
        <div className={cn('text-foreground font-bold leading-tight', size === 'sm' ? 'text-sm' : 'text-lg')}>
          S3T
        </div>
        {showSubtitle && (
          <div className={cn('text-muted-foreground leading-snug', size === 'sm' ? 'text-[10px]' : 'text-xs')}>
            Solutioning, Sizing and Scoping Tool
          </div>
        )}
      </div>
    </div>
  );
}
