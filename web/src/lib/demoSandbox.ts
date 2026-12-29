// Client-side Sandbox Demo Mode for S3T (demo / demo)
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
import { ARCHITECTURE_TEMPLATES } from './architecture';

export const DEMO_USERNAME = 'Demo';
export const DEMO_PASSWORD = 'demo';
export const DEMO_EMAIL = 'demo@s3t-demo.com';

const SANDBOX_STORAGE_KEY = 's3t-demo-sandbox-v2';
const DEMO_ENGAGEMENT_SEED_KEY = 's3t-demo-engagement-seed-version';
const DEMO_ENGAGEMENT_SEED_VERSION = 's3t-demo-engagement-v7';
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
  job_title: 'Principal Data & AI Engineer',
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
  const allMembers = [DEMO_USER_PROFILE.id, DEMO_PM_PROFILE.id, DEMO_CONTRIB_PROFILE.id];

  const projects: Project[] = [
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
      member_ids: allMembers,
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
      member_ids: allMembers,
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
      member_ids: allMembers,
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
      member_ids: allMembers,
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
      member_ids: allMembers,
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

  const wbs_elements: WBSElement[] = [
    // ── Project 1: 3-Year Enterprise Data Migration Delivery (35,792 hrs / 4,474 MD) ──
    {
      id: 'demo-wbs-100',
      project_id: 'demo-proj-1',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'Year 1: Discovery, Landing Zone & Wave 1',
      description: 'Source profiling, target lakehouse architecture, CDC foundations, and Wave 1 migration.',
      status: 'completed',
      phase: 'Year 1',
      effort_hours: 12192,
      effort_days: 1524,
      start_date: '2026-07-01',
      end_date: '2027-06-30',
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
      name: 'Source Profiling, Schema Mapping & Target Architecture',
      description: 'Profile 140+ source tables, map canonical domain models, and ratify DR/security topology.',
      status: 'completed',
      phase: 'Year 1',
      effort_hours: 3840,
      effort_days: 480,
      start_date: '2026-07-01',
      end_date: '2026-10-31',
      assigned_to: DEMO_USER_PROFILE.id,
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
      name: 'Cloud Landing Zone, CDC Pipelines & Security Controls',
      description: 'Provision IaC landing zone, KMS encryption, automated CDC replication, and FinOps guardrails.',
      status: 'completed',
      phase: 'Year 1',
      effort_hours: 4352,
      effort_days: 544,
      start_date: '2026-10-01',
      end_date: '2027-02-28',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 30,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-130',
      project_id: 'demo-proj-1',
      parent_id: 'demo-wbs-100',
      wbs_code: '1.3',
      level: 2,
      name: 'Wave 1 Non-Core Data Migration & Parallel Validation',
      description: 'Migrate reference/analytics workloads with dual-run reconciliation sign-off.',
      status: 'in_progress',
      phase: 'Year 1',
      effort_hours: 4000,
      effort_days: 500,
      start_date: '2027-02-01',
      end_date: '2027-06-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 40,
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
      name: 'Year 2: Core Banking & ERP Migration Factory (Waves 2–3)',
      description: 'Peak migration factory executing core ledger, ERP, warehouse, and historical backfill.',
      status: 'in_progress',
      phase: 'Year 2',
      effort_hours: 15296,
      effort_days: 1912,
      start_date: '2027-07-01',
      end_date: '2028-06-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 50,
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
      name: 'Wave 2 Core Ledger, Customer & Transactional Migration',
      description: 'Migrate mission-critical transactional datasets with zero-downtime CDC cutover rehearsals.',
      status: 'in_progress',
      phase: 'Year 2',
      effort_hours: 6400,
      effort_days: 800,
      start_date: '2027-07-01',
      end_date: '2027-12-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 60,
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
      name: 'Wave 3 ERP, Data Warehouse & Historical Backfill',
      description: 'Execute 7-year regulatory historical archive backfill and ERP/BI downstream repointing.',
      status: 'not_started',
      phase: 'Year 2',
      effort_hours: 5296,
      effort_days: 662,
      start_date: '2028-01-01',
      end_date: '2028-05-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 70,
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
      name: 'Automated Data Quality, Reconciliation & Lineage Certification',
      description: 'Row-count, checksum, balance-sheet reconciliation, and audit lineage evidence packs.',
      status: 'not_started',
      phase: 'Year 2',
      effort_hours: 3600,
      effort_days: 450,
      start_date: '2027-09-01',
      end_date: '2028-06-30',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 80,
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
      name: 'Year 3: Regulatory Cutover, Legacy Decommission & Hypercare',
      description: 'Final dual-run rehearsals, production cutover, legacy retirement, and SRE handover.',
      status: 'not_started',
      phase: 'Year 3',
      effort_hours: 8304,
      effort_days: 1038,
      start_date: '2028-07-01',
      end_date: '2029-06-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 90,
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
      name: 'Dual-Run Dress Rehearsals & Regulatory Sign-Off',
      description: 'Complete parallel run sign-offs, DR failover drills, and internal/external audit clearances.',
      status: 'not_started',
      phase: 'Year 3',
      effort_hours: 3200,
      effort_days: 400,
      start_date: '2028-07-01',
      end_date: '2028-11-30',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 100,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-320',
      project_id: 'demo-proj-1',
      parent_id: 'demo-wbs-300',
      wbs_code: '3.2',
      level: 2,
      name: 'Production Cutover & Legacy System Decommissioning',
      description: 'Finalize cutover windows, cold-archive retirement, and mainframe/legacy license shutoff.',
      status: 'not_started',
      phase: 'Year 3',
      effort_hours: 3104,
      effort_days: 388,
      start_date: '2028-12-01',
      end_date: '2029-03-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 110,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-330',
      project_id: 'demo-proj-1',
      parent_id: 'demo-wbs-300',
      wbs_code: '3.3',
      level: 2,
      name: 'Hypercare, FinOps Tuning & Operations Handover',
      description: '24/7 hypercare transition, warehouse cost optimization, runbooks, and BAU knowledge transfer.',
      status: 'not_started',
      phase: 'Year 3',
      effort_hours: 2000,
      effort_days: 250,
      start_date: '2029-03-01',
      end_date: '2029-06-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 120,
      is_shared: true,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },

    // ── Project 2: 12-Month Enterprise ML Platform & Predictive Suite (6,544 hrs / 818 MD) ──
    {
      id: 'demo-wbs-p2-100',
      project_id: 'demo-proj-2',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'Discovery & Feature Store',
      description: 'Data readiness, KPI framing, and reusable enterprise feature store engineering.',
      status: 'completed',
      phase: 'Phase 1',
      effort_hours: 1600,
      effort_days: 200,
      start_date: '2026-07-01',
      end_date: '2026-09-30',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 10,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-110',
      project_id: 'demo-proj-2',
      parent_id: 'demo-wbs-p2-100',
      wbs_code: '1.1',
      level: 2,
      name: 'Data Readiness & Use-Case KPI Definition',
      description: 'Audit subscriber, billing, and clickstream datasets; agree uplift/precision targets.',
      status: 'completed',
      phase: 'Phase 1',
      effort_hours: 640,
      effort_days: 80,
      start_date: '2026-07-01',
      end_date: '2026-08-15',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 20,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-120',
      project_id: 'demo-proj-2',
      parent_id: 'demo-wbs-p2-100',
      wbs_code: '1.2',
      level: 2,
      name: 'Automated Feature Pipelines & Feature Store',
      description: 'Build online/offline feature store serving 120+ engineered telco subscriber features.',
      status: 'in_progress',
      phase: 'Phase 1',
      effort_hours: 960,
      effort_days: 120,
      start_date: '2026-08-01',
      end_date: '2026-09-30',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 30,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-200',
      project_id: 'demo-proj-2',
      parent_id: null,
      wbs_code: '2.0',
      level: 1,
      name: 'Model Training & Validation',
      description: 'Train, tune, explain, and audit predictive models for churn, ARPU, and upsell propensity.',
      status: 'in_progress',
      phase: 'Phase 2',
      effort_hours: 1920,
      effort_days: 240,
      start_date: '2026-10-01',
      end_date: '2026-12-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 40,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-210',
      project_id: 'demo-proj-2',
      parent_id: 'demo-wbs-p2-200',
      wbs_code: '2.1',
      level: 2,
      name: 'Churn, ARPU & Propensity Model Development',
      description: 'Train ensemble/GBDT and deep tabular candidates with automated experiment tracking.',
      status: 'in_progress',
      phase: 'Phase 2',
      effort_hours: 1200,
      effort_days: 150,
      start_date: '2026-10-01',
      end_date: '2026-12-01',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 50,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-220',
      project_id: 'demo-proj-2',
      parent_id: 'demo-wbs-p2-200',
      wbs_code: '2.2',
      level: 2,
      name: 'Offline Backtesting, Explainability & Bias Review',
      description: 'SHAP explainability cards, fairness diagnostics, and model risk committee sign-off.',
      status: 'not_started',
      phase: 'Phase 2',
      effort_hours: 720,
      effort_days: 90,
      start_date: '2026-11-15',
      end_date: '2026-12-31',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 60,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-300',
      project_id: 'demo-proj-2',
      parent_id: null,
      wbs_code: '3.0',
      level: 1,
      name: 'MLOps CI/CD & Shadow Rollout',
      description: 'Automate model registry, inference APIs, shadow scoring, and drift observability.',
      status: 'not_started',
      phase: 'Phase 3',
      effort_hours: 1760,
      effort_days: 220,
      start_date: '2027-01-01',
      end_date: '2027-04-15',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 70,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-310',
      project_id: 'demo-proj-2',
      parent_id: 'demo-wbs-p2-300',
      wbs_code: '3.1',
      level: 2,
      name: 'Model Registry, CI/CD & Inference Endpoints',
      description: 'Containerized batch/real-time scoring endpoints with canary rollback automation.',
      status: 'not_started',
      phase: 'Phase 3',
      effort_hours: 1040,
      effort_days: 130,
      start_date: '2027-01-01',
      end_date: '2027-03-01',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 80,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-320',
      project_id: 'demo-proj-2',
      parent_id: 'demo-wbs-p2-300',
      wbs_code: '3.2',
      level: 2,
      name: 'Shadow Deployment, A/B Evaluation & Monitoring',
      description: 'Run champion-challenger A/B campaigns and monitor data/concept drift alerts.',
      status: 'not_started',
      phase: 'Phase 3',
      effort_hours: 720,
      effort_days: 90,
      start_date: '2027-03-01',
      end_date: '2027-04-15',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 90,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-400',
      project_id: 'demo-proj-2',
      parent_id: null,
      wbs_code: '4.0',
      level: 1,
      name: 'Production Cutover & Drift Ops',
      description: 'Go-live CRM activation, automated retraining runbooks, and handover.',
      status: 'not_started',
      phase: 'Phase 4',
      effort_hours: 1264,
      effort_days: 158,
      start_date: '2027-04-16',
      end_date: '2027-06-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 100,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-410',
      project_id: 'demo-proj-2',
      parent_id: 'demo-wbs-p2-400',
      wbs_code: '4.1',
      level: 2,
      name: 'Production Rollout & CRM Integration',
      description: 'Publish next-best-action scores into campaign orchestration and contact center UI.',
      status: 'not_started',
      phase: 'Phase 4',
      effort_hours: 720,
      effort_days: 90,
      start_date: '2027-04-16',
      end_date: '2027-05-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 110,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p2-420',
      project_id: 'demo-proj-2',
      parent_id: 'demo-wbs-p2-400',
      wbs_code: '4.2',
      level: 2,
      name: 'Automated Retraining Runbooks & Team Enablement',
      description: 'Deliver scheduled retraining DAGs, SLA playbooks, and data science team workshops.',
      status: 'not_started',
      phase: 'Phase 4',
      effort_hours: 544,
      effort_days: 68,
      start_date: '2027-06-01',
      end_date: '2027-06-30',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 120,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },

    // ── Project 3: 3-Month Generative AI Enterprise Pilot (1,600 hrs / 200 MD) ──
    {
      id: 'demo-wbs-p3-100',
      project_id: 'demo-proj-3',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'Month 1: Use-Case Scoping & RAG Prototype',
      description: 'High-value knowledge assistant scoping, security guardrails, and working RAG prototype.',
      status: 'completed',
      phase: 'Month 1',
      effort_hours: 560,
      effort_days: 70,
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 10,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-110',
      project_id: 'demo-proj-3',
      parent_id: 'demo-wbs-p3-100',
      wbs_code: '1.1',
      level: 2,
      name: 'Prompt/Corpus Discovery & Target Guardrail Design',
      description: 'Curate policy/SOP corpus, RBAC citations, and PII redaction architecture.',
      status: 'completed',
      phase: 'Month 1',
      effort_hours: 240,
      effort_days: 30,
      start_date: '2026-07-01',
      end_date: '2026-07-15',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 20,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-120',
      project_id: 'demo-proj-3',
      parent_id: 'demo-wbs-p3-100',
      wbs_code: '1.2',
      level: 2,
      name: 'Document Ingestion, Embeddings & RAG Prototype',
      description: 'Chunking pipeline, hybrid vector/keyword search, and grounded citation chat API.',
      status: 'completed',
      phase: 'Month 1',
      effort_hours: 320,
      effort_days: 40,
      start_date: '2026-07-16',
      end_date: '2026-07-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 30,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-200',
      project_id: 'demo-proj-3',
      parent_id: null,
      wbs_code: '2.0',
      level: 1,
      name: 'Month 2: Guardrails, Eval Harness & UAT',
      description: 'Automated evaluation harness, prompt-injection red-teaming, and pilot user UAT.',
      status: 'in_progress',
      phase: 'Month 2',
      effort_hours: 560,
      effort_days: 70,
      start_date: '2026-08-01',
      end_date: '2026-08-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 40,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-210',
      project_id: 'demo-proj-3',
      parent_id: 'demo-wbs-p3-200',
      wbs_code: '2.1',
      level: 2,
      name: 'Hallucination Eval Harness & Red-Teaming Tests',
      description: 'Golden Q&A benchmark suite, faithfulness scoring, and jailbreak regression tests.',
      status: 'in_progress',
      phase: 'Month 2',
      effort_hours: 280,
      effort_days: 35,
      start_date: '2026-08-01',
      end_date: '2026-08-18',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 50,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-220',
      project_id: 'demo-proj-3',
      parent_id: 'demo-wbs-p3-200',
      wbs_code: '2.2',
      level: 2,
      name: 'Pilot UI Integration, SSO & Business User UAT',
      description: 'Deploy SSO-protected pilot portal with thumbs-up/down feedback capture for 50 users.',
      status: 'not_started',
      phase: 'Month 2',
      effort_hours: 280,
      effort_days: 35,
      start_date: '2026-08-16',
      end_date: '2026-08-31',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 60,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-300',
      project_id: 'demo-proj-3',
      parent_id: null,
      wbs_code: '3.0',
      level: 1,
      name: 'Month 3: Executive Pilot & Production Business Case',
      description: 'Controlled rollout telemetry, ROI readout, and scale-to-production architecture plan.',
      status: 'not_started',
      phase: 'Month 3',
      effort_hours: 480,
      effort_days: 60,
      start_date: '2026-09-01',
      end_date: '2026-09-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 70,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-310',
      project_id: 'demo-proj-3',
      parent_id: 'demo-wbs-p3-300',
      wbs_code: '3.1',
      level: 2,
      name: 'Controlled Pilot Rollout & Token Cost Telemetry',
      description: 'Measure answer latency, CSAT, citation accuracy, and unit economics per query.',
      status: 'not_started',
      phase: 'Month 3',
      effort_hours: 280,
      effort_days: 35,
      start_date: '2026-09-01',
      end_date: '2026-09-20',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 80,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p3-320',
      project_id: 'demo-proj-3',
      parent_id: 'demo-wbs-p3-300',
      wbs_code: '3.2',
      level: 2,
      name: 'ROI Readout & Scale-to-Production Roadmap',
      description: 'Executive Steering Committee briefing, TCO model, and Phase 2 production backlog.',
      status: 'not_started',
      phase: 'Month 3',
      effort_hours: 200,
      effort_days: 25,
      start_date: '2026-09-16',
      end_date: '2026-09-30',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 90,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },

    // ── Project 4 (Recommended #1): 18-Month Enterprise Data Governance & AI Compliance (10,352 hrs / 1,294 MD) ──
    {
      id: 'demo-wbs-p4-100',
      project_id: 'demo-proj-4',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'Operating Model & Policy Framework',
      description: 'Establish enterprise data ownership, stewardship charter, and regulatory policy controls.',
      status: 'not_started',
      phase: 'Phase 1',
      effort_hours: 2880,
      effort_days: 360,
      start_date: '2026-09-01',
      end_date: '2027-02-28',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 10,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p4-110',
      project_id: 'demo-proj-4',
      parent_id: 'demo-wbs-p4-100',
      wbs_code: '1.1',
      level: 2,
      name: 'Data Ownership Matrix, RACI & Governance Charter',
      description: 'Define domain owners, data councils, classification tiers, and KPI scorecards.',
      status: 'not_started',
      phase: 'Phase 1',
      effort_hours: 1280,
      effort_days: 160,
      start_date: '2026-09-01',
      end_date: '2026-11-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 20,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p4-120',
      project_id: 'demo-proj-4',
      parent_id: 'demo-wbs-p4-100',
      wbs_code: '1.2',
      level: 2,
      name: 'PDPA, BNM RMiT & Responsible AI Policy Controls',
      description: 'Codify consent tracking, retention schedules, model risk tiers, and AI usage guardrails.',
      status: 'not_started',
      phase: 'Phase 1',
      effort_hours: 1600,
      effort_days: 200,
      start_date: '2026-11-01',
      end_date: '2027-02-28',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 30,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p4-200',
      project_id: 'demo-proj-4',
      parent_id: null,
      wbs_code: '2.0',
      level: 1,
      name: 'Catalog, Lineage & MDM Rollout',
      description: 'Deploy automated metadata harvesting, end-to-end lineage, and golden-record MDM.',
      status: 'not_started',
      phase: 'Phase 2',
      effort_hours: 4640,
      effort_days: 580,
      start_date: '2027-03-01',
      end_date: '2027-10-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 40,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p4-210',
      project_id: 'demo-proj-4',
      parent_id: 'demo-wbs-p4-200',
      wbs_code: '2.1',
      level: 2,
      name: 'Automated Metadata Harvesting & Column-Level Lineage',
      description: 'Integrate ERP, lakehouse, and BI assets into enterprise catalog with automated PII tagging.',
      status: 'not_started',
      phase: 'Phase 2',
      effort_hours: 2240,
      effort_days: 280,
      start_date: '2027-03-01',
      end_date: '2027-07-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 50,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p4-220',
      project_id: 'demo-proj-4',
      parent_id: 'demo-wbs-p4-200',
      wbs_code: '2.2',
      level: 2,
      name: 'Golden Record MDM & Automated Data Quality Rules',
      description: 'Match/merge workflows for Customer & Product master domains plus continuous DQ rules.',
      status: 'not_started',
      phase: 'Phase 2',
      effort_hours: 2400,
      effort_days: 300,
      start_date: '2027-05-01',
      end_date: '2027-10-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 60,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p4-300',
      project_id: 'demo-proj-4',
      parent_id: null,
      wbs_code: '3.0',
      level: 1,
      name: 'Federated Stewardship & Compliance Sign-Off',
      description: 'Operationalize business unit stewards and close external regulatory mock audits.',
      status: 'not_started',
      phase: 'Phase 3',
      effort_hours: 2832,
      effort_days: 354,
      start_date: '2027-11-01',
      end_date: '2028-02-29',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 70,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p4-310',
      project_id: 'demo-proj-4',
      parent_id: 'demo-wbs-p4-300',
      wbs_code: '3.1',
      level: 2,
      name: 'Business Unit Stewardship Enablement & Scorecards',
      description: 'Train 30+ domain stewards, launch DQ SLA dashboards, and embed issue triage.',
      status: 'not_started',
      phase: 'Phase 3',
      effort_hours: 1600,
      effort_days: 200,
      start_date: '2027-11-01',
      end_date: '2028-01-15',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 80,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p4-320',
      project_id: 'demo-proj-4',
      parent_id: 'demo-wbs-p4-300',
      wbs_code: '3.2',
      level: 2,
      name: 'External Regulatory Mock Audit & Remediation',
      description: 'Verify compliance evidence packs across PDPA, RMiT, and AI governance controls.',
      status: 'not_started',
      phase: 'Phase 3',
      effort_hours: 1232,
      effort_days: 154,
      start_date: '2028-01-01',
      end_date: '2028-02-29',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 90,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },

    // ── Project 5 (Recommended #2): 9-Month Agentic AI Operations Rollout (5,088 hrs / 636 MD) ──
    {
      id: 'demo-wbs-p5-100',
      project_id: 'demo-proj-5',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'Agent Architecture & MCP Tool Connectors',
      description: 'Workflow decomposition, permission boundaries, and secure MCP/API tool integrations.',
      status: 'in_progress',
      phase: 'Phase 1',
      effort_hours: 1680,
      effort_days: 210,
      start_date: '2026-10-01',
      end_date: '2026-12-31',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 10,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p5-110',
      project_id: 'demo-proj-5',
      parent_id: 'demo-wbs-p5-100',
      wbs_code: '1.1',
      level: 2,
      name: 'Workflow Decomposition & Permission Boundaries',
      description: 'Design deterministic vs agentic paths, approval gates, and least-privilege tool scopes.',
      status: 'completed',
      phase: 'Phase 1',
      effort_hours: 720,
      effort_days: 90,
      start_date: '2026-10-01',
      end_date: '2026-11-15',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 20,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p5-120',
      project_id: 'demo-proj-5',
      parent_id: 'demo-wbs-p5-100',
      wbs_code: '1.2',
      level: 2,
      name: 'ERP, WMS & Ticketing MCP Connector Build',
      description: 'Build audited read/write MCP connectors for port dispatch, ERP invoicing, and ITSM.',
      status: 'blocked',
      phase: 'Phase 1',
      effort_hours: 960,
      effort_days: 120,
      start_date: '2026-11-01',
      end_date: '2026-12-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 30,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p5-200',
      project_id: 'demo-proj-5',
      parent_id: null,
      wbs_code: '2.0',
      level: 1,
      name: 'Multi-Agent Orchestration & Human-in-the-Loop',
      description: 'Build planner/executor graphs, human escalation queues, and safety regression suites.',
      status: 'not_started',
      phase: 'Phase 2',
      effort_hours: 1920,
      effort_days: 240,
      start_date: '2027-01-01',
      end_date: '2027-04-15',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 40,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p5-210',
      project_id: 'demo-proj-5',
      parent_id: 'demo-wbs-p5-200',
      wbs_code: '2.1',
      level: 2,
      name: 'Planner/Executor Agent Graphs & Escalation Queues',
      description: 'Orchestrate exception triage agents with auditable human sign-off for high-value actions.',
      status: 'not_started',
      phase: 'Phase 2',
      effort_hours: 1120,
      effort_days: 140,
      start_date: '2027-01-01',
      end_date: '2027-03-15',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 50,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p5-220',
      project_id: 'demo-proj-5',
      parent_id: 'demo-wbs-p5-200',
      wbs_code: '2.2',
      level: 2,
      name: 'Safety Guardrails, Prompt-Injection & Regression Suite',
      description: 'Automated red-teaming harness covering indirect prompt injection and tool misuse.',
      status: 'not_started',
      phase: 'Phase 2',
      effort_hours: 800,
      effort_days: 100,
      start_date: '2027-02-15',
      end_date: '2027-04-15',
      assigned_to: DEMO_USER_PROFILE.id,
      sort_order: 60,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p5-300',
      project_id: 'demo-proj-5',
      parent_id: null,
      wbs_code: '3.0',
      level: 1,
      name: 'Shadow Ops, Token FinOps & Production Handover',
      description: 'Benchmark accuracy and unit economics in shadow mode before controlled production cutover.',
      status: 'not_started',
      phase: 'Phase 3',
      effort_hours: 1488,
      effort_days: 186,
      start_date: '2027-04-16',
      end_date: '2027-06-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 70,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p5-310',
      project_id: 'demo-proj-5',
      parent_id: 'demo-wbs-p5-300',
      wbs_code: '3.1',
      level: 2,
      name: 'Shadow Run Benchmarking & Cost-Per-Task FinOps',
      description: 'Instrument model routing, semantic caching, and token budget alerts per workflow.',
      status: 'not_started',
      phase: 'Phase 3',
      effort_hours: 800,
      effort_days: 100,
      start_date: '2027-04-16',
      end_date: '2027-05-31',
      assigned_to: DEMO_CONTRIB_PROFILE.id,
      sort_order: 80,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },
    {
      id: 'demo-wbs-p5-320',
      project_id: 'demo-proj-5',
      parent_id: 'demo-wbs-p5-300',
      wbs_code: '3.2',
      level: 2,
      name: 'Production Cutover, Runbooks & Ops Training',
      description: 'Handover escalation SOPs, circuit breakers, and operator certification workshops.',
      status: 'not_started',
      phase: 'Phase 3',
      effort_hours: 688,
      effort_days: 86,
      start_date: '2027-05-20',
      end_date: '2027-06-30',
      assigned_to: DEMO_PM_PROFILE.id,
      sort_order: 90,
      is_shared: false,
      created_by: DEMO_USER_PROFILE.id,
      created_at: DEMO_SEED_TIME,
      updated_at: DEMO_SEED_TIME,
    },

    // ── Template Project ──
    {
      id: 'demo-wbs-tpl-1',
      project_id: 'demo-proj-tpl-1',
      parent_id: null,
      wbs_code: '1.0',
      level: 1,
      name: 'Discovery & Architecture',
      description: 'Standard baseline discovery, data/AI readiness, and architecture sign-off.',
      status: 'not_started',
      phase: 'Discovery',
      effort_hours: 240,
      effort_days: 30,
      start_date: '2026-07-01',
      end_date: '2026-07-31',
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
      name: 'Platform Foundations',
      description: 'Landing zone, CI/CD, security guardrails, and observability setup.',
      status: 'not_started',
      phase: 'Foundations',
      effort_hours: 320,
      effort_days: 40,
      start_date: '2026-08-01',
      end_date: '2026-09-15',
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
      name: 'Delivery Waves & QA',
      description: 'Iterative delivery sprints, integration testing, and UAT sign-off.',
      status: 'not_started',
      phase: 'Delivery',
      effort_hours: 440,
      effort_days: 55,
      start_date: '2026-09-16',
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
      body: 'Steering Committee approved the 36-month migration wave sequencing and CDC target architecture. Year 1 landing zone sign-off is complete.',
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
      body: 'Confirmed — 4,474 man-days baseline and 8% risk reserve buffer are locked into the commercial proposal.',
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
      wbs_element_id: 'demo-wbs-210',
      parent_comment_id: null,
      author_id: DEMO_CONTRIB_PROFILE.id,
      body: 'Peak Wave 2 factory staffing (2.0 Senior Data Engineers + 2.5 ETL/CDC Developers) confirmed with delivery resourcing.',
      is_edited: false,
      created_at: '2026-11-12T06:20:00.000Z',
      updated_at: '2026-11-12T06:20:00.000Z',
      author: {
        id: DEMO_CONTRIB_PROFILE.id,
        full_name: DEMO_CONTRIB_PROFILE.full_name,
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

  const cloneMembers = () =>
    baseMembers.map((m) => ({ ...m, profiles: m.profiles ? { ...m.profiles } : null }));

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
      'demo-proj-1': cloneMembers(),
      'demo-proj-2': cloneMembers(),
      'demo-proj-3': cloneMembers(),
      'demo-proj-4': cloneMembers(),
      'demo-proj-5': cloneMembers(),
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
    try {
      window.localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(seeded));
    } catch {
      window.dispatchEvent(new CustomEvent('s3t-storage-error', {
        detail: { message: 'Browser storage is full while seeding Demo Sandbox.' },
      }));
    }
    return seeded;
  }
  if (!memoryStore) {
    memoryStore = makeSeedData();
  }
  return memoryStore;
}

function saveSandbox(data: SandboxData): void {
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(data));
    } catch {
      memoryStore = data;
      window.dispatchEvent(new CustomEvent('s3t-storage-error', {
        detail: { message: 'Browser storage is full — changes could not be saved permanently.' },
      }));
    }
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
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const encoded = typeof btoa === 'function' ? btoa(binary) : '';
  return {
    data: `data:text/plain;charset=utf-8;base64,${encoded}`,
    size: bytes.length,
  };
}

export function seedDemoEngagementData(force = false): void {
  let versionMismatch = false;
  if (canUseStorage()) {
    versionMismatch =
      window.localStorage.getItem(DEMO_ENGAGEMENT_SEED_KEY) !== DEMO_ENGAGEMENT_SEED_VERSION;
  }
  const shouldForce = force || versionMismatch;
  if (shouldForce) {
    useEngagementStore.getState().resetAll();
  }
  const eng = useEngagementStore.getState();

  // ── Project 1: 3-Year Enterprise Data Migration Delivery (223.7 PM / 4,474 MD / 35,792 hrs) ──
  if (shouldForce || !eng.configs['demo-proj-1']) {
    eng.setConfig('demo-proj-1', {
      customer_name: 'Asean Financial Group Bhd',
      project_name: 'Enterprise Data Migration Delivery (3-Year Program)',
      project_id_ref: 'S3T-DEMO-2026-DM36',
      contract_type: 'Fixed Price (FP)',
      cost_currency: 'MYR',
      sell_currency: 'MYR',
      start_date: '2026-07-01',
      duration_months: 36,
      hours_per_month: 160,
      risk_reserve: 0.08,
      global_discount: 0.08,
      global_allowance: 0.0866,
      background:
        'Legacy mainframe and fragmented relational databases across banking and ERP business units face rising license renewals and regulatory reporting delays.',
      solution:
        'Execute a 36-month, 3-wave migration factory with automated CDC replication, lakehouse landing zone, automated reconciliation, regulatory cutover, and legacy decommissioning.',
      approver1: 'Alex Rivera (Delivery Director)',
      approver2: 'Mei Lin Tan (VP Presales)',
      is_approved1: true,
      is_approved2: true,
    });
  }

  if (shouldForce || !('demo-proj-1' in eng.resources)) {
    eng.setResources('demo-proj-1', [
      {
        id: 'demo-dm-res-1',
        project_id: 'demo-proj-1',
        name: 'Principal Data Architect',
        code: '00S37K',
        effort: padEffort([
          1, 1, 1, 0.8, 0.8, 0.8, 0.8, 0.6, 0.6, 0.6, 0.5, 0.5,
          0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
          0.5, 0.5, 0.5, 0.4, 0.4, 0.4, 0.3, 0.3, 0.3, 0.2, 0.2, 0.2,
        ]),
        per_diem: 12000,
        travel: 9600,
      },
      {
        id: 'demo-dm-res-2',
        project_id: 'demo-proj-1',
        name: 'Program Director / Delivery PM',
        code: '00S44J',
        effort: padEffort([
          0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8,
          1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
          0.8, 0.8, 0.8, 0.8, 0.8, 0.6, 0.6, 0.5, 0.5, 0.5, 0.4, 0.4,
        ]),
        travel: 7200,
      },
      {
        id: 'demo-dm-res-3',
        project_id: 'demo-proj-1',
        name: 'Lead Migration Architect',
        code: '00S36J',
        effort: padEffort([
          0.5, 0.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
          1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
          1, 1, 1, 0.8, 0.8, 0.6, 0.6, 0.5, 0.5, 0.4, 0.3, 0.2,
        ]),
        stay: 14400,
      },
      {
        id: 'demo-dm-res-4',
        project_id: 'demo-proj-1',
        name: 'Senior Data Engineers (Wave Squad)',
        code: '00S36I',
        effort: padEffort([
          0, 0.5, 1, 1, 1.5, 1.5, 1.5, 2, 2, 2, 2, 2,
          2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1.5, 1.5,
          1.5, 1.5, 1.5, 1.2, 1, 1, 0.8, 0.8, 0.6, 0.5, 0.3, 0.3,
        ]),
      },
      {
        id: 'demo-dm-res-5',
        project_id: 'demo-proj-1',
        name: 'ETL & CDC Pipeline Developers',
        code: '00S46H',
        effort: padEffort([
          0, 0, 0.5, 1, 1.5, 2, 2, 2.5, 2.5, 2.5, 2.5, 2.5,
          2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2, 2,
          2, 2, 1.5, 1.5, 1, 1, 0.8, 0.8, 0.5, 0.5, 0.3, 0.2,
        ]),
      },
      {
        id: 'demo-dm-res-6',
        project_id: 'demo-proj-1',
        name: 'Data Quality & Reconciliation Lead',
        code: '00S36H',
        effort: padEffort([
          0, 0.5, 0.5, 0.8, 1, 1, 1, 1, 1, 1, 1, 1,
          1, 1, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1, 1,
          1, 1, 1, 1, 1, 1, 0.8, 0.8, 0.6, 0.5, 0.4, 0.3,
        ]),
      },
    ]);
  }

  if (shouldForce || !('demo-proj-1' in eng.expenses)) {
    eng.setExpenses('demo-proj-1', [
      {
        id: 'demo-dm-exp-1',
        project_id: 'demo-proj-1',
        description: 'Cloud Staging & Lakehouse Compute (36 mo)',
        category: 'Cloud',
        cost: 420000,
        sell: 525000,
        yearly_costs: [120000, 160000, 140000],
        margin_pct: 20,
        date: '2026-07-01',
      },
      {
        id: 'demo-dm-exp-2',
        project_id: 'demo-proj-1',
        description: 'Automated CDC & Schema Migration Tooling (36 mo)',
        category: 'Software',
        cost: 260000,
        sell: 338000,
        yearly_costs: [100000, 90000, 70000],
        margin_pct: 23.1,
        date: '2026-09-01',
      },
      {
        id: 'demo-dm-exp-3',
        project_id: 'demo-proj-1',
        description: 'Independent Data Reconciliation & Audit Validation',
        category: '3rd Party',
        cost: 145000,
        sell: 190000,
        yearly_costs: [45000, 55000, 45000],
        margin_pct: 23.7,
        date: '2027-07-01',
      },
      {
        id: 'demo-dm-exp-4',
        project_id: 'demo-proj-1',
        description: 'Legacy Decommissioning & Archive Storage',
        category: 'Other',
        cost: 95000,
        sell: 124000,
        yearly_costs: [0, 25000, 70000],
        margin_pct: 23.4,
        date: '2028-10-01',
      },
    ]);
  }

  if (shouldForce || !('demo-proj-1' in eng.attachments)) {
    const sample = makeTextAttachment(
      'S3T Demo Sizing Summary — 3-Year Enterprise Data Migration\nCustomer: Asean Financial Group Bhd\nDuration: 36 Months (Jul 2026 – Jun 2029) | 160 hrs/PM (20 MD/PM)\nTotal Effort: 223.7 PM | 4,474 Man-Days | 35,792 hrs\nContract: Fixed Price | Discount: 8% | Allowance: 8.66% | Risk Reserve: 8%\nNon-Labor Cost: MYR 920,000 | Sell: MYR 1,177,000\nPrepared in S3T Interactive Demo Sandbox.'
    );
    eng.setAttachments('demo-proj-1', [
      {
        id: 'demo-att-dm',
        name: '3Yr_Data_Migration_Sizing_Summary.txt',
        type: 'text/plain',
        size: sample.size,
        data: sample.data,
        uploaded_at: '2026-06-18T09:00:00.000Z',
      },
    ]);
  }

  // ── Project 2: 12-Month Enterprise ML Platform & Predictive Suite (40.9 PM / 818 MD / 6,544 hrs) ──
  if (shouldForce || !eng.configs['demo-proj-2']) {
    eng.setConfig('demo-proj-2', {
      customer_name: 'Nusantara Telco & Digital Bhd',
      project_name: 'Enterprise ML Platform & Predictive Suite (12 Months)',
      project_id_ref: 'S3T-DEMO-2026-ML12',
      contract_type: 'Time & Materials (T&M)',
      cost_currency: 'MYR',
      sell_currency: 'MYR',
      start_date: '2026-07-01',
      duration_months: 12,
      hours_per_month: 160,
      risk_reserve: 0.06,
      global_discount: 0.05,
      global_allowance: 0.0866,
      background:
        'Subscriber churn and campaign conversion rely on ad-hoc spreadsheets with no governed feature store, automated retraining, or drift monitoring.',
      solution:
        'Deliver an enterprise MLOps platform over 12 months with automated feature pipelines, churn/ARPU/propensity models, CI/CD scoring, and drift alerts.',
      approver1: 'Alex Rivera (Delivery Director)',
      approver2: 'Mei Lin Tan (VP Presales)',
      is_approved1: true,
      is_approved2: false,
    });
  }

  if (shouldForce || !('demo-proj-2' in eng.resources)) {
    eng.setResources('demo-proj-2', [
      {
        id: 'demo-ml-res-1',
        project_id: 'demo-proj-2',
        name: 'Lead ML Architect',
        code: '00S36J',
        effort: padEffort([1, 1, 0.8, 0.8, 0.6, 0.6, 0.6, 0.5, 0.5, 0.4, 0.4, 0.3]),
      },
      {
        id: 'demo-ml-res-2',
        project_id: 'demo-proj-2',
        name: 'Senior Data Scientist',
        code: '00S36I',
        effort: padEffort([0.5, 1, 1, 1, 1, 1, 1, 1, 0.8, 0.8, 0.5, 0.4]),
      },
      {
        id: 'demo-ml-res-3',
        project_id: 'demo-proj-2',
        name: 'MLOps Platform Engineer',
        code: '00S46I',
        effort: padEffort([0.5, 0.5, 1, 1, 1, 1, 1, 1, 0.8, 0.8, 0.6, 0.4]),
      },
      {
        id: 'demo-ml-res-4',
        project_id: 'demo-proj-2',
        name: 'Data Pipeline Engineer',
        code: '00S46H',
        effort: padEffort([0.5, 1, 1, 1, 0.8, 0.8, 0.6, 0.6, 0.5, 0.5, 0.4, 0.3]),
      },
      {
        id: 'demo-ml-res-5',
        project_id: 'demo-proj-2',
        name: 'Delivery Manager',
        code: '00S44I',
        effort: padEffort([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.4, 0.4]),
      },
    ]);
  }

  if (shouldForce || !('demo-proj-2' in eng.expenses)) {
    eng.setExpenses('demo-proj-2', [
      {
        id: 'demo-ml-exp-1',
        project_id: 'demo-proj-2',
        description: 'GPU Training & Feature Store Cloud Compute (12 mo)',
        category: 'Cloud',
        cost: 168000,
        sell: 210000,
        date: '2026-07-01',
      },
      {
        id: 'demo-ml-exp-2',
        project_id: 'demo-proj-2',
        description: 'MLOps Registry & Drift Monitoring License',
        category: 'Software',
        cost: 78000,
        sell: 102000,
        date: '2026-09-01',
      },
      {
        id: 'demo-ml-exp-3',
        project_id: 'demo-proj-2',
        description: 'Third-Party Model Risk & Bias Audit',
        category: '3rd Party',
        cost: 48000,
        sell: 64000,
        date: '2027-02-01',
      },
    ]);
  }

  if (shouldForce || !('demo-proj-2' in eng.attachments)) {
    const sample = makeTextAttachment(
      'S3T Demo Sizing Summary — 12-Month Enterprise ML Platform\nCustomer: Nusantara Telco & Digital Bhd\nDuration: 12 Months (Jul 2026 – Jun 2027) | 160 hrs/PM (20 MD/PM)\nTotal Effort: 40.9 PM | 818 Man-Days | 6,544 hrs\nContract: Time & Materials | Discount: 5% | Allowance: 8.66% | Risk Reserve: 6%\nNon-Labor Cost: MYR 294,000 | Sell: MYR 376,000\nPrepared in S3T Interactive Demo Sandbox.'
    );
    eng.setAttachments('demo-proj-2', [
      {
        id: 'demo-att-ml',
        name: 'ML_12Mo_Sizing_Summary.txt',
        type: 'text/plain',
        size: sample.size,
        data: sample.data,
        uploaded_at: '2026-06-15T10:30:00.000Z',
      },
    ]);
  }

  // ── Project 3: 3-Month Generative AI Enterprise Pilot (10.0 PM / 200 MD / 1,600 hrs) ──
  if (shouldForce || !eng.configs['demo-proj-3']) {
    eng.setConfig('demo-proj-3', {
      customer_name: 'Straits Commercial Bank',
      project_name: 'Generative AI Enterprise Pilot (3 Months)',
      project_id_ref: 'S3T-DEMO-2026-GENAI3',
      contract_type: 'Fixed Price (FP)',
      cost_currency: 'MYR',
      sell_currency: 'MYR',
      start_date: '2026-07-01',
      duration_months: 3,
      hours_per_month: 160,
      risk_reserve: 0.1,
      global_discount: 0,
      global_allowance: 0.0866,
      background:
        'Compliance and branch relationship teams spend hours searching internal credit policies and regulatory circulars before answering customer queries.',
      solution:
        'Deliver a 12-week enterprise RAG pilot with grounded citations, RBAC access controls, hallucination evaluation harness, red-teaming, and executive ROI case.',
      approver1: 'Alex Rivera (Delivery Director)',
      approver2: '',
      is_approved1: false,
      is_approved2: false,
    });
  }

  if (shouldForce || !('demo-proj-3' in eng.resources)) {
    eng.setResources('demo-proj-3', [
      {
        id: 'demo-genai-res-1',
        project_id: 'demo-proj-3',
        name: 'GenAI Solution Architect',
        code: '00S36J',
        effort: padEffort([1, 0.8, 0.6]),
      },
      {
        id: 'demo-genai-res-2',
        project_id: 'demo-proj-3',
        name: 'Applied LLM & RAG Engineer',
        code: '00S46I',
        effort: padEffort([1, 1, 0.8]),
      },
      {
        id: 'demo-genai-res-3',
        project_id: 'demo-proj-3',
        name: 'Full-Stack AI Engineer',
        code: '00S46H',
        effort: padEffort([0.8, 1, 1]),
      },
      {
        id: 'demo-genai-res-4',
        project_id: 'demo-proj-3',
        name: 'AI Governance & Delivery Lead',
        code: '00S44I',
        effort: padEffort([0.6, 0.7, 0.7]),
      },
    ]);
  }

  if (shouldForce || !('demo-proj-3' in eng.expenses)) {
    eng.setExpenses('demo-proj-3', [
      {
        id: 'demo-genai-exp-1',
        project_id: 'demo-proj-3',
        description: 'Enterprise LLM API & Vector DB Pilot Allocation (3 mo)',
        category: 'Cloud',
        cost: 36000,
        sell: 48000,
        date: '2026-07-01',
      },
      {
        id: 'demo-genai-exp-2',
        project_id: 'demo-proj-3',
        description: 'Guardrails & Automated Red-Teaming Suite',
        category: 'Software',
        cost: 22000,
        sell: 30000,
        date: '2026-07-15',
      },
      {
        id: 'demo-genai-exp-3',
        project_id: 'demo-proj-3',
        description: 'Security & PDPA Privacy Assessment',
        category: '3rd Party',
        cost: 28000,
        sell: 38000,
        date: '2026-08-15',
      },
    ]);
  }

  if (shouldForce || !('demo-proj-3' in eng.attachments)) {
    const sample = makeTextAttachment(
      'S3T Demo Sizing Brief — 3-Month Generative AI Pilot\nCustomer: Straits Commercial Bank\nDuration: 3 Months (Jul 2026 – Sep 2026) | 160 hrs/PM (20 MD/PM)\nTotal Effort: 10.0 PM | 200 Man-Days | 1,600 hrs\nContract: Fixed Price | Discount: 0% | Allowance: 8.66% | Risk Reserve: 10%\nNon-Labor Cost: MYR 86,000 | Sell: MYR 116,000\nPrepared in S3T Interactive Demo Sandbox.'
    );
    eng.setAttachments('demo-proj-3', [
      {
        id: 'demo-att-genai',
        name: 'GenAI_3Mo_Pilot_Brief.txt',
        type: 'text/plain',
        size: sample.size,
        data: sample.data,
        uploaded_at: '2026-06-12T09:15:00.000Z',
      },
    ]);
  }

  // ── Project 4 (Recommended #1): 18-Month Enterprise Data Governance & AI Compliance (64.7 PM / 1,294 MD / 10,352 hrs) ──
  if (shouldForce || !eng.configs['demo-proj-4']) {
    eng.setConfig('demo-proj-4', {
      customer_name: 'Meridian Holdings Bhd',
      project_name: 'Enterprise Data Governance & AI Compliance Program (18 Months)',
      project_id_ref: 'S3T-DEMO-2026-DG18',
      contract_type: 'Fixed Price (FP)',
      cost_currency: 'MYR',
      sell_currency: 'MYR',
      start_date: '2026-09-01',
      duration_months: 18,
      hours_per_month: 160,
      risk_reserve: 0.07,
      global_discount: 0.06,
      global_allowance: 0.0866,
      background:
        'Rapid growth in analytics, ML, and GenAI pilots requires unified ownership, automated PII lineage, and auditable compliance with PDPA, BNM RMiT, and AI governance guidelines.',
      solution:
        'Establish a federated governance operating model, roll out enterprise data catalog/lineage and golden-record MDM, and close external regulatory mock audits over 18 months.',
      approver1: 'Alex Rivera (Delivery Director)',
      approver2: '',
      is_approved1: false,
      is_approved2: false,
    });
  }

  if (shouldForce || !('demo-proj-4' in eng.resources)) {
    eng.setResources('demo-proj-4', [
      {
        id: 'demo-dg-res-1',
        project_id: 'demo-proj-4',
        name: 'Governance Principal',
        code: '00S44K',
        effort: padEffort([
          0.8, 0.8, 0.6, 0.5, 0.5, 0.5, 0.4, 0.4, 0.4,
          0.4, 0.4, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3,
        ]),
      },
      {
        id: 'demo-dg-res-2',
        project_id: 'demo-proj-4',
        name: 'Data Governance Architect',
        code: '00S37H',
        effort: padEffort([
          1, 1, 1, 1, 0.8, 0.8, 0.8, 0.8, 0.8,
          0.6, 0.6, 0.6, 0.5, 0.5, 0.5, 0.4, 0.4, 0.3,
        ]),
      },
      {
        id: 'demo-dg-res-3',
        project_id: 'demo-proj-4',
        name: 'MDM & Lineage Engineer',
        code: '00S36I',
        effort: padEffort([
          0.5, 0.8, 1, 1, 1, 1, 1, 1, 1,
          1, 1, 1, 0.8, 0.8, 0.6, 0.6, 0.5, 0.4,
        ]),
      },
      {
        id: 'demo-dg-res-4',
        project_id: 'demo-proj-4',
        name: 'Data Stewardship Lead',
        code: '00S44H',
        effort: padEffort([
          0.5, 0.5, 0.8, 0.8, 1, 1, 1, 1, 1,
          1, 1, 0.8, 0.8, 0.8, 0.8, 0.6, 0.6, 0.5,
        ]),
      },
      {
        id: 'demo-dg-res-5',
        project_id: 'demo-proj-4',
        name: 'Integration Developer',
        code: '00S46H',
        effort: padEffort([
          0, 0.5, 0.8, 1, 1, 1, 1, 1, 1,
          1, 1, 1, 1, 1, 0.8, 0.8, 0.6, 0.5,
        ]),
      },
    ]);
  }

  if (shouldForce || !('demo-proj-4' in eng.expenses)) {
    eng.setExpenses('demo-proj-4', [
      {
        id: 'demo-dg-exp-1',
        project_id: 'demo-proj-4',
        description: 'Enterprise Data Catalog & Lineage SaaS (18 mo)',
        category: 'Software',
        cost: 195000,
        sell: 248000,
        yearly_costs: [130000, 65000],
        margin_pct: 21.4,
        date: '2026-09-01',
      },
      {
        id: 'demo-dg-exp-2',
        project_id: 'demo-proj-4',
        description: 'MDM & Automated Data Quality Engine',
        category: 'Software',
        cost: 110000,
        sell: 142000,
        yearly_costs: [75000, 35000],
        margin_pct: 22.5,
        date: '2026-12-01',
      },
      {
        id: 'demo-dg-exp-3',
        project_id: 'demo-proj-4',
        description: 'Regulatory Readiness Audit (PDPA / BNM RMiT / AI Gov)',
        category: '3rd Party',
        cost: 65000,
        sell: 85000,
        yearly_costs: [20000, 45000],
        margin_pct: 23.5,
        date: '2027-11-01',
      },
    ]);
  }

  // ── Project 5 (Recommended #2): 9-Month Agentic AI Operations Rollout (31.8 PM / 636 MD / 5,088 hrs) ──
  if (shouldForce || !eng.configs['demo-proj-5']) {
    eng.setConfig('demo-proj-5', {
      customer_name: 'Pacific Logistics & Ports Bhd',
      project_name: 'Agentic AI Operations & Workflow Automation Rollout (9 Months)',
      project_id_ref: 'S3T-DEMO-2026-AG9',
      contract_type: 'Capped T&M',
      cost_currency: 'MYR',
      sell_currency: 'MYR',
      start_date: '2026-10-01',
      duration_months: 9,
      hours_per_month: 160,
      risk_reserve: 0.08,
      global_discount: 0.12,
      global_allowance: 0.05,
      background:
        'Manual port exception triage, customs ticket routing, and ERP invoice reconciliation create multi-day SLA backlogs under tight operating margins.',
      solution:
        'Deploy multi-agent workflow orchestration connected via audited MCP connectors to ERP, WMS, and ITSM with human-in-the-loop approvals and token FinOps controls.',
      approver1: 'Alex Rivera (Delivery Director)',
      approver2: 'Mei Lin Tan (VP Presales)',
      is_approved1: true,
      is_approved2: true,
    });
  }

  if (shouldForce || !('demo-proj-5' in eng.resources)) {
    eng.setResources('demo-proj-5', [
      {
        id: 'demo-ag-res-1',
        project_id: 'demo-proj-5',
        name: 'Principal Agentic Architect',
        code: '00S36J',
        effort: padEffort([1, 0.8, 0.8, 0.6, 0.6, 0.5, 0.5, 0.4, 0.3]),
      },
      {
        id: 'demo-ag-res-2',
        project_id: 'demo-proj-5',
        name: 'Senior AI Integration Engineer',
        code: '00S46I',
        effort: padEffort([0.8, 1, 1, 1, 1, 1, 0.8, 0.6, 0.5]),
      },
      {
        id: 'demo-ag-res-3',
        project_id: 'demo-proj-5',
        name: 'Backend & MCP Connector Engineer',
        code: '00S46H',
        effort: padEffort([0.5, 1, 1, 1, 1, 1, 0.8, 0.6, 0.5]),
      },
      {
        id: 'demo-ag-res-4',
        project_id: 'demo-proj-5',
        name: 'QA & Safety Red-Team Engineer',
        code: '00S36H',
        effort: padEffort([0.3, 0.5, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.6]),
      },
      {
        id: 'demo-ag-res-5',
        project_id: 'demo-proj-5',
        name: 'Delivery PM',
        code: '00S44I',
        effort: padEffort([0.5, 0.5, 0.6, 0.6, 0.6, 0.6, 0.6, 0.5, 0.5]),
      },
    ]);
  }

  if (shouldForce || !('demo-proj-5' in eng.expenses)) {
    eng.setExpenses('demo-proj-5', [
      {
        id: 'demo-ag-exp-1',
        project_id: 'demo-proj-5',
        description: 'Production LLM Inference & Observability (9 mo)',
        category: 'Cloud',
        cost: 118000,
        sell: 136000,
        date: '2026-10-01',
      },
      {
        id: 'demo-ag-exp-2',
        project_id: 'demo-proj-5',
        description: 'Enterprise MCP/API Gateway & Secrets Vault',
        category: 'Software',
        cost: 54000,
        sell: 64000,
        date: '2026-11-01',
      },
      {
        id: 'demo-ag-exp-3',
        project_id: 'demo-proj-5',
        description: 'Agentic Security & Guardrail Penetration Audit',
        category: '3rd Party',
        cost: 45000,
        sell: 54000,
        date: '2027-03-01',
      },
    ]);
  }

  if (shouldForce || !('demo-proj-5' in eng.attachments)) {
    const sample = makeTextAttachment(
      'Agentic AI Operations Risk & Margin Stress-Test Brief\nCustomer: Pacific Logistics & Ports Bhd\nDuration: 9 Months | 31.8 PM | 636 Man-Days | 5,088 hrs\nDiscount: 12% | Allowance: 5% | Risk Reserve: 8%\nBlocker: Waiting for ERP/WMS sandbox MCP credentials (WBS 1.2).\nUse S3T Simulator presets to test scope-creep & offshore margin recovery.'
    );
    eng.setAttachments('demo-proj-5', [
      {
        id: 'demo-att-ag',
        name: 'Agentic_AI_9Mo_Risk_Brief.txt',
        type: 'text/plain',
        size: sample.size,
        data: sample.data,
        uploaded_at: '2026-06-09T10:15:00.000Z',
      },
    ]);
  }

  // ── Milestones, RAID Log, Pricing Snapshots & RFP Document Vault (v3) ──
  if (shouldForce || !('demo-proj-1' in eng.milestones)) {
    eng.setMilestones('demo-proj-1', [
      { id: 'demo-dm-ms-1', project_id: 'demo-proj-1', name: 'Program Mobilization & Charter', phase: 'Year 1', billing_month: 1, percentage: 15, status: 'paid', deliverable: 'Signed Charter & Governance Plan' },
      { id: 'demo-dm-ms-2', project_id: 'demo-proj-1', name: 'Landing Zone & Architecture Sign-Off', phase: 'Year 1', billing_month: 6, percentage: 15, status: 'invoiced', deliverable: 'Approved Cloud Landing Zone' },
      { id: 'demo-dm-ms-3', project_id: 'demo-proj-1', name: 'Wave 1 Non-Core Go-Live', phase: 'Year 1', billing_month: 12, percentage: 15, status: 'planned', deliverable: 'Wave 1 Parallel Validation' },
      { id: 'demo-dm-ms-4', project_id: 'demo-proj-1', name: 'Wave 2 Core Banking Cutover', phase: 'Year 2', billing_month: 20, percentage: 20, status: 'planned', deliverable: 'Zero-Downtime Reconciliation' },
      { id: 'demo-dm-ms-5', project_id: 'demo-proj-1', name: 'Wave 3 ERP & Regulatory Sign-Off', phase: 'Year 2–3', billing_month: 28, percentage: 20, status: 'planned', deliverable: 'Audit & Lineage Evidence Pack' },
      { id: 'demo-dm-ms-6', project_id: 'demo-proj-1', name: 'Final Decommission & Hypercare', phase: 'Year 3', billing_month: 36, percentage: 15, status: 'planned', deliverable: 'BAU Handover Certificate' },
    ]);
  }
  if (shouldForce || !('demo-proj-2' in eng.milestones)) {
    eng.setMilestones('demo-proj-2', [
      { id: 'demo-ml-ms-1', project_id: 'demo-proj-2', name: 'Discovery & Feature Store Kickoff', phase: 'Phase 1', billing_month: 1, percentage: 20, status: 'paid', deliverable: 'KPI & Data Readiness Report' },
      { id: 'demo-ml-ms-2', project_id: 'demo-proj-2', name: 'Feature Pipelines & Model Baseline', phase: 'Phase 2', billing_month: 4, percentage: 25, status: 'planned', deliverable: 'Feature Store & Backtest Report' },
      { id: 'demo-ml-ms-3', project_id: 'demo-proj-2', name: 'MLOps CI/CD & Shadow Rollout', phase: 'Phase 3', billing_month: 8, percentage: 30, status: 'planned', deliverable: 'Champion-Challenger Eval' },
      { id: 'demo-ml-ms-4', project_id: 'demo-proj-2', name: 'Production Cutover & Drift Ops', phase: 'Phase 4', billing_month: 12, percentage: 25, status: 'planned', deliverable: 'Retraining Runbooks & Handover' },
    ]);
  }
  if (shouldForce || !('demo-proj-3' in eng.milestones)) {
    eng.setMilestones('demo-proj-3', [
      { id: 'demo-ga-ms-1', project_id: 'demo-proj-3', name: 'Pilot Kickoff & Corpus Setup', phase: 'Month 1', billing_month: 1, percentage: 40, status: 'paid', deliverable: 'RAG Prototype & Guardrails' },
      { id: 'demo-ga-ms-2', project_id: 'demo-proj-3', name: 'Eval Harness & User UAT', phase: 'Month 2', billing_month: 2, percentage: 30, status: 'planned', deliverable: 'Red-Team & UAT Sign-Off' },
      { id: 'demo-ga-ms-3', project_id: 'demo-proj-3', name: 'Executive Readout & Business Case', phase: 'Month 3', billing_month: 3, percentage: 30, status: 'planned', deliverable: 'ROI & Production Roadmap' },
    ]);
  }
  if (shouldForce || !('demo-proj-4' in eng.milestones)) {
    eng.setMilestones('demo-proj-4', [
      { id: 'demo-dg-ms-1', project_id: 'demo-proj-4', name: 'Governance Charter & RACI', phase: 'Phase 1', billing_month: 1, percentage: 20, status: 'planned', deliverable: 'Signed Governance Operating Model' },
      { id: 'demo-dg-ms-2', project_id: 'demo-proj-4', name: 'Catalog & Lineage Rollout', phase: 'Phase 2', billing_month: 8, percentage: 30, status: 'planned', deliverable: 'Automated PII Lineage' },
      { id: 'demo-dg-ms-3', project_id: 'demo-proj-4', name: 'MDM Golden Record Live', phase: 'Phase 2', billing_month: 14, percentage: 30, status: 'planned', deliverable: 'DQ Rules & MDM Sign-Off' },
      { id: 'demo-dg-ms-4', project_id: 'demo-proj-4', name: 'Mock Audit Closure', phase: 'Phase 3', billing_month: 18, percentage: 20, status: 'planned', deliverable: 'PDPA / BNM RMiT Readiness' },
    ]);
  }
  if (shouldForce || !('demo-proj-5' in eng.milestones)) {
    eng.setMilestones('demo-proj-5', [
      { id: 'demo-ag-ms-1', project_id: 'demo-proj-5', name: 'Agent Design & MCP Build', phase: 'Phase 1', billing_month: 1, percentage: 25, status: 'invoiced', deliverable: 'Permission Matrix & Connectors' },
      { id: 'demo-ag-ms-2', project_id: 'demo-proj-5', name: 'Multi-Agent HITL & Safety Suite', phase: 'Phase 2', billing_month: 5, percentage: 40, status: 'planned', deliverable: 'Red-Team & Escalation Queues' },
      { id: 'demo-ag-ms-3', project_id: 'demo-proj-5', name: 'Shadow Ops & Token FinOps', phase: 'Phase 3', billing_month: 9, percentage: 35, status: 'planned', deliverable: 'Production Runbooks & Handover' },
    ]);
  }

  if (shouldForce || !('demo-proj-1' in eng.raidItems)) {
    eng.setRaidItems('demo-proj-1', [
      { id: 'demo-dm-r1', project_id: 'demo-proj-1', type: 'Risk', title: 'Legacy mainframe schema drift delays Wave 2 factory', description: 'Undocumented COBOL copybooks and batch jobs could add mapping rework.', owner: 'Lead Migration Architect', probability: 45, cost_impact: 420000, mitigation: 'Run automated profiling in Wave 1 and freeze schema 6 weeks before cutover.', status: 'Open', include_in_sow: true, source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt' },
      { id: 'demo-dm-r2', project_id: 'demo-proj-1', type: 'Risk', title: 'Extended dual-run window increases cloud staging spend', description: 'Regulatory sign-off delays could extend parallel infrastructure by 2–3 months.', owner: 'Program Director', probability: 35, cost_impact: 360000, mitigation: 'Set automated staging shutdown schedules and cap dual-run SLA.', status: 'Open', include_in_sow: true },
      { id: 'demo-dm-r3', project_id: 'demo-proj-1', type: 'Risk', title: 'Data cleansing defects in 7-year historical archive', description: 'Missing keys and encoding issues may stall reconciliation.', owner: 'DQ & Recon Lead', probability: 50, cost_impact: 300000, mitigation: 'Stand up exception triage sprints with source business SMEs.', status: 'Open', include_in_sow: true },
      { id: 'demo-dm-r4', project_id: 'demo-proj-1', type: 'Assumption', title: 'Client SMEs review schema mappings within 5 business days', description: 'Timely sign-off is required to keep wave factory throughput on schedule.', owner: 'Client Data Owner', probability: 0, cost_impact: 0, mitigation: 'Escalate overdue approvals via weekly steering review.', status: 'Open', include_in_sow: true },
      { id: 'demo-dm-r5', project_id: 'demo-proj-1', type: 'Dependency', title: 'InfoSec firewall & KMS approvals prior to Month 2', description: 'Network peering must be cleared before CDC pipelines can deploy.', owner: 'Client InfoSec', probability: 0, cost_impact: 0, mitigation: 'Submit change tickets 3 weeks ahead of sprint start.', status: 'Open', include_in_sow: true },
    ]);
  }
  if (shouldForce || !('demo-proj-2' in eng.raidItems)) {
    eng.setRaidItems('demo-proj-2', [
      { id: 'demo-ml-r1', project_id: 'demo-proj-2', type: 'Risk', title: 'Label leakage or seasonal drift degrades churn accuracy', description: 'Incomplete historical campaign logs could inflate offline AUC.', owner: 'Senior Data Scientist', probability: 35, cost_impact: 140000, mitigation: 'Time-based backtesting & champion-challenger shadow evaluation.', status: 'Open', include_in_sow: true },
      { id: 'demo-ml-r2', project_id: 'demo-proj-2', type: 'Assumption', title: 'GPU quota approved in target cloud region before Month 2', description: 'Training pipelines assume reserved A10/L4 capacity.', owner: 'Client Cloud Ops', probability: 0, cost_impact: 0, mitigation: 'Fallback to spot training clusters with checkpointing.', status: 'Open', include_in_sow: true },
    ]);
  }
  if (shouldForce || !('demo-proj-3' in eng.raidItems)) {
    eng.setRaidItems('demo-proj-3', [
      { id: 'demo-ga-r1', project_id: 'demo-proj-3', type: 'Risk', title: 'Hallucinations on conflicting legacy policy PDFs', description: 'Outdated circulars in corpus may lower citation faithfulness.', owner: 'GenAI Architect', probability: 40, cost_impact: 60000, mitigation: 'Enforce curated golden corpus, metadata dates, and eval harness gates.', status: 'Open', include_in_sow: true },
      { id: 'demo-ga-r2', project_id: 'demo-proj-3', type: 'Assumption', title: 'Pilot limited to 50 internal users & non-PII policy corpus', description: 'Production customer-facing rollout is scoped as Phase 2.', owner: 'Straits Risk Lead', probability: 0, cost_impact: 0, mitigation: 'Document explicitly as SOW boundary.', status: 'Open', include_in_sow: true },
    ]);
  }
  if (shouldForce || !('demo-proj-4' in eng.raidItems)) {
    eng.setRaidItems('demo-proj-4', [
      { id: 'demo-dg-r1', project_id: 'demo-proj-4', type: 'Risk', title: 'Low business unit adoption of stewardship workflows', description: 'Data owners without KPI incentives may delay DQ remediation.', owner: 'Governance Principal', probability: 45, cost_impact: 180000, mitigation: 'Tie stewardship scorecards to executive steering governance.', status: 'Open', include_in_sow: true },
    ]);
  }
  if (shouldForce || !('demo-proj-5' in eng.raidItems)) {
    eng.setRaidItems('demo-proj-5', [
      { id: 'demo-ag-r1', project_id: 'demo-proj-5', type: 'Risk', title: 'Unbounded agent loop inflates LLM token spend', description: 'Multi-step retries under complex ERP errors may exceed FinOps budget.', owner: 'Agentic Architect', probability: 40, cost_impact: 110000, mitigation: 'Hard max-step limits, semantic caching, and per-task token circuit breakers.', status: 'Open', include_in_sow: true },
      { id: 'demo-ag-r2', project_id: 'demo-proj-5', type: 'Issue', title: 'Waiting for ERP/WMS sandbox MCP credentials', description: 'Blocks connector integration tests in WBS 1.2.', owner: 'Client IT Security', probability: 0, cost_impact: 0, mitigation: 'Run mock contract tests while escalating sandbox access.', status: 'Open', include_in_sow: false },
    ]);
  }

  if (shouldForce || !('demo-proj-1' in eng.snapshots)) {
    eng.setSnapshots('demo-proj-1', [
      {
        id: 'demo-dm-snap-2',
        project_id: 'demo-proj-1',
        version: 'v2.0 BAFO',
        label: 'v2.0 BAFO — Fixed Price (FP)',
        notes: 'Added 8% strategic discount & locked 8% risk reserve for steering sign-off.',
        created_at: '2026-06-18T10:00:00.000Z',
        contract_type: 'Fixed Price (FP)',
        duration_months: 36,
        global_discount: 0.08,
        global_allowance: 0.0866,
        risk_reserve: 0.08,
        total_pm: 223.7,
        total_man_days: 4474,
        total_hours: 35792,
        blended_day_rate: 2259,
        labor_revenue: 10106201,
        expense_revenue: 1177000,
        total_revenue: 11283201,
        base_cost: 6436327,
        risk_buffer: 514906,
        total_cost: 6951233,
        margin: 4331968,
        margin_pct: 0.3839,
      },
      {
        id: 'demo-dm-snap-1',
        project_id: 'demo-proj-1',
        version: 'v1.0 Initial',
        label: 'v1.0 Initial — Fixed Price (FP)',
        notes: 'Initial list-price budget submission (3% disc, 5% risk reserve).',
        created_at: '2026-06-08T14:30:00.000Z',
        contract_type: 'Fixed Price (FP)',
        duration_months: 36,
        global_discount: 0.03,
        global_allowance: 0.0866,
        risk_reserve: 0.05,
        total_pm: 223.7,
        total_man_days: 4474,
        total_hours: 35792,
        blended_day_rate: 2382,
        labor_revenue: 10655451,
        expense_revenue: 1177000,
        total_revenue: 11832451,
        base_cost: 6436327,
        risk_buffer: 321816,
        total_cost: 6758143,
        margin: 5074308,
        margin_pct: 0.4288,
      },
    ]);
  }
  if (shouldForce || !('demo-proj-5' in eng.snapshots)) {
    eng.setSnapshots('demo-proj-5', [
      {
        id: 'demo-ag-snap-1',
        project_id: 'demo-proj-5',
        version: 'v1.0 Competitive',
        label: 'v1.0 Competitive — Capped T&M',
        notes: 'Tight-margin entry bid (12% disc, 5% allow, 8% risk reserve).',
        created_at: '2026-06-09T09:00:00.000Z',
        contract_type: 'Capped T&M',
        duration_months: 9,
        global_discount: 0.12,
        global_allowance: 0.05,
        risk_reserve: 0.08,
        total_pm: 31.8,
        total_man_days: 636,
        total_hours: 5088,
        blended_day_rate: 1936,
        labor_revenue: 1231195,
        expense_revenue: 254000,
        total_revenue: 1485195,
        base_cost: 937840,
        risk_buffer: 75027,
        total_cost: 1012867,
        margin: 472328,
        margin_pct: 0.318,
      },
    ]);
  }

  if (shouldForce || !('demo-proj-1' in eng.documents)) {
    const rfpText = `RFP Ref: AFG-RFP-2026-DM01 — Enterprise Data Migration & Lakehouse Modernization

Section 1: Background & Objectives
Migrate 140+ legacy database tables and ERP datasets into a governed cloud lakehouse over 36 months with zero unscheduled downtime.

Section 2: Technical Requirements
2.1 Design hub-and-spoke cloud landing zone with KMS encryption and FinOps tagging controls.
2.2 Implement automated CDC pipelines and schema drift detection for core transactional workloads.
2.3 Deliver automated data quality profiling, row-count reconciliation, and column-level lineage.
2.4 Ensure full compliance with PDPA and BNM RMiT regulatory security guidelines.
2.5 Support dual-run parallel validation rehearsals and legacy system decommissioning.

Section 3: Governance, Risks & Assumptions
Risk: Delayed mainframe access permissions may impact Wave 2 migration factory schedule.
Dependency: Client InfoSec team must approve network peering and firewall requests within 10 business days.
Assumption: Source business SMEs will be available for data mapping sign-offs each wave.
Penalty / SLA: Cutover downtime exceeding agreed maintenance window may trigger SLA penalty clauses.

Section 4: Proposed Billing Milestones
Payment Milestone 1: 15% on Mobilization & Charter (Month 1)
Payment Milestone 2: 20% on Landing Zone Sign-Off (Month 6)
Payment Milestone 3: 30% on Wave 2 Core Cutover (Month 20)
Payment Milestone 4: 20% on Regulatory Reconciliation Sign-Off (Month 28)
Payment Milestone 5: 15% on Final Decommissioning & Handover (Month 36)`;

    const respText = `RFP Response: Enterprise Data Migration Delivery Proposal (v2.0 BAFO)

Phase 1: Discovery, Landing Zone & Wave 1 (1,524 man-days)
Deliver hub-and-spoke cloud landing zone with KMS encryption, IAM guardrails, and FinOps tagging controls.
Build automated CDC pipelines with schema drift handlers and Wave 1 non-core migration validation.

Phase 2: Core Banking & ERP Migration Factory (1,912 man-days)
Execute Wave 2 core ledger and Wave 3 ERP historical backfill with zero-downtime CDC cutover.
Implement automated data quality profiling, row-count reconciliation, and column-level lineage certification aligned with PDPA and BNM RMiT.

Phase 3: Regulatory Cutover, Decommission & Hypercare (1,038 man-days)
Run dual-run parallel validation rehearsals, DR failover drills, and regulatory audit sign-offs.
Complete legacy system decommissioning, runbooks, and 24/7 hypercare transition.

Key Proposal Assumptions & Risk Mitigations:
Assumption: Client grants dedicated access to mainframe and staging environments prior to Month 2.
Assumption: Business SMEs sign off schema mapping packs within 5 business days per wave.
Risk: Data quality defects in legacy historical archives could require remediation sprints.
Dependency: Third-party InfoSec and BNM RMiT compliance auditors scheduled before Wave 3 cutover.

Commercial Billing Schedule:
Milestone 1: 15% upon Program Mobilization (Month 1)
Milestone 2: 15% upon Landing Zone & Architecture Sign-Off (Month 6)
Milestone 3: 15% upon Wave 1 Go-Live (Month 12)
Milestone 4: 20% upon Wave 2 Core Cutover (Month 20)
Milestone 5: 20% upon Wave 3 & Regulatory Sign-Off (Month 28)
Milestone 6: 15% upon Final Decommission & Hypercare (Month 36)`;

    eng.setDocuments('demo-proj-1', [
      {
        id: 'demo-doc-dm-resp',
        project_id: 'demo-proj-1',
        name: 'AFG_3Yr_Data_Migration_RFP_Response_v2.0.txt',
        category: 'RFP Response',
        version: 'v2.0 BAFO',
        owner: 'Demo User (Lead Architect)',
        status: 'Submitted',
        mime_type: 'text/plain',
        size: respText.length,
        uploaded_at: '2026-06-18T08:30:00.000Z',
        notes: 'Final technical & commercial RFP response aligned with 4,474 MD baseline.',
        extracted_text: respText,
      },
      {
        id: 'demo-doc-dm-rfp',
        project_id: 'demo-proj-1',
        name: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
        category: 'RFP',
        version: 'v1.2',
        owner: 'Asean Financial Procurement',
        status: 'Approved',
        mime_type: 'text/plain',
        size: rfpText.length,
        uploaded_at: '2026-06-05T09:00:00.000Z',
        notes: 'Client-issued RFP including technical requirements, SLA clauses & billing schedule.',
        extracted_text: rfpText,
        parsed_at: '2026-06-06T10:15:00.000Z',
      },
    ]);
  }
  if (shouldForce || !('demo-proj-2' in eng.documents)) {
    const mlRfp = `RFP Ref: NTD-RFP-2026-ML — Enterprise ML Platform & Predictive Suite (12 Months)

Phase 1: Discovery & Feature Store (200 man-days)
Deliver automated online/offline feature store with 120+ telco subscriber features.

Phase 2: Model Training & Validation (240 man-days)
Implement churn, ARPU, and propensity models with explainability and bias diagnostics.

Phase 3: MLOps CI/CD & Rollout (378 man-days)
Deploy containerized inference endpoints, shadow A/B testing, and automated drift retraining.

Risk: Incomplete historical campaign logs may reduce offline validation precision.
Assumption: Cloud GPU quotas approved prior to Month 2 kickoff.
Payment Milestone 1: 20% upon Kickoff (Month 1)
Payment Milestone 2: 25% upon Feature Store Sign-Off (Month 4)
Payment Milestone 3: 30% upon Shadow Rollout (Month 8)
Payment Milestone 4: 25% upon Production Cutover (Month 12)`;
    eng.setDocuments('demo-proj-2', [
      {
        id: 'demo-doc-ml-rfp',
        project_id: 'demo-proj-2',
        name: 'Nusantara_Telco_ML_Platform_RFP.txt',
        category: 'RFP',
        version: 'v1.0',
        owner: 'Alex Rivera (Sales Lead)',
        status: 'In Review',
        mime_type: 'text/plain',
        size: mlRfp.length,
        uploaded_at: '2026-06-04T11:00:00.000Z',
        notes: '12-month T&M predictive analytics & MLOps RFP.',
        extracted_text: mlRfp,
      },
    ]);
  }
  if (shouldForce || !('demo-proj-3' in eng.documents)) {
    const gaRfp = `RFP Ref: SCB-RFP-2026-GENAI — Generative AI Enterprise Knowledge Pilot (3 Months)

Section 1: Pilot Scope
Build a 3-month enterprise RAG assistant over internal credit policies with RBAC citations and PDPA compliance.

Section 2: Safety & Evaluation
Implement automated hallucination evaluation harness, prompt-injection red-teaming, and SSO pilot portal for 50 users.
Risk: Conflicting outdated circulars could degrade answer faithfulness.
Assumption: Non-PII policy corpus only during pilot phase.`;
    const gaResp = `RFP Response: Straits Bank GenAI Pilot Proposal (3 Months, 200 man-days)

Phase 1: Use-Case Scoping & RAG Prototype (70 man-days)
Design RBAC citation architecture and build hybrid vector/keyword RAG assistant over internal credit policies.

Phase 2: Guardrails, Eval Harness & UAT (70 man-days)
Implement automated hallucination evaluation harness, prompt-injection red-teaming, and SSO pilot portal for 50 users aligned with PDPA.

Phase 3: Executive Pilot & Business Case (60 man-days)
Run controlled pilot telemetry, token cost economics, and production scale roadmap.

Payment Milestone 1: 40% upon Kickoff (Month 1)
Payment Milestone 2: 30% upon UAT Sign-Off (Month 2)
Payment Milestone 3: 30% upon Executive Readout (Month 3)`;
    eng.setDocuments('demo-proj-3', [
      {
        id: 'demo-doc-ga-resp',
        project_id: 'demo-proj-3',
        name: 'Straits_Bank_GenAI_Pilot_RFP_Response.txt',
        category: 'RFP Response',
        version: 'v1.0',
        owner: 'Demo User',
        status: 'Submitted',
        mime_type: 'text/plain',
        size: gaResp.length,
        uploaded_at: '2026-06-12T10:00:00.000Z',
        extracted_text: gaResp,
      },
      {
        id: 'demo-doc-ga-rfp',
        project_id: 'demo-proj-3',
        name: 'Straits_Bank_GenAI_Pilot_RFP.txt',
        category: 'RFP',
        version: 'v1.0',
        owner: 'Straits Innovation Team',
        status: 'Approved',
        mime_type: 'text/plain',
        size: gaRfp.length,
        uploaded_at: '2026-06-03T09:00:00.000Z',
        extracted_text: gaRfp,
      },
    ]);
  }

  if (shouldForce || !('demo-proj-1' in eng.complianceRows)) {
    eng.setComplianceRows('demo-proj-1', [
      {
        id: 'demo-cmp-h1',
        project_id: 'demo-proj-1',
        row_no: '',
        section: 'SKOP AM / GENERAL SCOPE',
        requirement: 'SKOP AM / GENERAL SCOPE',
        priority: 'I',
        status: 'Noted',
        response: '',
        reference: '',
        is_section_header: true,
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-1',
        project_id: 'demo-proj-1',
        row_no: '1.1',
        section: 'SKOP AM / GENERAL SCOPE',
        requirement: 'Petender hendaklah melaksanakan keseluruhan skop migrasi data 140+ pangkalan data legasi ke platform cloud baharu dalam tempoh 36 bulan / Tenderer must execute full migration across 140+ legacy databases within 36 months.',
        priority: 'M',
        status: 'Comply',
        response: 'Comply. Structured 3-wave migration factory across 36 months with parallel reconciliation and dedicated cutover PMO.',
        reference: 'Lampiran T3 Sec 2.1',
        owner: 'Program Director',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-2',
        project_id: 'demo-proj-1',
        row_no: '1.2',
        section: 'SKOP AM / GENERAL SCOPE',
        requirement: 'Petender hendaklah menyediakan jadual pelaksanaan terperinci (WBS & Gantt) serta pelan pengurusan perubahan / Provide detailed WBS, Gantt schedule and change management plan.',
        priority: 'M',
        status: 'Comply',
        response: 'Comply. 12-element WBS reconciled to 4,474 MD effort baseline and embedded in Gantt timeline.',
        reference: 'Lampiran T1 & T8',
        owner: 'Delivery PM',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-3',
        project_id: 'demo-proj-1',
        row_no: '1.3',
        section: 'SKOP AM / GENERAL SCOPE',
        requirement: 'Petender perlu menyenaraikan pengalaman sekurang-kurangnya 3 projek migrasi data berskala enterprise dalam tempoh 5 tahun lepas / Minimum 3 enterprise data migration references in past 5 years.',
        priority: 'M',
        status: 'Comply',
        response: 'Comply. 4 completed regional banking & GLC migration references included with client sign-off letters.',
        reference: 'Lampiran T2 & T2(a)',
        owner: 'Sales Lead',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-4',
        project_id: 'demo-proj-1',
        row_no: '1.4',
        section: 'SKOP AM / GENERAL SCOPE',
        requirement: 'Program latihan pensijilan rasmi dan pemindahan teknologi kepada sekurang-kurangnya 20 kakitangan pelanggan / Certified training and knowledge transfer for minimum 20 client staff.',
        priority: 'O',
        status: 'Comply',
        response: 'Comply. Hands-on labs, runbooks, and certification vouchers budgeted for 24 client engineers.',
        reference: 'Lampiran T9 Sec 3',
        owner: 'Change Lead',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-h2',
        project_id: 'demo-proj-1',
        row_no: '',
        section: 'DATA MIGRATION & ARCHITECTURE',
        requirement: 'DATA MIGRATION & ARCHITECTURE',
        priority: 'I',
        status: 'Noted',
        response: '',
        reference: '',
        is_section_header: true,
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-5',
        project_id: 'demo-proj-1',
        row_no: '2.1',
        section: 'DATA MIGRATION & ARCHITECTURE',
        requirement: 'Seni bina mesti menyokong replikasi CDC hampir masa nyata (zero-downtime) bagi jadual transaksi teras ERP dan lejar / Near real-time CDC replication for core ERP and ledger tables.',
        priority: 'M',
        status: 'Comply',
        response: 'Comply. Automated CDC pipeline with idempotent checkpointing and automated drift detection deployed in Wave 1.',
        reference: 'Lampiran T3 Sec 4.2',
        owner: 'Principal Architect',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-6',
        project_id: 'demo-proj-1',
        row_no: '2.2',
        section: 'DATA MIGRATION & ARCHITECTURE',
        requirement: 'Rekonsiliasi automatik row-count, checksum dan kolumnar bagi 100% rekod yang dimigrasi dengan audit trail / Automated row-count, checksum and column-level reconciliation for 100% of records.',
        priority: 'M',
        status: 'Comply',
        response: 'Comply. Independent reconciliation harness generates immutable cryptographic parity certificates per wave.',
        reference: 'Lampiran T3 Sec 4.5',
        owner: 'QA Lead',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-7',
        project_id: 'demo-proj-1',
        row_no: '2.3',
        section: 'DATA MIGRATION & ARCHITECTURE',
        requirement: 'Pemprofilan kualiti data dan pembersihan rekod sejarah 7 tahun termasuk pengekodan aksara legasi / Data quality profiling and cleansing for 7-year historical archive incl. legacy encoding.',
        priority: 'M',
        status: 'Partially Comply',
        response: 'Partially Comply. Automated cleansing handles 95% of rule violations; manual business-steward adjudication required for ambiguous legacy free-text fields.',
        reference: 'Lampiran T3 Sec 4.3',
        owner: 'DQ Lead',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
        risk_note: 'Ambiguous legacy records may require client data steward SLA and remediation sprint.',
      },
      {
        id: 'demo-cmp-8',
        project_id: 'demo-proj-1',
        row_no: '2.4',
        section: 'DATA MIGRATION & ARCHITECTURE',
        requirement: 'Sokongan arkib tidak boleh ubah (WORM) dan pengurangan kos storan automatik selepas migrasi / Immutable WORM archive with automated lifecycle tiering.',
        priority: 'M',
        status: 'Comply',
        response: 'Comply. Object-lock retention policies enforced for 7 years with automated cold-tier transitions.',
        reference: 'Lampiran T4 & T5',
        owner: 'Cloud Engineer',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-9',
        project_id: 'demo-proj-1',
        row_no: '2.5',
        section: 'DATA MIGRATION & ARCHITECTURE',
        requirement: 'Integrasi dua hala masa nyata dengan sistem mainframe COBOL proprietari tanpa API moden / Bi-directional real-time sync with legacy COBOL mainframe without modern APIs.',
        priority: 'O',
        status: 'Non-Comply',
        response: 'Non-Comply (Alternative Offered). Legacy mainframe lacks CDC hooks; we propose hourly batch flat-file staging via secure SFTP gateway instead.',
        reference: 'Lampiran T3 Sec 4.8',
        owner: 'Integration Lead',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
        risk_note: 'Mainframe real-time sync unsupported natively; hourly batch fallback requires client acceptance.',
      },
      {
        id: 'demo-cmp-h3',
        project_id: 'demo-proj-1',
        row_no: '',
        section: 'SECURITY, SLA & GOVERNANCE',
        requirement: 'SECURITY, SLA & GOVERNANCE',
        priority: 'I',
        status: 'Noted',
        response: '',
        reference: '',
        is_section_header: true,
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-10',
        project_id: 'demo-proj-1',
        row_no: '3.1',
        section: 'SECURITY, SLA & GOVERNANCE',
        requirement: 'Pematuhan penuh Akta Perlindungan Data Peribadi (PDPA) Malaysia, RMiT BNM dan penyulitan KMS AES-256 / Full compliance with Malaysia PDPA, BNM RMiT and AES-256 KMS encryption.',
        priority: 'M',
        status: 'Comply',
        response: 'Comply. Data residency locked to Malaysia region, customer-managed KMS keys, and full RMiT audit logging.',
        reference: 'Lampiran T3 Sec 6.1',
        owner: 'Security Architect',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-11',
        project_id: 'demo-proj-1',
        row_no: '3.2',
        section: 'SECURITY, SLA & GOVERNANCE',
        requirement: 'Pengujian keselamatan bebas (VAPT / Pen-Test) sebelum Go-Live setiap gelombang migrasi / Independent VAPT before each wave Go-Live.',
        priority: 'M',
        status: 'Comply',
        response: 'Comply. CREST-certified independent penetration testing budgeted in Procurement prior to Waves 1, 2 & 3.',
        reference: 'Lampiran T3 Sec 6.4',
        owner: 'Security Architect',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-12',
        project_id: 'demo-proj-1',
        row_no: '3.3',
        section: 'SECURITY, SLA & GOVERNANCE',
        requirement: 'Ujian pemulihan bencana (DR Failover) selari dengan RTO ≤ 2 jam dan RPO ≤ 15 minit serta laporan sign-off rasmi / Parallel DR failover validation meeting RTO ≤ 2h & RPO ≤ 15m.',
        priority: 'M',
        status: 'Pending',
        response: '',
        reference: '',
        owner: 'Infra Lead',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
      },
      {
        id: 'demo-cmp-13',
        project_id: 'demo-proj-1',
        row_no: '3.4',
        section: 'SECURITY, SLA & GOVERNANCE',
        requirement: 'Sokongan Hypercare 24×7 dengan SLA respons P1 ≤ 30 minit selama 6 bulan selepas Wave 3 / 24×7 Hypercare support with P1 ≤ 30 min SLA for 6 months post Wave 3.',
        priority: 'M',
        status: 'Partially Comply',
        response: 'Partially Comply. 24×7 P1 response ≤ 30 min included for 3 months post Wave 3; months 4–6 proposed at business-hours + on-call unless optional SLA pack is selected.',
        reference: 'Lampiran T10 Sec 2',
        owner: 'Support Manager',
        source_doc: 'AFG_3Yr_Data_Migration_RFP_v1.2.txt',
        risk_note: 'Extended 6-month 24×7 Hypercare carries incremental standby manpower cost (~RM 180k).',
      },
    ]);
  }

  if (shouldForce || !('demo-proj-1' in eng.approvalLogs)) {
    eng.setApprovalLogs('demo-proj-1', [
      {
        id: 'demo-dm-audit-2',
        project_id: 'demo-proj-1',
        timestamp: '2026-06-18T10:30:00.000Z',
        actor: 'Mei Lin Tan (VP Presales)',
        gate: 'Commercial Ops / VP Presales',
        action: 'approved',
        margin_pct: 0.3839,
        revenue: 11283201,
        note: 'Commercial terms cleared for BAFO v2.0 submission (Principal Architect tier aligned to 00S37K).',
      },
      {
        id: 'demo-dm-audit-1',
        project_id: 'demo-proj-1',
        timestamp: '2026-06-17T15:10:00.000Z',
        actor: 'Alex Rivera (Delivery Director)',
        gate: 'Delivery Lead',
        action: 'approved',
        margin_pct: 0.3839,
        revenue: 11283201,
        note: 'Wave 1–3 staffing and 4,474 MD effort baseline verified.',
      },
    ]);
  }
  if (shouldForce || !('demo-proj-5' in eng.approvalLogs)) {
    eng.setApprovalLogs('demo-proj-5', [
      {
        id: 'demo-ag-audit-2',
        project_id: 'demo-proj-5',
        timestamp: '2026-06-09T11:20:00.000Z',
        actor: 'Mei Lin Tan (VP Presales)',
        gate: 'Commercial Ops / VP Presales',
        action: 'approved',
        margin_pct: 0.318,
        revenue: 1485195,
        note: 'Tier 2 dual sign-off granted for strategic logistics entry bid (below 35% standard floor).',
      },
      {
        id: 'demo-ag-audit-1',
        project_id: 'demo-proj-5',
        timestamp: '2026-06-09T09:45:00.000Z',
        actor: 'Alex Rivera (Delivery Director)',
        gate: 'Delivery Lead',
        action: 'approved',
        margin_pct: 0.318,
        revenue: 1485195,
        note: 'Capped T&M boundaries and token FinOps circuit breakers confirmed.',
      },
    ]);
  }

  // ── Solution Architecture Diagrams (Demo Projects 1–5) ──
  const archSeeds: Record<string, () => ReturnType<typeof ARCHITECTURE_TEMPLATES[number]['build']>> = {
    'demo-proj-1': () => ({
      ...ARCHITECTURE_TEMPLATES.find(t => t.id === 'data-lakehouse')!.build('AFG 3-Year Data Migration'),
      provider: 'aws',
      summary: 'Multi-wave CDC migration from Core Banking & ERP into AWS S3 Bronze/Silver/Gold lakehouse and Redshift Serverless with KMS encryption and automated DQ checks.',
      updated_at: DEMO_SEED_TIME,
    }),
    'demo-proj-2': () => ({
      ...ARCHITECTURE_TEMPLATES.find(t => t.id === 'data-lakehouse')!.build('Azure ML Churn Platform'),
      provider: 'azure',
      summary: 'Customer analytics & churn prediction platform on Azure Synapse, Data Factory, and Managed ML serving real-time retention scores to CRM.',
      nodes: [
        { id: 'crm-users', label: 'Marketing & Retention', subtitle: 'Power BI / CRM Portal', zone: 'users', category: 'users' },
        { id: 'apim', label: 'API Management & WAF', subtitle: 'OAuth2 · Rate Limits', zone: 'edge_security', category: 'waf_gateway' },
        { id: 'adf', label: 'Data Factory Pipelines', subtitle: 'Daily & Streaming ETL', zone: 'app_compute', category: 'integration' },
        { id: 'adls', label: 'Data Lake Gen2', subtitle: 'Curated Feature Store', zone: 'data_ai', category: 'storage' },
        { id: 'synapse', label: 'Synapse Analytics', subtitle: 'SQL & Spark Pools', zone: 'data_ai', category: 'data_warehouse' },
        { id: 'azure-ml', label: 'Azure ML Churn Engine', subtitle: 'Training · MLOps · API', zone: 'data_ai', category: 'ai_ml' },
        { id: 'crm-src', label: 'CRM & Billing Systems', subtitle: 'Dynamics / Core DB', zone: 'integration', category: 'external' },
        { id: 'entra', label: 'Entra ID & Key Vault', subtitle: 'RBAC · Secrets', zone: 'ops_governance', category: 'identity' },
        { id: 'az-mon', label: 'Azure Monitor & Drift', subtitle: 'Model Drift · Alerts', zone: 'ops_governance', category: 'monitoring' },
      ],
      edges: [
        { id: 'm1', source: 'crm-src', target: 'adf', protocol: 'PrivateLink', label: 'Extract' },
        { id: 'm2', source: 'adf', target: 'adls', protocol: 'Parquet', label: 'Stage' },
        { id: 'm3', source: 'adls', target: 'synapse', protocol: 'Delta', label: 'Transform' },
        { id: 'm4', source: 'adls', target: 'azure-ml', protocol: 'Features', label: 'Train' },
        { id: 'm5', source: 'crm-users', target: 'apim', protocol: 'HTTPS', label: 'Score API' },
        { id: 'm6', source: 'apim', target: 'azure-ml', protocol: 'REST', label: 'Infer' },
        { id: 'm7', source: 'entra', target: 'azure-ml', protocol: 'OIDC', style: 'dashed', label: 'Auth' },
        { id: 'm8', source: 'azure-ml', target: 'az-mon', protocol: 'Metrics', style: 'dashed', label: 'Drift' },
      ],
      updated_at: DEMO_SEED_TIME,
    }),
    'demo-proj-3': () => ({
      ...ARCHITECTURE_TEMPLATES.find(t => t.id === 'genai-rag')!.build('GenAI Knowledge Pilot'),
      provider: 'gcp',
      summary: '3-month grounded RAG pilot on Vertex AI / Gemini with Cloud Armor DLP guardrails, vector retrieval, and FinOps token circuit breakers.',
      updated_at: DEMO_SEED_TIME,
    }),
    'demo-proj-4': () => ({
      ...ARCHITECTURE_TEMPLATES.find(t => t.id === 'hybrid-zero-trust')!.build('Enterprise Data Governance'),
      provider: 'hybrid',
      summary: 'Hybrid enterprise data governance, lineage catalog, and zero-trust API integration connecting on-prem core systems to cloud analytics.',
      updated_at: DEMO_SEED_TIME,
    }),
    'demo-proj-5': () => {
      const base = ARCHITECTURE_TEMPLATES.find(t => t.id === 'genai-rag')!.build('Agentic AI Operations');
      const awsById: Record<string, { label: string; subtitle: string }> = {
        'api-armor': { label: 'AWS WAF & API Gateway', subtitle: 'Rate Limit · TLS · Auth' },
        'guardrails': { label: 'IAM & Bedrock Guardrails', subtitle: 'PII Filter · Prompt Shield' },
        'agent-api': { label: 'Agent Orchestrator API', subtitle: 'Amazon EKS / ECS' },
        'llm': { label: 'Amazon Bedrock LLM', subtitle: 'Claude / Titan Foundation Models' },
        'vec-db': { label: 'OpenSearch Serverless', subtitle: 'Vector Embeddings Index' },
        'doc-bucket': { label: 'Amazon S3 Knowledge', subtitle: 'Chunked Docs & Tool Schemas' },
        'eval-obs': { label: 'CloudWatch & X-Ray', subtitle: 'Eval · Traces · Token FinOps' },
      };
      const nodes = base.nodes.map(n => {
        const hit = awsById[n.id];
        return hit
          ? { ...n, label: hit.label, subtitle: hit.subtitle, provider: 'aws' as const }
          : { ...n, provider: 'aws' as const };
      });
      return {
        ...base,
        nodes,
        provider: 'aws',
        summary: 'Multi-agent operations assistant on Amazon Bedrock with guardrails, workflow tool connectors, human-in-the-loop approvals, and strict token budgets.',
        updated_at: DEMO_SEED_TIME,
      };
    },
  };
  for (const [projId, factory] of Object.entries(archSeeds)) {
    if (shouldForce || !eng.architectures[projId]) {
      eng.setArchitecture(projId, factory());
    }
  }

  if (canUseStorage() && shouldForce) {
    try {
      window.localStorage.setItem(DEMO_ENGAGEMENT_SEED_KEY, DEMO_ENGAGEMENT_SEED_VERSION);
    } catch {
      // Ignore quota errors on version flag
    }
  }
}

export function getPrimaryDemoProject(): Project {
  const data = loadSandbox();
  return data.projects.find((p) => p.id === 'demo-proj-1') ?? data.projects[0];
}

export function getInitialDemoProject(preferredId?: string | null): Project {
  const data = loadSandbox();
  if (preferredId) {
    const match = data.projects.find((p) => p.id === preferredId);
    if (match) return match;
  }
  return data.projects.find((p) => p.id === 'demo-proj-1') ?? data.projects[0];
}

function clearDemoWorkflowKeys(): void {
  if (!canUseStorage()) return;
  const toRemove: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key && key.startsWith('s3t-workflow-rules-')) {
      toRemove.push(key);
    }
  }
  for (const key of toRemove) {
    window.localStorage.removeItem(key);
  }
}

export function resetDemoSandbox(): Project {
  clearDemoWorkflowKeys();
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
  useEngagementStore.getState().pruneProject(id);
  if (canUseStorage()) {
    window.localStorage.removeItem(`s3t-workflow-rules-${id}`);
  }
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
  const now = new Date().toISOString();
  const idMap = new Map<string, string>();
  if (sourceWBS.length > 0) {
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
    // Clone discussions tied to cloned WBS elements (preserving parent replies)
    const srcDiscs = data.discussions.filter((d) => idMap.has(d.wbs_element_id));
    const discIdMap = new Map<string, string>();
    for (const d of srcDiscs) {
      discIdMap.set(d.id, makeId('demo-disc'));
    }
    for (const d of srcDiscs) {
      data.discussions.push({
        ...d,
        id: discIdMap.get(d.id)!,
        project_id: newProject.id,
        wbs_element_id: idMap.get(d.wbs_element_id)!,
        parent_comment_id: d.parent_comment_id ? (discIdMap.get(d.parent_comment_id) ?? null) : null,
      });
    }
  }
  // Clone project members (deduplicating creator so creator remains Admin)
  const srcMembers = data.members[sourceId] ?? [];
  if (srcMembers.length > 0) {
    const existing = data.members[newProject.id] ?? [];
    const seen = new Set(existing.map((m) => m.user_id));
    for (const m of srcMembers) {
      if (!seen.has(m.user_id)) {
        existing.push({ ...m, profiles: m.profiles ? { ...m.profiles } : null });
        seen.add(m.user_id);
      }
    }
    data.members[newProject.id] = existing;
    const pIdx = data.projects.findIndex((p) => p.id === newProject.id);
    if (pIdx !== -1) {
      data.projects[pIdx] = { ...data.projects[pIdx], member_ids: Array.from(seen) };
    }
  }
  saveSandbox(data);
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
  const toDelete = new Set<string>([wbsId]);
  let added = true;
  while (added) {
    added = false;
    for (const w of data.wbs_elements) {
      if (w.parent_id && toDelete.has(w.parent_id) && !toDelete.has(w.id)) {
        toDelete.add(w.id);
        added = true;
      }
    }
  }
  data.wbs_elements = data.wbs_elements.filter((w) => !toDelete.has(w.id));
  data.discussions = data.discussions.filter((d) => !toDelete.has(d.wbs_element_id));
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
  if (list.some((m) => m.user_id === userId)) {
    if (userId === DEMO_USER_PROFILE.id) {
      throw new Error('You cannot change your own role via Add Member.');
    }
    throw new Error('This user is already a project member. Update their role directly in the list.');
  }
  const filtered = [...list];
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
