// Client-side Sandbox Demo Mode for S3T Mobile (Demo / demo)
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
    name: 'Enterprise Cloud Modernization',
    description:
      'Multi-phase hybrid cloud migration covering landing zone, Kubernetes modernization, and cutover.',
    status: 'active',
    start_date: '2026-06-01',
    end_date: '2027-03-31',
    budget_hours: 1840,
    created_by: DEMO_USER_PROFILE.id,
    created_at: '2026-06-03T09:00:00.000Z',
    updated_at: '2026-06-15T10:30:00.000Z',
    is_template: false,
    is_shared: true,
    share_token: 'demo-cloud-modernization',
    member_ids: [DEMO_USER_PROFILE.id],
  },
  {
    id: 'demo-proj-2',
    org_id: 'demo-org',
    name: 'AI Data Lakehouse & Analytics',
    description:
      'Unified lakehouse ingestion, semantic layer, and executive BI dashboards with governance controls.',
    status: 'draft',
    start_date: '2026-08-01',
    end_date: '2027-01-31',
    budget_hours: 960,
    created_by: DEMO_USER_PROFILE.id,
    created_at: '2026-06-02T09:00:00.000Z',
    updated_at: '2026-06-10T11:00:00.000Z',
    is_template: false,
    is_shared: false,
    share_token: null,
    member_ids: [DEMO_USER_PROFILE.id],
  },
  {
    id: 'demo-proj-3',
    org_id: 'demo-org',
    name: 'Core Banking API & Mobile Refresh',
    description:
      'Tight-margin fixed-price API gateway and mobile refresh experiencing overdue delivery and a blocked security audit.',
    status: 'on_hold',
    start_date: '2026-03-01',
    end_date: '2026-12-15',
    budget_hours: 1420,
    created_by: DEMO_USER_PROFILE.id,
    created_at: '2026-06-01T10:00:00.000Z',
    updated_at: '2026-11-18T14:00:00.000Z',
    is_template: false,
    is_shared: false,
    share_token: null,
    member_ids: [DEMO_USER_PROFILE.id],
  },
  {
    id: 'demo-proj-tpl-1',
    org_id: 'demo-org',
    name: 'Cloud Migration Blueprint (Template)',
    description:
      'Reusable delivery template with standard discovery, migration factory, and hypercare WBS phases.',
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
