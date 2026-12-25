// Client-side Sandbox Demo Mode for S3T (Demo / demo)
// Persists entirely in localStorage — never reads or modifies Cloud Firestore.
import type {
  Discussion,
  Profile,
  Project,
  ProjectRole,
  SharedProject,
  SharedWBSElement,
  WBSElement,
} from './database.types';
import { useEngagementStore } from '../store/engagementStore';

export const DEMO_USERNAME = 'Demo';
export const DEMO_PASSWORD = 'demo';
export const DEMO_EMAIL = 'demo@s3t-demo.com';

const SANDBOX_STORAGE_KEY = 's3t-demo-sandbox-v1';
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

const DEMO_PM_PROFILE: Profile = {
  id: 'demo-pm',
  org_id: 'demo-org',
  email: 'alex.rivera@s3t-demo.com',
  full_name: 'Alex Rivera',
  avatar_url: null,
  job_title: 'Delivery PM',
  created_at: DEMO_SEED_TIME,
  updated_at: DEMO_SEED_TIME,
};

const DEMO_CONTRIB_PROFILE: Profile = {
  id: 'demo-contrib',
  org_id: 'demo-org',
  email: 'priya.nair@s3t-demo.com',
  full_name: 'Priya Nair',
  avatar_url: null,
  job_title: 'Cloud Engineer',
  created_at: DEMO_SEED_TIME,
  updated_at: DEMO_SEED_TIME,
};

export interface DemoProjectMember {
  user_id: string;
  role: ProjectRole;
  profiles: {
    full_name: string | null;
    job_title: string | null;
    avatar_url: string | null;
  } | null;
  auth_email?: string;
}

interface SandboxData {
  profiles: Record<string, Profile>;
  projects: Project[];
  wbs_elements: WBSElement[];
  discussions: Discussion[];
  members: Record<string, DemoProjectMember[]>;
}

function makeSeedData(): SandboxData {
  const projects: Project[] = [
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
      member_ids: [DEMO_USER_PROFILE.id, DEMO_PM_PROFILE.id, DEMO_CONTRIB_PROFILE.id],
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
      member_ids: [DEMO_USER_PROFILE.id, DEMO_PM_PROFILE.id, DEMO_CONTRIB_PROFILE.id],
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
      member_ids: [DEMO_USER_PROFILE.id, DEMO_PM_PROFILE.id, DEMO_CONTRIB_PROFILE.id],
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

  const wbs_elements: WBSElement[] = [
    // Project 1 — Enterprise Cloud Modernization (9 hierarchical elements, 3 phases)
    {
      id: 'demo-wbs-100',
      project_id: 'demo-proj-1',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'Discovery & Architecture',
      description: 'Current-state assessment, cloud landing zone design, and security sign-off.',
      status: 'completed',
      phase: 'Discovery',
      effort_hours: 320,
      effort_days: 40,
      start_date: '2026-06-01',
      end_date: '2026-07-31',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 10,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-110',
      project_id: 'demo-proj-1',
      parent_id: 'demo-wbs-100',
      wbs_code: '1.1',
      level: 2,
      name: 'Workload Inventory & Dependency Mapping',
      description: 'Catalog 45 legacy applications, databases, and integration interfaces.',
      status: 'completed',
      phase: 'Discovery',
      effort_hours: 160,
      effort_days: 20,
      start_date: '2026-06-01',
      end_date: '2026-06-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 20,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-120',
      project_id: 'demo-proj-1',
      parent_id: 'demo-wbs-100',
      wbs_code: '1.2',
      level: 2,
      name: 'Target Landing Zone & Security Design',
      description: 'Define network topology, IAM guardrails, FinOps tagging, and DR posture.',
      status: 'completed',
      phase: 'Discovery',
      effort_hours: 160,
      effort_days: 20,
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 30,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-200',
      project_id: 'demo-proj-1',
      parent_id: null,
      wbs_code: '2.0',
      level: 1,
      name: 'Platform Build & Migration',
      description: 'Provision IaC foundations, migrate core workloads, and validate performance.',
      status: 'in_progress',
      phase: 'Build',
      effort_hours: 1120,
      effort_days: 140,
      start_date: '2026-08-01',
      end_date: '2027-01-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 40,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-210',
      project_id: 'demo-proj-1',
      parent_id: 'demo-wbs-200',
      wbs_code: '2.1',
      level: 2,
      name: 'Terraform Foundations & CI/CD Pipelines',
      description: 'Automate VPC, Kubernetes clusters, secrets management, and GitOps deployment.',
      status: 'completed',
      phase: 'Build',
      effort_hours: 320,
      effort_days: 40,
      start_date: '2026-08-01',
      end_date: '2026-09-30',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 50,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-220',
      project_id: 'demo-proj-1',
      parent_id: 'demo-wbs-200',
      wbs_code: '2.2',
      level: 2,
      name: 'Wave 1 & Wave 2 Application Migration',
      description: 'Re-platform API services, batch workers, and relational databases with dual-run testing.',
      status: 'in_progress',
      phase: 'Build',
      effort_hours: 520,
      effort_days: 65,
      start_date: '2026-10-01',
      end_date: '2026-12-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 60,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-230',
      project_id: 'demo-proj-1',
      parent_id: 'demo-wbs-200',
      wbs_code: '2.3',
      level: 2,
      name: 'Observability, Load & Security Testing',
      description: 'Configure SLO dashboards, penetration testing, and failover chaos drills.',
      status: 'in_progress',
      phase: 'Build',
      effort_hours: 280,
      effort_days: 35,
      start_date: '2026-12-01',
      end_date: '2027-01-31',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 70,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-300',
      project_id: 'demo-proj-1',
      parent_id: null,
      wbs_code: '3.0',
      level: 1,
      name: 'Cutover & Handover',
      description: 'Production DNS cutover, hypercare stabilization, and operations runbook transfer.',
      status: 'not_started',
      phase: 'Cutover',
      effort_hours: 400,
      effort_days: 50,
      start_date: '2027-02-01',
      end_date: '2027-03-31',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 80,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-310',
      project_id: 'demo-proj-1',
      parent_id: 'demo-wbs-300',
      wbs_code: '3.1',
      level: 2,
      name: 'Go-Live Cutover & 4-Week Hypercare',
      description: 'Execute cutover runbook, monitor SLAs, train client SRE team, and close out.',
      status: 'not_started',
      phase: 'Cutover',
      effort_hours: 400,
      effort_days: 50,
      start_date: '2027-02-01',
      end_date: '2027-03-31',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 90,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },

    // Project 2 — AI Data Lakehouse & Analytics (4 elements)
    {
      id: 'demo-wbs-p2-1',
      project_id: 'demo-proj-2',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'Data Architecture & Governance',
      description: 'Medallion architecture blueprint, data catalog, and lineage policies.',
      status: 'in_progress',
      phase: 'Discovery',
      effort_hours: 200,
      effort_days: 25,
      start_date: '2026-08-01',
      end_date: '2026-09-15',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 10,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-2',
      project_id: 'demo-proj-2',
      parent_id: null,
      wbs_code: '2.0',
      level: 1,
      name: 'Ingestion Pipelines & Lakehouse Storage',
      description: 'CDC and batch ingestion across ERP, CRM, and operational databases.',
      status: 'not_started',
      phase: 'Build',
      effort_hours: 360,
      effort_days: 45,
      start_date: '2026-09-16',
      end_date: '2026-11-30',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 20,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-3',
      project_id: 'demo-proj-2',
      parent_id: 'demo-wbs-p2-2',
      wbs_code: '2.1',
      level: 2,
      name: 'Semantic Layer & Feature Store',
      description: 'Curated gold tables, KPI metrics layer, and ML feature definitions.',
      status: 'not_started',
      phase: 'Build',
      effort_hours: 220,
      effort_days: 27.5,
      start_date: '2026-11-01',
      end_date: '2026-12-20',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 30,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-4',
      project_id: 'demo-proj-2',
      parent_id: null,
      wbs_code: '3.0',
      level: 1,
      name: 'Executive BI & UAT Enablement',
      description: 'Self-service dashboards, role-based access tests, and user training workshops.',
      status: 'not_started',
      phase: 'Enablement',
      effort_hours: 180,
      effort_days: 22.5,
      start_date: '2026-12-21',
      end_date: '2027-01-31',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 40,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },

    // Project 3 — Core Banking API & Mobile Refresh (5 elements, includes overdue & blocked items)
    {
      id: 'demo-wbs-p3-1',
      project_id: 'demo-proj-3',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'API Gateway & Security Spec',
      description: 'OAuth2/OIDC gateway specification, throttling policies, and audit requirements.',
      status: 'completed',
      phase: 'Discovery',
      effort_hours: 180,
      effort_days: 22.5,
      start_date: '2026-03-01',
      end_date: '2026-04-30',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 10,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-2',
      project_id: 'demo-proj-3',
      parent_id: null,
      wbs_code: '2.0',
      level: 1,
      name: 'Core Account & Payments Microservices',
      description: 'RESTful wrapper microservices over legacy ISO-8583 banking endpoints.',
      status: 'in_progress',
      phase: 'Build',
      effort_hours: 520,
      effort_days: 65,
      start_date: '2026-05-01',
      end_date: '2026-09-30',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 20,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-3',
      project_id: 'demo-proj-3',
      parent_id: 'demo-wbs-p3-2',
      wbs_code: '2.1',
      level: 2,
      name: 'Mobile Onboarding & Biometric Auth',
      description: 'iOS & Android eKYC flow and biometric sign-in integration.',
      status: 'in_progress',
      phase: 'Build',
      effort_hours: 260,
      effort_days: 32.5,
      start_date: '2026-06-01',
      end_date: '2026-09-30',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 30,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-4',
      project_id: 'demo-proj-3',
      parent_id: null,
      wbs_code: '3.0',
      level: 1,
      name: 'Regulatory Pen-Test & Compliance Sign-Off',
      description: 'External penetration test remediation blocked pending vendor staging credentials.',
      status: 'blocked',
      phase: 'Testing',
      effort_hours: 260,
      effort_days: 32.5,
      start_date: '2026-10-01',
      end_date: '2026-11-15',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 40,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-5',
      project_id: 'demo-proj-3',
      parent_id: null,
      wbs_code: '4.0',
      level: 1,
      name: 'Pilot Rollout & Branch Enablement',
      description: 'Phased rollout across 10 pilot branches with rollback runbooks.',
      status: 'not_started',
      phase: 'Cutover',
      effort_hours: 200,
      effort_days: 25,
      start_date: '2026-11-16',
      end_date: '2026-12-15',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 50,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },

    // Template Project — Cloud Migration Blueprint (4 elements)
    {
      id: 'demo-wbs-tpl-1',
      project_id: 'demo-proj-tpl-1',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'Discovery & Assessment',
      description: 'Standard portfolio discovery, TCO baseline, and readiness scorecard.',
      status: 'not_started',
      phase: 'Discovery',
      effort_hours: 240,
      effort_days: 30,
      start_date: '2026-07-01',
      end_date: '2026-08-15',
      assigned_to: null,
      sort_order: 10,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-tpl-2',
      project_id: 'demo-proj-tpl-1',
      parent_id: null,
      wbs_code: '2.0',
      level: 1,
      name: 'Landing Zone Foundation',
      description: 'Reusable security, networking, and observability baseline.',
      status: 'not_started',
      phase: 'Foundation',
      effort_hours: 320,
      effort_days: 40,
      start_date: '2026-08-16',
      end_date: '2026-10-01',
      assigned_to: null,
      sort_order: 20,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-tpl-3',
      project_id: 'demo-proj-tpl-1',
      parent_id: null,
      wbs_code: '3.0',
      level: 1,
      name: 'Migration Factory Waves',
      description: 'Repeatable wave execution with automated verification gates.',
      status: 'not_started',
      phase: 'Migration',
      effort_hours: 440,
      effort_days: 55,
      start_date: '2026-10-02',
      end_date: '2026-11-30',
      assigned_to: null,
      sort_order: 30,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-tpl-4',
      project_id: 'demo-proj-tpl-1',
      parent_id: null,
      wbs_code: '4.0',
      level: 1,
      name: 'Cutover & Hypercare',
      description: 'Go-live execution, incident triage, and handover sign-off.',
      status: 'not_started',
      phase: 'Cutover',
      effort_hours: 200,
      effort_days: 25,
      start_date: '2026-12-01',
      end_date: '2026-12-31',
      assigned_to: null,
      sort_order: 40,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
  ];

  const discussions: Discussion[] = [
    {
      id: 'demo-disc-1',
      project_id: 'demo-proj-1',
      wbs_element_id: 'demo-wbs-100',
      parent_comment_id: null,
      author_id: DEMO_USER_PROFILE.id,
      body: 'Architecture review board approved the hub-and-spoke landing zone topology. Ready to hand over to Terraform Foundations.',
      is_edited: false,
      created_at: '2026-07-28T09:15:00.000Z',
      updated_at: '2026-07-28T09:15:00.000Z',
      author: {
        id: DEMO_USER_PROFILE.id,
        full_name: DEMO_USER_PROFILE.full_name,
        avatar_url: null,
      },
    },
    {
      id: 'demo-disc-2',
      project_id: 'demo-proj-1',
      wbs_element_id: 'demo-wbs-100',
      parent_comment_id: 'demo-disc-1',
      author_id: DEMO_PM_PROFILE.id,
      body: 'Confirmed — DR RPO/RTO assumptions are logged in the client portal proposal as well.',
      is_edited: false,
      created_at: '2026-07-28T11:40:00.000Z',
      updated_at: '2026-07-28T11:40:00.000Z',
      author: {
        id: DEMO_PM_PROFILE.id,
        full_name: DEMO_PM_PROFILE.full_name,
        avatar_url: null,
      },
    },
    {
      id: 'demo-disc-3',
      project_id: 'demo-proj-1',
      wbs_element_id: 'demo-wbs-220',
      parent_comment_id: null,
      author_id: DEMO_PM_PROFILE.id,
      body: 'Wave 1 billing APIs passed soak testing; Wave 2 cutover rehearsal is scheduled for next Tuesday.',
      is_edited: false,
      created_at: '2026-11-12T06:20:00.000Z',
      updated_at: '2026-11-12T06:20:00.000Z',
      author: {
        id: DEMO_PM_PROFILE.id,
        full_name: DEMO_PM_PROFILE.full_name,
        avatar_url: null,
      },
    },
  ];

  const baseMembers: DemoProjectMember[] = [
    {
      user_id: DEMO_USER_PROFILE.id,
      role: 'Admin',
      profiles: {
        full_name: DEMO_USER_PROFILE.full_name,
        job_title: DEMO_USER_PROFILE.job_title,
        avatar_url: null,
      },
      auth_email: DEMO_USER_PROFILE.email ?? undefined,
    },
    {
      user_id: DEMO_PM_PROFILE.id,
      role: 'PM',
      profiles: {
        full_name: DEMO_PM_PROFILE.full_name,
        job_title: DEMO_PM_PROFILE.job_title,
        avatar_url: null,
      },
      auth_email: DEMO_PM_PROFILE.email ?? undefined,
    },
    {
      user_id: DEMO_CONTRIB_PROFILE.id,
      role: 'Contributor',
      profiles: {
        full_name: DEMO_CONTRIB_PROFILE.full_name,
        job_title: DEMO_CONTRIB_PROFILE.job_title,
        avatar_url: null,
      },
      auth_email: DEMO_CONTRIB_PROFILE.email ?? undefined,
    },
  ];

  return {
    profiles: {
      [DEMO_USER_PROFILE.id]: DEMO_USER_PROFILE,
      [DEMO_PM_PROFILE.id]: DEMO_PM_PROFILE,
      [DEMO_CONTRIB_PROFILE.id]: DEMO_CONTRIB_PROFILE,
    },
    projects,
    wbs_elements,
    discussions,
    members: {
      'demo-proj-1': baseMembers.map((m) => ({ ...m, profiles: m.profiles ? { ...m.profiles } : null })),
      'demo-proj-2': baseMembers.map((m) => ({ ...m, profiles: m.profiles ? { ...m.profiles } : null })),
      'demo-proj-3': baseMembers.map((m) => ({ ...m, profiles: m.profiles ? { ...m.profiles } : null })),
      'demo-proj-tpl-1': [
        { ...baseMembers[0], profiles: baseMembers[0].profiles ? { ...baseMembers[0].profiles } : null },
      ],
    },
  };
}

let memoryStore: SandboxData | null = null;

function canUseStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function loadSandbox(): SandboxData {
  if (canUseStorage()) {
    const raw = window.localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as SandboxData;
      } catch {
        // Corrupt JSON — fall through and reseed
      }
    }
    const seeded = makeSeedData();
    window.localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  if (!memoryStore) {
    memoryStore = makeSeedData();
  }
  return memoryStore;
}

function saveSandbox(data: SandboxData): void {
  if (canUseStorage()) {
    window.localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(data));
  } else {
    memoryStore = data;
  }
}

function makeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

function padEffort(values: (number | null)[], len = 60): (number | null)[] {
  return Array.from({ length: len }, (_, i) => values[i] ?? null);
}

function makeTextAttachment(text: string): { data: string; size: number } {
  const encoded = typeof btoa === 'function' ? btoa(text) : '';
  return {
    data: `data:text/plain;base64,${encoded}`,
    size: text.length,
  };
}

export function seedDemoEngagementData(force = false): void {
  const eng = useEngagementStore.getState();

  if (force || !eng.configs['demo-proj-1']) {
    eng.setConfig('demo-proj-1', {
      customer_name: 'Meridian Holdings Bhd',
      project_name: 'Enterprise Cloud Modernization',
      project_id_ref: 'S3T-DEMO-2026-01',
      contract_type: 'Fixed Price (FP)',
      cost_currency: 'MYR',
      sell_currency: 'MYR',
      start_date: '2026-06-01',
      duration_months: 10,
      hours_per_month: 146,
      risk_reserve: 0.05,
      global_discount: 0.05,
      global_allowance: 0.0866,
      background:
        'Legacy on-premise infrastructure is approaching end-of-support and limiting release agility across regional business units.',
      solution:
        'Establish a governed cloud landing zone, migrate 45 priority workloads across two waves, and enable GitOps + SRE observability.',
      approver1: 'Alex Rivera (Delivery Director)',
      approver2: 'Mei Lin Tan (VP Presales)',
      is_approved1: true,
      is_approved2: false,
    });
  }

  if (force || !eng.resources['demo-proj-1']?.length) {
    eng.setResources('demo-proj-1', [
      {
        id: 'demo-res-1',
        project_id: 'demo-proj-1',
        name: 'Demo User (Lead Architect)',
        code: '00S37H',
        effort: padEffort([1, 1, 0.8, 0.5, 0.5, 0.4, 0.3, 0.3, 0.2, 0.2]),
        per_diem: 4500,
        travel: 3200,
      },
      {
        id: 'demo-res-2',
        project_id: 'demo-proj-1',
        name: 'Alex Rivera (Delivery PM)',
        code: '00S44H',
        effort: padEffort([0.5, 0.5, 0.6, 0.6, 0.6, 0.6, 0.6, 0.5, 0.5, 0.4]),
        travel: 1800,
      },
      {
        id: 'demo-res-3',
        project_id: 'demo-proj-1',
        name: 'Priya Nair (Cloud Tech Lead)',
        code: '00S36I',
        effort: padEffort([0.2, 0.5, 1, 1, 1, 1, 0.8, 0.6, 0.4, 0.2]),
        stay: 6000,
      },
      {
        id: 'demo-res-4',
        project_id: 'demo-proj-1',
        name: 'Daniel Wong (Senior Developer)',
        code: '00S46H',
        effort: padEffort([0, 0, 0.8, 1, 1, 1, 1, 0.8, 0.5, 0.3]),
      },
    ]);
  }

  if (force || !eng.expenses['demo-proj-1']?.length) {
    eng.setExpenses('demo-proj-1', [
      {
        id: 'demo-exp-1',
        project_id: 'demo-proj-1',
        description: 'Sandbox & Staging Cloud Consumption (10 months)',
        category: 'Cloud',
        cost: 84000,
        sell: 105000,
        date: '2026-06-01',
      },
      {
        id: 'demo-exp-2',
        project_id: 'demo-proj-1',
        description: 'Observability & Security Posture Licensing',
        category: 'Software',
        cost: 52000,
        sell: 68000,
        date: '2026-08-01',
      },
      {
        id: 'demo-exp-3',
        project_id: 'demo-proj-1',
        description: 'Independent Penetration Test & DR Audit',
        category: '3rd Party',
        cost: 35000,
        sell: 46000,
        date: '2027-01-10',
      },
    ]);
  }

  if (force || !eng.attachments['demo-proj-1']?.length) {
    const sample = makeTextAttachment(
      'S3T Demo Sizing Estimate Summary\nProject: Enterprise Cloud Modernization\nCloud Cost: MYR 84,000 | Sell: MYR 105,000\nSoftware Licensing: MYR 52,000 | Sell: MYR 68,000\nPen-Test & DR Audit: MYR 35,000 | Sell: MYR 46,000\nPrepared in S3T Sandbox Mode.'
    );
    eng.setAttachments('demo-proj-1', [
      {
        id: 'demo-att-1',
        name: 'Cloud_Sizing_Estimate_Summary.txt',
        type: 'text/plain',
        size: sample.size,
        data: sample.data,
        uploaded_at: '2026-06-05T09:00:00.000Z',
      },
    ]);
  }

  if (force || !eng.configs['demo-proj-2']) {
    eng.setConfig('demo-proj-2', {
      customer_name: 'Borneo Retail Group',
      project_name: 'AI Data Lakehouse & Analytics',
      project_id_ref: 'S3T-DEMO-2026-02',
      contract_type: 'Time & Materials (T&M)',
      cost_currency: 'MYR',
      sell_currency: 'MYR',
      start_date: '2026-08-01',
      duration_months: 6,
      hours_per_month: 146,
      risk_reserve: 0.05,
      global_discount: 0,
      global_allowance: 0.0866,
      background:
        'Fragmented sales and inventory data prevents timely demand forecasting and executive KPI visibility.',
      solution:
        'Implement a medallion lakehouse with automated ingestion, governed semantic models, and self-service BI.',
      approver1: 'Alex Rivera (Delivery Director)',
      approver2: '',
      is_approved1: false,
      is_approved2: false,
    });
  }

  if (force || !eng.resources['demo-proj-2']?.length) {
    eng.setResources('demo-proj-2', [
      {
        id: 'demo-p2-res-1',
        project_id: 'demo-proj-2',
        name: 'Demo User (Data Architect)',
        code: '00S37H',
        effort: padEffort([1, 0.8, 0.6, 0.4, 0.3, 0.2]),
      },
      {
        id: 'demo-p2-res-2',
        project_id: 'demo-proj-2',
        name: 'Priya Nair (Data Engineer)',
        code: '00S36I',
        effort: padEffort([0.5, 1, 1, 1, 0.8, 0.5]),
      },
      {
        id: 'demo-p2-res-3',
        project_id: 'demo-proj-2',
        name: 'Daniel Wong (BI Developer)',
        code: '00S46H',
        effort: padEffort([0, 0.2, 0.5, 1, 1, 0.8]),
      },
    ]);
  }

  if (force || !eng.expenses['demo-proj-2']?.length) {
    eng.setExpenses('demo-proj-2', [
      {
        id: 'demo-p2-exp-1',
        project_id: 'demo-proj-2',
        description: 'Lakehouse Compute & Object Storage Estimate',
        category: 'Cloud',
        cost: 42000,
        sell: 54000,
        date: '2026-08-01',
      },
      {
        id: 'demo-p2-exp-2',
        project_id: 'demo-proj-2',
        description: 'Data Catalog & Governance Connectors',
        category: 'Software',
        cost: 24000,
        sell: 32000,
        date: '2026-09-01',
      },
    ]);
  }

  if (force || !eng.configs['demo-proj-3']) {
    eng.setConfig('demo-proj-3', {
      customer_name: 'Straits Commercial Bank',
      project_name: 'Core Banking API & Mobile Refresh',
      project_id_ref: 'S3T-DEMO-2026-03',
      contract_type: 'Fixed Price (FP)',
      cost_currency: 'MYR',
      sell_currency: 'MYR',
      start_date: '2026-03-01',
      duration_months: 10,
      hours_per_month: 146,
      risk_reserve: 0.08,
      global_discount: 0.12,
      global_allowance: 0.05,
      background:
        'Legacy mobile banking endpoints require modernization to meet open-API security guidelines and faster onboarding SLAs.',
      solution:
        'Deliver an OAuth2/OIDC API gateway, ISO-8583 wrapper microservices, biometric mobile auth, and regulatory pen-test remediation.',
      approver1: 'Alex Rivera (Delivery Director)',
      approver2: 'Mei Lin Tan (VP Presales)',
      is_approved1: true,
      is_approved2: true,
    });
  }

  if (force || !eng.resources['demo-proj-3']?.length) {
    eng.setResources('demo-proj-3', [
      {
        id: 'demo-p3-res-1',
        project_id: 'demo-proj-3',
        name: 'Demo User (Security Architect)',
        code: '00S37H',
        effort: padEffort([0.8, 0.8, 0.6, 0.6, 0.5, 0.4, 0.4, 0.3, 0.2, 0.2]),
        per_diem: 3000,
      },
      {
        id: 'demo-p3-res-2',
        project_id: 'demo-proj-3',
        name: 'Priya Nair (API Tech Lead)',
        code: '00S36I',
        effort: padEffort([0.5, 1, 1, 1, 1, 1, 0.8, 0.6, 0.4, 0.2]),
        stay: 4500,
      },
      {
        id: 'demo-p3-res-3',
        project_id: 'demo-proj-3',
        name: 'Daniel Wong (Mobile Engineer)',
        code: '00S46H',
        effort: padEffort([0, 0.5, 1, 1, 1, 1, 0.8, 0.8, 0.5, 0.2]),
      },
      {
        id: 'demo-p3-res-4',
        project_id: 'demo-proj-3',
        name: 'Alex Rivera (Program Manager)',
        code: '00S44H',
        effort: padEffort([0.4, 0.4, 0.5, 0.5, 0.5, 0.5, 0.5, 0.4, 0.4, 0.3]),
        travel: 2200,
      },
    ]);
  }

  if (force || !eng.expenses['demo-proj-3']?.length) {
    eng.setExpenses('demo-proj-3', [
      {
        id: 'demo-p3-exp-1',
        project_id: 'demo-proj-3',
        description: 'API Gateway Enterprise Subscription (12 mo)',
        category: 'Software',
        cost: 92000,
        sell: 102000,
        date: '2026-03-15',
      },
      {
        id: 'demo-p3-exp-2',
        project_id: 'demo-proj-3',
        description: 'Staging & Pen-Test Cloud Environment',
        category: 'Cloud',
        cost: 38000,
        sell: 43000,
        date: '2026-04-01',
      },
      {
        id: 'demo-p3-exp-3',
        project_id: 'demo-proj-3',
        description: 'External Regulatory Compliance Audit',
        category: '3rd Party',
        cost: 55000,
        sell: 62000,
        date: '2026-10-01',
      },
    ]);
  }

  if (force || !eng.attachments['demo-proj-3']?.length) {
    const sample = makeTextAttachment(
      'Core Banking API Risk & Margin Brief\nDiscount: 12% | Allowance: 5% | Risk Reserve: 8%\nBlocker: Waiting for vendor staging credentials (WBS 3.0).\nUse S3T Simulator presets to test scope-creep margin impact.'
    );
    eng.setAttachments('demo-proj-3', [
      {
        id: 'demo-att-3',
        name: 'Risk_Escalation_Brief.txt',
        type: 'text/plain',
        size: sample.size,
        data: sample.data,
        uploaded_at: '2026-11-18T10:15:00.000Z',
      },
    ]);
  }
}

export function getPrimaryDemoProject(): Project {
  const data = loadSandbox();
  return data.projects.find((p) => p.id === 'demo-proj-1') ?? data.projects[0];
}

export function resetDemoSandbox(): Project {
  const fresh = makeSeedData();
  saveSandbox(fresh);
  seedDemoEngagementData(true);
  return fresh.projects[0];
}

// ─── Profile CRUD ─────────────────────────────────────────────────────────────

export async function demoGetProfile(userId: string): Promise<Profile | null> {
  const data = loadSandbox();
  return data.profiles[userId] ?? (userId === DEMO_USER_PROFILE.id ? DEMO_USER_PROFILE : null);
}

export async function demoEnsureProfile(profile: Partial<Profile> & { id: string }): Promise<Profile> {
  const existing = await demoGetProfile(profile.id);
  if (existing) return existing;
  return demoUpsertProfile(profile);
}

export async function demoUpsertProfile(profile: Partial<Profile> & { id: string }): Promise<Profile> {
  const data = loadSandbox();
  const existing = data.profiles[profile.id];
  const now = new Date().toISOString();
  const next: Profile = {
    id: profile.id,
    org_id: profile.org_id ?? existing?.org_id ?? 'demo-org',
    email: profile.email?.toLowerCase() ?? existing?.email ?? null,
    full_name: profile.full_name ?? existing?.full_name ?? 'Demo User',
    avatar_url: profile.avatar_url ?? existing?.avatar_url ?? null,
    job_title: profile.job_title ?? existing?.job_title ?? 'Solution Architect',
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };
  data.profiles[profile.id] = next;
  saveSandbox(data);
  return next;
}

// ─── Project CRUD ─────────────────────────────────────────────────────────────

export async function demoFetchMyProjects(): Promise<Project[]> {
  const data = loadSandbox();
  return [...data.projects].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function demoFetchProjectsByOrg(orgId: string): Promise<Project[]> {
  const data = loadSandbox();
  return data.projects
    .filter((p) => p.org_id === orgId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function demoFetchProject(projectId: string): Promise<Project> {
  const data = loadSandbox();
  const found = data.projects.find((p) => p.id === projectId);
  if (!found) throw new Error('Project not found');
  return found;
}

export async function demoCreateProjectDoc(
  payload: Partial<Project>,
  currentUserId?: string
): Promise<Project> {
  const data = loadSandbox();
  const now = new Date().toISOString();
  const creatorId = currentUserId || DEMO_USER_PROFILE.id;
  const project: Project = {
    id: makeId('demo-proj'),
    org_id: payload.org_id || 'demo-org',
    name: payload.name || 'Untitled Engagement',
    description: payload.description || '',
    status: payload.status || 'draft',
    start_date: payload.start_date || null,
    end_date: payload.end_date || null,
    budget_hours: payload.budget_hours || 0,
    created_by: creatorId,
    created_at: now,
    updated_at: now,
    is_template: payload.is_template ?? false,
    is_shared: payload.is_shared ?? false,
    share_token: payload.share_token ?? null,
    member_ids: [creatorId],
  };
  data.projects.unshift(project);
  const creatorProfile = data.profiles[creatorId] ?? DEMO_USER_PROFILE;
  data.members[project.id] = [
    {
      user_id: creatorProfile.id,
      role: 'Admin',
      profiles: {
        full_name: creatorProfile.full_name,
        job_title: creatorProfile.job_title,
        avatar_url: creatorProfile.avatar_url,
      },
      auth_email: creatorProfile.email ?? undefined,
    },
  ];
  saveSandbox(data);
  return project;
}

export async function demoUpdateProjectDoc(
  id: string,
  payload: Partial<Project>
): Promise<Project> {
  const data = loadSandbox();
  const idx = data.projects.findIndex((p) => p.id === id);
  if (idx === -1) throw new Error('Project not found');
  const now = new Date().toISOString();
  const updated: Project = {
    ...data.projects[idx],
    ...payload,
    id,
    updated_at: now,
  };
  data.projects[idx] = updated;

  if (payload.is_shared !== undefined) {
    const isShared = Boolean(payload.is_shared);
    data.wbs_elements = data.wbs_elements.map((el) =>
      el.project_id === id ? { ...el, is_shared: isShared, updated_at: now } : el
    );
  }
  saveSandbox(data);
  return updated;
}

export async function demoDeleteProjectDoc(id: string): Promise<string> {
  const data = loadSandbox();
  const removedWbsIds = new Set(
    data.wbs_elements.filter((w) => w.project_id === id).map((w) => w.id)
  );
  data.projects = data.projects.filter((p) => p.id !== id);
  data.wbs_elements = data.wbs_elements.filter((w) => w.project_id !== id);
  data.discussions = data.discussions.filter((d) => !removedWbsIds.has(d.wbs_element_id));
  delete data.members[id];
  saveSandbox(data);
  return id;
}

export async function demoCloneProjectDoc(
  sourceId: string,
  newName: string,
  isTemplate: boolean,
  currentUserId?: string
): Promise<string> {
  const sourceProject = await demoFetchProject(sourceId);
  const newProject = await demoCreateProjectDoc(
    {
      ...sourceProject,
      name: newName,
      is_template: isTemplate,
      is_shared: false,
      share_token: null,
      status: 'draft',
    },
    currentUserId
  );

  const data = loadSandbox();
  const sourceWBS = data.wbs_elements.filter((w) => w.project_id === sourceId);
  if (sourceWBS.length > 0) {
    const now = new Date().toISOString();
    const idMap = new Map<string, string>();
    for (const item of sourceWBS) {
      idMap.set(item.id, makeId('demo-wbs'));
    }
    for (const item of sourceWBS) {
      data.wbs_elements.push({
        ...item,
        id: idMap.get(item.id)!,
        project_id: newProject.id,
        parent_id: item.parent_id ? (idMap.get(item.parent_id) ?? null) : null,
        is_shared: false,
        created_at: now,
        updated_at: now,
      });
    }
    saveSandbox(data);
  }
  return newProject.id;
}

// ─── WBS CRUD ─────────────────────────────────────────────────────────────────

export async function demoFetchWBSElements(projectId: string): Promise<WBSElement[]> {
  const data = loadSandbox();
  return data.wbs_elements
    .filter((w) => w.project_id === projectId)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export async function demoFetchWBSElement(wbsId: string): Promise<WBSElement> {
  const data = loadSandbox();
  const found = data.wbs_elements.find((w) => w.id === wbsId);
  if (!found) throw new Error('WBS element not found');
  return found;
}

export async function demoCreateWBSElementDoc(
  payload: Partial<WBSElement>
): Promise<WBSElement> {
  const data = loadSandbox();
  const now = new Date().toISOString();
  let isShared = false;
  if (payload.is_shared !== undefined) {
    isShared = Boolean(payload.is_shared);
  } else if (payload.project_id) {
    const parent = data.projects.find((p) => p.id === payload.project_id);
    isShared = Boolean(parent?.is_shared);
  }

  const element: WBSElement = {
    id: makeId('demo-wbs'),
    project_id: payload.project_id || '',
    parent_id: payload.parent_id || null,
    wbs_code: payload.wbs_code || '1.0',
    level: payload.level || 1,
    name: payload.name || 'New Task',
    description: payload.description || null,
    status: payload.status || 'not_started',
    phase: payload.phase || null,
    effort_hours: payload.effort_hours || 0,
    effort_days: payload.effort_days || 0,
    start_date: payload.start_date || null,
    end_date: payload.end_date || null,
    assigned_to: payload.assigned_to || null,
    sort_order: payload.sort_order ?? 0,
    is_shared: isShared,
    created_by: payload.created_by || DEMO_USER_PROFILE.id,
    created_at: now,
    updated_at: now,
  };
  data.wbs_elements.push(element);
  saveSandbox(data);
  return element;
}

export async function demoUpdateWBSElementDoc(
  wbsId: string,
  payload: Partial<WBSElement>
): Promise<WBSElement> {
  const data = loadSandbox();
  const idx = data.wbs_elements.findIndex((w) => w.id === wbsId);
  if (idx === -1) throw new Error('WBS element not found');
  const updated: WBSElement = {
    ...data.wbs_elements[idx],
    ...payload,
    id: wbsId,
    updated_at: new Date().toISOString(),
  };
  data.wbs_elements[idx] = updated;
  saveSandbox(data);
  return updated;
}

export async function demoDeleteWBSElementDoc(
  wbsId: string,
  projectId?: string
): Promise<{ id: string; projectId: string }> {
  const data = loadSandbox();
  const existing = data.wbs_elements.find((w) => w.id === wbsId);
  const resolvedProjectId = projectId || existing?.project_id || '';
  data.wbs_elements = data.wbs_elements.filter((w) => w.id !== wbsId && w.parent_id !== wbsId);
  data.discussions = data.discussions.filter((d) => d.wbs_element_id !== wbsId);
  saveSandbox(data);
  return { id: wbsId, projectId: resolvedProjectId };
}

// ─── Discussion CRUD ──────────────────────────────────────────────────────────

function attachAuthor(item: Discussion, profiles: Record<string, Profile>): Discussion {
  if (item.author) return item;
  const p = profiles[item.author_id] ?? DEMO_USER_PROFILE;
  return {
    ...item,
    author: {
      id: p.id,
      full_name: p.full_name,
      avatar_url: p.avatar_url,
    },
  };
}

export async function demoFetchDiscussions(
  wbsElementId: string,
  _projectId?: string
): Promise<Discussion[]> {
  void _projectId;
  const data = loadSandbox();
  const all = data.discussions
    .filter((d) => d.wbs_element_id === wbsElementId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((d) => attachAuthor(d, data.profiles));
  const roots = all.filter((c) => !c.parent_comment_id);
  return roots.map((parent) => ({
    ...parent,
    replies: all.filter((c) => c.parent_comment_id === parent.id),
  }));
}

export async function demoCreateDiscussionDoc(
  payload: Partial<Discussion>
): Promise<Discussion> {
  const data = loadSandbox();
  const now = new Date().toISOString();
  const authorId = payload.author_id || DEMO_USER_PROFILE.id;
  const authorProfile = data.profiles[authorId] ?? DEMO_USER_PROFILE;
  const wbsElementId = payload.wbs_element_id || '';
  const resolvedProjectId =
    payload.project_id || data.wbs_elements.find((w) => w.id === wbsElementId)?.project_id || '';
  const item: Discussion = {
    id: makeId('demo-disc'),
    project_id: resolvedProjectId,
    wbs_element_id: wbsElementId,
    parent_comment_id: payload.parent_comment_id || null,
    author_id: authorId,
    body: payload.body || '',
    is_edited: false,
    created_at: now,
    updated_at: now,
    author: {
      id: authorProfile.id,
      full_name: authorProfile.full_name,
      avatar_url: authorProfile.avatar_url,
    },
  };
  data.discussions.push(item);
  saveSandbox(data);
  return item;
}

export async function demoDeleteDiscussionDoc(id: string): Promise<string> {
  const data = loadSandbox();
  data.discussions = data.discussions.filter(
    (d) => d.id !== id && d.parent_comment_id !== id
  );
  saveSandbox(data);
  return id;
}

// ─── Shared Project (Client Portal) ───────────────────────────────────────────

export async function demoFetchSharedProject(token: string): Promise<SharedProject | null> {
  const data = loadSandbox();
  const project = data.projects.find((p) => p.share_token === token && p.is_shared);
  if (!project) return null;

  const wbs: SharedWBSElement[] = data.wbs_elements
    .filter((w) => w.project_id === project.id && w.is_shared)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((item) => ({
      id: item.id,
      parent_id: item.parent_id,
      wbs_code: item.wbs_code,
      level: item.level,
      name: item.name,
      description: item.description,
      status: item.status,
      phase: item.phase,
      effort_hours: item.effort_hours,
      start_date: item.start_date,
      end_date: item.end_date,
      sort_order: item.sort_order,
    }));

  return {
    id: project.id,
    name: project.name,
    description: project.description,
    status: project.status,
    start_date: project.start_date || null,
    end_date: project.end_date || null,
    wbs,
  };
}

// ─── Project Members CRUD ─────────────────────────────────────────────────────

export async function demoFetchProjectMembers(projectId: string): Promise<DemoProjectMember[]> {
  const data = loadSandbox();
  return data.members[projectId] ? [...data.members[projectId]] : [];
}

export async function demoUpdateMemberRole(
  projectId: string,
  userId: string,
  role: ProjectRole
): Promise<void> {
  const data = loadSandbox();
  const list = data.members[projectId] ?? [];
  data.members[projectId] = list.map((m) => (m.user_id === userId ? { ...m, role } : m));
  saveSandbox(data);
}

export async function demoRemoveMember(projectId: string, userId: string): Promise<void> {
  const data = loadSandbox();
  const list = data.members[projectId] ?? [];
  data.members[projectId] = list.filter((m) => m.user_id !== userId);
  const pIdx = data.projects.findIndex((p) => p.id === projectId);
  if (pIdx !== -1) {
    data.projects[pIdx] = {
      ...data.projects[pIdx],
      member_ids: (data.projects[pIdx].member_ids ?? []).filter((id) => id !== userId),
      updated_at: new Date().toISOString(),
    };
  }
  saveSandbox(data);
}

export async function demoAddMemberByEmail(
  projectId: string,
  email: string,
  role: ProjectRole
): Promise<void> {
  const data = loadSandbox();
  const cleanEmail = email.trim().toLowerCase();
  const existingProfile = Object.values(data.profiles).find(
    (p) => p.email?.toLowerCase() === cleanEmail
  );
  const derivedName = cleanEmail
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const userId = existingProfile?.id ?? makeId('demo-member');
  if (!existingProfile) {
    data.profiles[userId] = {
      id: userId,
      org_id: 'demo-org',
      email: cleanEmail,
      full_name: derivedName || 'Invited Member',
      avatar_url: null,
      job_title: 'Sandbox Collaborator',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
  const profile = data.profiles[userId];
  const list = data.members[projectId] ?? [];
  const filtered = list.filter((m) => m.user_id !== userId);
  filtered.push({
    user_id: userId,
    role,
    profiles: {
      full_name: profile.full_name,
      job_title: profile.job_title,
      avatar_url: profile.avatar_url,
    },
    auth_email: cleanEmail,
  });
  data.members[projectId] = filtered;
  const pIdx = data.projects.findIndex((p) => p.id === projectId);
  if (pIdx !== -1) {
    const existingIds = new Set(data.projects[pIdx].member_ids ?? []);
    existingIds.add(userId);
    data.projects[pIdx] = {
      ...data.projects[pIdx],
      member_ids: Array.from(existingIds),
      updated_at: new Date().toISOString(),
    };
  }
  saveSandbox(data);
}
