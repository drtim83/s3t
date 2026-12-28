import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Sparkles } from 'lucide-react';
import { useEntitlement } from '../../hooks/useEntitlement';
import { PageLoader } from '../ui/Spinner';

const FEATURE_COPY = {
  enterprise: {
    title: 'Enterprise suite is part of S3T Pro',
    body: 'Portfolio & Capacity Heatmap, Margin-Floor Governance with audit trail, Pricing Version Snapshots & BAFO Diff, and Client Share Links are included with the Pro plan.',
  },
} as const;

export function FeatureGate({
  feature,
  children,
  compact = false,
}: {
  feature: keyof typeof FEATURE_COPY;
  children: ReactNode;
  /** Smaller inline card for gating a section rather than a whole page. */
  compact?: boolean;
}) {
  const { gated, isPro, ready } = useEntitlement();
  if (!ready) return compact ? null : <PageLoader />;
  if (!gated || isPro) return <>{children}</>;

  const copy = FEATURE_COPY[feature];
  return (
    <div className={`card flex flex-col items-center text-center border border-brand-500/30 bg-brand-500/5 ${compact ? 'p-6 gap-3' : 'p-12 gap-4 max-w-2xl mx-auto mt-10'}`}>
      <div className="w-10 h-10 rounded-xl bg-brand-600/20 flex items-center justify-center">
        <Lock className="w-5 h-5 text-brand-400" />
      </div>
      <h2 className="text-base font-bold text-foreground">{copy.title}</h2>
      <p className="text-sm text-muted-foreground max-w-lg leading-relaxed">{copy.body}</p>
      <Link to="/billing" className="btn-primary inline-flex items-center gap-1.5">
        <Sparkles className="w-4 h-4" />
        Upgrade to Pro
      </Link>
    </div>
  );
}
