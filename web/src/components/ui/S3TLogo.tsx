import { useId } from 'react';
import { cn } from '../../lib/utils';

type LogoSize = 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<LogoSize, string> = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
};

/**
 * S3T Precision Scope & Sizing Monogram
 * Original typographic "S3T" mark framed by corner scoping brackets and a
 * 3-tick sizing scale rule inside the signature indigo/violet squircle.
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

      {/* Corner scoping brackets */}
      <path
        d="M6.5 10.5 V6.5 H10.5 M29.5 6.5 H33.5 V10.5 M6.5 29.5 V33.5 H10.5 M29.5 33.5 H33.5 V29.5"
        stroke="rgba(255,255,255,0.32)"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* S */}
      <path
        d="M14.5 13.3 C14.1 12.1 12.9 11.5 11.5 11.5 C9.8 11.5 8.7 12.5 8.7 13.9 C8.7 15.4 9.9 16.2 11.6 16.7 L12.3 16.9 C13.9 17.4 14.8 18.2 14.8 19.7 C14.8 21.4 13.5 22.5 11.6 22.5 C10.0 22.5 8.8 21.8 8.4 20.6"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 3 */}
      <path
        d="M17.6 13.0 C18.1 12.0 19.2 11.5 20.4 11.5 C22.0 11.5 23.1 12.4 23.1 13.9 C23.1 15.2 22.2 16.2 20.7 16.6 H19.5 M20.7 16.6 C22.4 17.0 23.4 18.0 23.4 19.6 C23.4 21.3 22.1 22.5 20.2 22.5 C18.9 22.5 17.8 21.9 17.3 20.9"
        stroke="#E0E7FF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* T */}
      <path
        d="M25.6 11.7 H31.8 M28.7 11.7 V22.4"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 3-tick sizing scale rule */}
      <path
        d="M10 28 H30 M12 26.6 V29.4 M20 26.1 V29.9 M28 26.6 V29.4"
        stroke="#C7D2FE"
        strokeWidth="1.6"
        strokeLinecap="round"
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
