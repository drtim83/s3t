// S3T — Support Email & Pre-Filled Bug Report Helpers
export const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'support@s3t.app';

export const SUPPORT_SLA = '1 business day (Mon–Fri, 9:00 AM – 6:00 PM MYT / UTC+8)';

export interface SupportContext {
  route?: string;
  projectName?: string | null;
  userEmail?: string | null;
  isDemoMode?: boolean;
}

export function buildBugReportTemplate(ctx: SupportContext = {}): string {
  const route =
    ctx.route || (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/');
  const viewport =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';

  return [
    'S3T Bug Report',
    '==============',
    `App Version: S3T v1.0`,
    `Mode: ${ctx.isDemoMode ? 'Demo Sandbox' : 'Signed-in Account'}`,
    `Account Email: ${ctx.userEmail || 'N/A'}`,
    `Active Project: ${ctx.projectName || 'None'}`,
    `Page Route: ${route}`,
    `Viewport: ${viewport}`,
    `Browser: ${ua}`,
    '',
    '1. What happened?',
    '[Describe the issue clearly]',
    '',
    '2. What did you expect to happen?',
    '[Describe the expected behavior]',
    '',
    '3. Steps to reproduce:',
    '1) ',
    '2) ',
    '3) ',
    '',
    '4. Screenshot / error message (if any):',
    '[Attach screenshot or paste error text]',
  ].join('\n');
}

export function buildSupportMailto(
  kind: 'question' | 'bug' | 'billing',
  ctx: SupportContext = {}
): string {
  const subjectMap: Record<'question' | 'bug' | 'billing', string> = {
    question: '[S3T Question] Help with workspace or sizing',
    bug: '[S3T Bug Report] Issue in app',
    billing: '[S3T Billing] Plan, invoice, or account help',
  };

  const bodyMap: Record<'question' | 'bug' | 'billing', string> = {
    question: [
      'Hi S3T Support,',
      '',
      `Question about module: [e.g. Effort Plan / Compliance Matrix / Architecture]`,
      `Active Project: ${ctx.projectName || 'None'}`,
      `Account Email: ${ctx.userEmail || 'N/A'}`,
      '',
      '[Describe your question here]',
    ].join('\n'),
    bug: buildBugReportTemplate(ctx),
    billing: [
      'Hi S3T Billing Support,',
      '',
      `Account Email: ${ctx.userEmail || 'N/A'}`,
      `Plan / Request: [e.g. Basic / Pro / Invoice / Cancellation]`,
      '',
      '[Describe how we can help]',
    ].join('\n'),
  };

  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subjectMap[kind])}&body=${encodeURIComponent(bodyMap[kind])}`;
}
