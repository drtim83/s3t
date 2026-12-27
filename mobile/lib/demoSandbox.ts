// Client-side Sandbox Demo Mode for S3T Mobile (demo / demo)
import type { Profile, Project } from './database.types';

export const DEMO_EMAIL = 'demo@s3t-demo.com';
const DEMO_SEED_TIME = '2026-06-01T08:00:00.000Z';

export function isDemoCredentials(identifier: string, password: string): boolean {
  const id = identifier.trim().toLowerCase();
  const pw = password.trim().toLowerCase();
  return (id === 'demo' || id === DEMO_EMAIL) && pw === 'demo';
}

export const DEMO_USER_PROFILE: Profile = {
  id: 'demo-user',
  org_id: 'demo-org',
  email: DEMO_EMAIL,
  full_name: 'Demo User',
  avatar_url: null,
  job_title: 'Solution Architect',
  created_at: DEMO_SEED_TIME,
  updated_at: DEMO_SEED_TIME,
};

export const DEMO_PROJECTS: Project[] = [
  {
    id: 'demo-proj-1',
    org_id: 'demo-org',
    name: 'Enterprise Data Migration Delivery (3-Year Program)',
    description:
      '36-month multi-wave enterprise data migration covering source profiling, cloud landing zone, CDC migration factory, core ledger/ERP cutover, and legacy decommissioning.',
    status: 'active',
    start_date: '2026-07-01',
    end_date: '2029-06-30',
    budget_hours: 35792,
    created_by: DEMO_USER_PROFILE.id,
    created_at: '2026-06-05T09:00:00.000Z',
    updated_at: '2026-06-18T10:30:00.000Z',
    is_template: false,
    is_shared: true,
    share_token: 'demo-data-migration-3yr',
    member_ids: [DEMO_USER_PROFILE.id],
  },
  {
    id: 'demo-proj-2',
    org_id: 'demo-org',
    name: 'Enterprise ML Platform & Predictive Suite (12 Months)',
    description:
      '12-month T&M machine learning engagement delivering a governed feature store, churn/ARPU/propensity models, MLOps CI/CD, shadow rollout, and automated drift retraining.',
    status: 'active',
    start_date: '2026-07-01',
    end_date: '2027-06-30',
    budget_hours: 6544,
    created_by: DEMO_USER_PROFILE.id,
    created_at: '2026-06-04T09:00:00.000Z',
    updated_at: '2026-06-15T11:00:00.000Z',
    is_template: false,
    is_shared: false,
    share_token: null,
    member_ids: [DEMO_USER_PROFILE.id],
  },
  {
    id: 'demo-proj-3',
    org_id: 'demo-org',
    name: 'Generative AI Enterprise Pilot (3 Months)',
    description:
      '3-month fixed-price enterprise GenAI RAG pilot covering use-case scoping, guardrails, automated hallucination evaluation, red-teaming, executive pilot readout, and production business case.',
    status: 'active',
    start_date: '2026-07-01',
    end_date: '2026-09-30',
    budget_hours: 1600,
    created_by: DEMO_USER_PROFILE.id,
    created_at: '2026-06-03T09:00:00.000Z',
    updated_at: '2026-06-12T09:30:00.000Z',
    is_template: false,
    is_shared: false,
    share_token: null,
    member_ids: [DEMO_USER_PROFILE.id],
  },
  {
    id: 'demo-proj-4',
    org_id: 'demo-org',
    name: 'Enterprise Data Governance & AI Compliance Program (18 Months)',
    description:
      'Recommended foundation program: 18-month data governance, automated catalog/lineage, golden-record MDM, and PDPA / BNM RMiT / AI governance compliance readiness.',
    status: 'draft',
    start_date: '2026-09-01',
    end_date: '2028-02-29',
    budget_hours: 10352,
    created_by: DEMO_USER_PROFILE.id,
    created_at: '2026-06-02T09:00:00.000Z',
    updated_at: '2026-06-10T10:00:00.000Z',
    is_template: false,
    is_shared: false,
    share_token: null,
    member_ids: [DEMO_USER_PROFILE.id],
  },
  {
    id: 'demo-proj-5',
    org_id: 'demo-org',
    name: 'Agentic AI Operations & Workflow Automation Rollout (9 Months)',
    description:
      'Recommended stress-test deal: 9-month capped T&M multi-agent workflow rollout with MCP tool connectors, human-in-the-loop escalations, safety red-teaming, and token FinOps.',
    status: 'on_hold',
    start_date: '2026-10-01',
    end_date: '2027-06-30',
    budget_hours: 5088,
    created_by: DEMO_USER_PROFILE.id,
    created_at: '2026-06-01T10:00:00.000Z',
    updated_at: '2026-06-09T14:00:00.000Z',
    is_template: false,
    is_shared: false,
    share_token: null,
    member_ids: [DEMO_USER_PROFILE.id],
  },
  {
    id: 'demo-proj-tpl-1',
    org_id: 'demo-org',
    name: 'Enterprise AI & Data Delivery Blueprint (Template)',
    description:
      'Reusable delivery template with standard discovery, platform foundations, wave delivery, and hypercare WBS phases.',
    status: 'active',
    start_date: '2026-07-01',
    end_date: '2026-12-31',
    budget_hours: 1200,
    created_by: DEMO_USER_PROFILE.id,
    created_at: '2026-06-01T08:00:00.000Z',
    updated_at: '2026-06-01T08:00:00.000Z',
    is_template: true,
    is_shared: false,
    share_token: null,
    member_ids: [DEMO_USER_PROFILE.id],
  },
];
