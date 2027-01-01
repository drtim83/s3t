import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, FileText, Mail } from 'lucide-react';
import { S3TLogo } from '../components/ui/S3TLogo';
import { SUPPORT_EMAIL, SUPPORT_SLA } from '../lib/support';

const EFFECTIVE_DATE = '1 January 2027';

function LegalShell({
  title,
  subtitle,
  active,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  active: 'terms' | 'privacy';
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();

  function handleBack() {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/auth/login');
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur">
        <div className="max-w-4xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link to="/auth/login" className="shrink-0">
              <S3TLogo size="sm" />
            </Link>
            <div className="h-5 w-px bg-border hidden sm:block" />
            <nav className="flex items-center gap-3 text-xs font-medium">
              <Link
                to="/terms"
                className={
                  active === 'terms'
                    ? 'text-brand-600 dark:text-brand-400 underline underline-offset-4'
                    : 'text-muted-foreground hover:text-foreground transition-colors'
                }
              >
                Terms of Service
              </Link>
              <Link
                to="/privacy"
                className={
                  active === 'privacy'
                    ? 'text-brand-600 dark:text-brand-400 underline underline-offset-4'
                    : 'text-muted-foreground hover:text-foreground transition-colors'
                }
              >
                Privacy Policy
              </Link>
            </nav>
          </div>
          <button
            type="button"
            onClick={handleBack}
            className="btn-secondary btn-sm text-xs inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10 space-y-8">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-2xl bg-brand-600/15 border border-brand-500/30 flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
            <p className="text-xs text-muted-foreground mt-2">
              Effective Date: <strong className="text-foreground">{EFFECTIVE_DATE}</strong>
            </p>
          </div>
        </div>

        <div className="card p-6 sm:p-8 space-y-7 text-sm leading-relaxed text-muted-foreground">
          {children}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-4 pt-2 pb-8 text-xs text-muted-foreground border-t border-border">
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            <span>Questions? Contact </span>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="text-brand-600 dark:text-brand-400 hover:underline font-medium"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link>
            <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
            <Link to="/auth/login" className="hover:text-foreground transition-colors">Sign in</Link>
          </div>
        </footer>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function TermsPage() {
  return (
    <LegalShell
      title="Terms of Service"
      subtitle="Commercial terms governing use of S3T — Solutioning, Sizing and Scoping Tool."
      active="terms"
      icon={<FileText className="w-5 h-5 text-brand-600 dark:text-brand-400" />}
    >
      <Section title="1. Service Overview">
        <p>
          S3T (&ldquo;Solutioning, Sizing and Scoping Tool&rdquo;), operated by Dr Timothy Tok (&ldquo;S3T&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;), is a cloud-based pre-sales sizing, Work Breakdown Structure (WBS), commercial pricing, compliance matrix, and solution architecture platform. By accessing or using S3T, you agree to these Terms of Service.
        </p>
      </Section>

      <Section title="2. Demo Sandbox vs. Paid Accounts">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className="text-foreground">Demo Sandbox:</strong> Available as a local browser preview (<code className="text-xs px-1 py-0.5 rounded bg-secondary text-foreground">demo / demo</code>) using simulated data stored strictly in your browser. It is provided for evaluation only with zero cloud persistence.
          </li>
          <li>
            <strong className="text-foreground">Paid Plans:</strong> Access to cloud-synced workspaces requires an active subscription billed monthly via Stripe: <strong className="text-foreground">Basic ($29.99/mo + BYOK)</strong> and <strong className="text-foreground">Pro ($69.99/mo + 1,500 managed AI credits/mo + Enterprise Suite)</strong>. There is no hidden free trial period; the Demo Sandbox and narrated walkthrough videos serve as the preview.
          </li>
          <li>
            <strong className="text-foreground">Taxes &amp; Renewals:</strong> Applicable taxes (including 8% Malaysian Service Tax / SST where required) are calculated at checkout. Subscriptions renew monthly until cancelled. You may update payment methods, view invoices, or cancel anytime through the Stripe Customer Portal on <code className="text-xs px-1 py-0.5 rounded bg-secondary text-foreground">/billing</code>.
          </li>
          <li>
            <strong className="text-foreground">Account Responsibility:</strong> You are responsible for maintaining the confidentiality of your login credentials and all activity inside your workspace.
          </li>
        </ul>
      </Section>

      <Section title="3. Customer Ownership &amp; Confidentiality">
        <p>
          You retain <strong className="text-foreground">full ownership and intellectual property rights</strong> over all data you upload or create in S3T, including client RFPs, RFP responses, SOWs, Bills of Quantities (BoQs), WBS trees, rate cards, pricing models, compliance matrices, and solution architecture diagrams. You grant us only the limited technical license needed to host, sync, export, and process your data to deliver the service.
        </p>
      </Section>

      <Section title="4. Bring Your Own AI Key (BYOK)">
        <p>
          On eligible plans, you may supply your own Google Gemini or OpenAI API key. You remain solely responsible for all usage charges, rate limits, and compliance with your chosen AI provider&apos;s terms. S3T keeps your BYOK key strictly in your browser, forwards it in memory over HTTPS to complete your requested call, and never stores or logs it on S3T servers.
        </p>
      </Section>

      <Section title="5. AI Output Disclaimer">
        <p>
          AI-generated WBS items, RAID entries, milestone schedules, compliance draft responses, and architecture diagrams are <strong className="text-foreground">advisory drafts only</strong>. Because tender submissions and commercial proposals carry financial and contractual consequences, you must independently review and verify all pricing math, margin calculations, mandatory compliance statements, technical claims, and exported deliverables before submitting them to any client or procurement authority.
        </p>
      </Section>

      <Section title="6. Acceptable Use">
        <p>You agree not to:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Attempt to bypass authentication, tenant isolation, billing gates, or rate limits.</li>
          <li>Upload malicious executables, scripts, or content that violates applicable law or third-party confidentiality obligations you do not hold rights to process.</li>
          <li>Use automated scraping, abuse, or SSRF/proxy techniques against S3T API endpoints.</li>
          <li>Resell or redistribute S3T accounts without prior written authorization.</li>
        </ul>
      </Section>

      <Section title="7. Availability &amp; Limitation of Liability">
        <p>
          S3T is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. While we aim for high reliability and daily-grade cloud durability, we do not warrant uninterrupted or error-free operation. To the maximum extent permitted by law, S3T&apos;s aggregate liability arising out of or relating to the service is limited to the total subscription fees paid by you in the twelve (12) months preceding the claim, and we are not liable for indirect, incidental, consequential, or lost-profit damages (including tender losses).
        </p>
      </Section>

      <Section title="8. Changes, Governing Law &amp; Contact">
        <p>
          We may update these Terms as features evolve and will update the Effective Date above. These Terms are governed by the laws of <strong className="text-foreground">Malaysia</strong>, and disputes fall under the non-exclusive jurisdiction of the courts of Malaysia.
        </p>
        <p>
          For questions regarding these Terms, email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-brand-600 dark:text-brand-400 hover:underline font-medium">
            {SUPPORT_EMAIL}
          </a>{' '}
          ({SUPPORT_SLA}).
        </p>
      </Section>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      subtitle="How S3T handles your personal and commercial tender data under Malaysia's PDPA 2010."
      active="privacy"
      icon={<ShieldCheck className="w-5 h-5 text-brand-600 dark:text-brand-400" />}
    >
      <Section title="1. PDPA 2010 Commitment">
        <p>
          S3T respects your privacy and processes personal data in accordance with the <strong className="text-foreground">Malaysian Personal Data Protection Act 2010 (PDPA)</strong>. This Privacy Policy explains what information we collect, why we collect it, where it is stored, and how you can exercise your access, correction, and deletion rights.
        </p>
      </Section>

      <Section title="2. Data We Collect &amp; Where It Is Stored">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className="text-foreground">Account Identity (Firebase Auth):</strong> Your email address, display name, job title, and authentication identifiers used to sign you in and secure your workspace.
          </li>
          <li>
            <strong className="text-foreground">Workspace &amp; Commercial Sizing Data (Cloud Firestore):</strong> Projects, WBS elements, rate cards, effort matrices, procurement lines, milestones, RAID items, compliance matrices, architecture diagrams, approval logs, and discussions. Each signed-in user is isolated in their own personal workspace tenant (<code className="text-xs px-1 py-0.5 rounded bg-secondary text-foreground">org-&#123;uid&#125;</code>) enforced by Firestore security rules.
          </li>
          <li>
            <strong className="text-foreground">Uploaded Documents &amp; Attachments (IndexedDB &amp; Netlify Blobs):</strong> Files you attach in the RFP Vault or Procurement module are cached locally in your browser&apos;s IndexedDB (up to 25 MB). For signed-in accounts, files up to 5 MB are also synced privately to user-scoped Netlify Blobs storage in <code className="text-xs px-1 py-0.5 rounded bg-secondary text-foreground">ap-southeast-1</code> (Singapore), gated by Firebase token authentication.
          </li>
          <li>
            <strong className="text-foreground">Billing Metadata (Stripe):</strong> Subscription plan status, Stripe customer ID, invoice history, and AI credit usage counters. <strong className="text-foreground">S3T never receives or stores full credit card numbers.</strong>
          </li>
          <li>
            <strong className="text-foreground">Operational Diagnostics:</strong> Optional anonymized web analytics (Google Analytics 4, only when configured) and standard server request metadata required for security and error triage.
          </li>
        </ul>
      </Section>

      <Section title="3. BYOK Zero-Storage Policy">
        <p>
          If you configure a Bring-Your-Own-Key (BYOK) API key for Google Gemini or OpenAI, the key is stored <strong className="text-foreground">exclusively inside your browser</strong> (session storage by default, or local storage only if you opt to remember it on your device). On each AI request, it is transmitted over HTTPS inside the request header (<code className="text-xs px-1 py-0.5 rounded bg-secondary text-foreground">X-User-AI-Key</code>), used transiently in memory to call your provider, and <strong className="text-foreground">never persisted or logged</strong> on S3T servers or in Cloud Firestore.
        </p>
      </Section>

      <Section title="4. AI Sub-Processors &amp; Data Use">
        <p>
          Document text is sent to <strong className="text-foreground">Google Gemini</strong> or <strong className="text-foreground">OpenAI</strong> <strong className="text-foreground">only when you explicitly click</strong> an AI action (Parse Document, AI Auto-Draft Compliance, or Generate Architecture). We do not sell your data, do not share your tenders with other customers, and do not use customer documents to train S3T models.
        </p>
      </Section>

      <Section title="5. Demo Sandbox Isolation">
        <p>
          When using the Demo Sandbox (<code className="text-xs px-1 py-0.5 rounded bg-secondary text-foreground">demo / demo</code>), all sample and edited data resides strictly inside your browser&apos;s <code className="text-xs px-1 py-0.5 rounded bg-secondary text-foreground">localStorage</code> and <code className="text-xs px-1 py-0.5 rounded bg-secondary text-foreground">IndexedDB</code>. Zero data is transmitted to Cloud Firestore, Netlify Blobs, or workflow notification endpoints.
        </p>
      </Section>

      <Section title="6. Retention, Deletion &amp; Your PDPA Rights">
        <p>
          We retain account and workspace data for as long as your account remains active or as required by applicable accounting and tax laws (for billing records). Deleting a project removes its Firestore engagement subcollections and associated cloud-synced attachments.
        </p>
        <p>
          Under the Malaysian PDPA 2010, you have the right to request access to, correction of, or deletion of your personal data, or to withdraw consent for optional processing. To exercise these rights, email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-brand-600 dark:text-brand-400 hover:underline font-medium">
            {SUPPORT_EMAIL}
          </a>{' '}
          with your registered account email. We target a response within {SUPPORT_SLA}.
        </p>
      </Section>
    </LegalShell>
  );
}
