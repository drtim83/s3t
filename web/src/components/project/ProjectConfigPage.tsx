import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Save, Share2, Check } from 'lucide-react';
import { useEntitlement } from '../../hooks/useEntitlement';
import { useUIStore, useAuthStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import { addMonthsClamped, CONTRACT_TYPES, type ProjectEngagementConfig } from '../../lib/calculations';
import { useCloneProject, useMyProjects, useUpdateProject } from '../../hooks/useProjects';

function errMsg(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

function Field({ label, value, onChange, type = 'text', step, min, max, readOnly, tooltip }: {
  label: string; value: string | number | null | undefined; onChange?: (v: string) => void;
  type?: string; step?: string; min?: number; max?: number; readOnly?: boolean; tooltip?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="label">{label}</label>
      <input
        type={type} step={step} min={min} max={max} value={value ?? ''} readOnly={readOnly}
        onChange={e => onChange?.(e.target.value)}
        className={`input ${readOnly ? 'opacity-60 cursor-not-allowed' : ''}`}
        title={tooltip}
      />
    </div>
  );
}

export function ProjectConfigPage() {
  const navigate = useNavigate();
  const entitlement = useEntitlement();
  const isDemoMode = useAuthStore(s => s.isDemoMode);
  const { activeProject, setActiveProject } = useUIStore();
  const {
    configs,
    getConfig, updateConfig, setConfig,
    getRateCard, setRateCard,
    getResources, setResources,
    getExpenses, setExpenses,
    getMilestones, setMilestones,
    getRaidItems, setRaidItems,
    getComplianceRows, setComplianceRows,
    getDocuments, setDocuments,
    getAttachments, setAttachments,
    getArchitecture, setArchitecture,
    forex,
  } = useEngagementStore();
  const clone = useCloneProject();
  const updateProject = useUpdateProject();
  const { data: allProjects = [] } = useMyProjects();
  const { success, info, error: toastError } = useToast();

  const [cloning, setCloning] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const pid = activeProject?.id ?? '';
  const rawConfig = getConfig(pid);
  const hasStoredConfig = Boolean(pid && pid in configs);
  const config: ProjectEngagementConfig = hasStoredConfig
    ? rawConfig
    : {
        ...rawConfig,
        project_name: rawConfig.project_name || activeProject?.name || '',
        start_date: activeProject?.start_date || rawConfig.start_date,
      };

  const endDate = useMemo(() => {
    if (!config.start_date || !config.duration_months) return '—';
    const d = addMonthsClamped(config.start_date, config.duration_months);
    if (!d) return '—';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }, [config.start_date, config.duration_months]);

  if (!activeProject) return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="text-2xl font-bold text-foreground">Project Configuration</h1>
      <div className="card p-16 flex items-center justify-center">
        <p className="text-muted-foreground text-sm">Select a project to configure its engagement settings.</p>
      </div>
    </div>
  );

  const upd = <K extends keyof ProjectEngagementConfig>(field: K, value: ProjectEngagementConfig[K]) =>
    updateConfig(pid, { [field]: value } as Partial<ProjectEngagementConfig>);

  const updInt = (field: 'duration_months' | 'hours_per_month', raw: string) => {
    const minVal = 1;
    const maxVal = field === 'duration_months' ? 60 : 744;
    if (raw === '') { upd(field, minVal); return; }
    const n = parseInt(raw, 10);
    if (Number.isFinite(n)) upd(field, Math.min(maxVal, Math.max(minVal, n)));
  };

  const updPct = (field: 'risk_reserve' | 'global_discount' | 'global_allowance', raw: string) => {
    const maxPct = field === 'risk_reserve' ? 50 : 100;
    if (raw === '') { upd(field, 0); return; }
    const n = parseFloat(raw);
    if (Number.isFinite(n)) upd(field, Math.min(maxPct, Math.max(0, n)) / 100);
  };

  const fmtPctInput = (val?: number) => Math.round(((val ?? 0) * 10000)) / 100;

  async function handleClone(isTemplate: boolean) {
    if (!activeProject) return;
    setCloning(true);
    try {
      const srcId = activeProject.id;
      const existingNames = new Set(allProjects.map(p => p.name));
      let newName: string;
      if (isTemplate) {
        let candidate = `${activeProject.name} (Template)`;
        let n = 2;
        while (existingNames.has(candidate)) {
          candidate = `${activeProject.name} (Template ${n++})`;
        }
        newName = candidate;
      } else {
        const letters = 'BCDEFGHIJKLMNOPQRSTUVWXYZ';
        let idx = 0;
        let candidate = `${activeProject.name} (Scenario B)`;
        while (existingNames.has(candidate) && idx < letters.length) {
          candidate = `${activeProject.name} (Scenario ${letters[idx++]})`;
        }
        let n = 2;
        while (existingNames.has(candidate)) {
          candidate = `${activeProject.name} (Scenario ${n++})`;
        }
        newName = candidate;
      }
      const newProjectId = await clone.mutateAsync({
        sourceId: srcId,
        newName,
        isTemplate
      });
      // Deep-copy all engagement-level modules to the cloned project
      const srcRateCard = getRateCard(srcId).map(r => ({ ...r, project_id: newProjectId }));
      const srcResources = getResources(srcId).map(r => ({ ...r, id: crypto.randomUUID(), project_id: newProjectId, effort: [...r.effort] }));
      const srcExpenses = getExpenses(srcId).map(e => ({
        ...e,
        id: crypto.randomUUID(),
        project_id: newProjectId,
        yearly_costs: e.yearly_costs ? [...e.yearly_costs] : undefined,
      }));
      const srcMilestones = getMilestones(srcId).map(m => ({ ...m, id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: newProjectId }));
      const srcRaid = getRaidItems(srcId).map(r => ({ ...r, id: `raid-${crypto.randomUUID().slice(0, 6)}`, project_id: newProjectId }));
      const srcCompliance = getComplianceRows(srcId).map(c => ({ ...c, id: `cmp-${crypto.randomUUID().slice(0, 6)}` }));
      const srcDocs = getDocuments(srcId).map(d => ({ ...d, id: `doc-${crypto.randomUUID().slice(0, 8)}`, project_id: newProjectId }));
      const srcAttachments = getAttachments(srcId).map(a => ({ ...a, id: crypto.randomUUID() }));
      const srcArch = getArchitecture(srcId);

      setRateCard(newProjectId, srcRateCard);
      setResources(newProjectId, srcResources);
      setExpenses(newProjectId, srcExpenses);
      setMilestones(newProjectId, srcMilestones);
      setRaidItems(newProjectId, srcRaid);
      setComplianceRows(newProjectId, srcCompliance);
      setDocuments(newProjectId, srcDocs);
      setAttachments(newProjectId, srcAttachments);
      if (srcArch) {
        setArchitecture(newProjectId, {
          ...srcArch,
          nodes: srcArch.nodes.map(n => ({ ...n })),
          edges: srcArch.edges.map(e => ({ ...e })),
          updated_at: new Date().toISOString(),
        });
      }
      // Reset approval flags on new draft clones/templates
      setConfig(newProjectId, {
        ...config,
        project_name: newName,
        is_approved1: false,
        is_approved2: false,
        is_approved3: false,
        approver1: '',
        approver2: '',
        approver3: '',
        exception_justification: '',
      });
      success(isTemplate ? 'Template created' : 'Scenario duplicated', newName);
    } catch (err: unknown) {
      toastError('Failed to duplicate', errMsg(err));
    } finally {
      setCloning(false);
    }
  }

  async function handleShare() {
    if (!activeProject) return;
    if (entitlement.gated && !entitlement.isPro) {
      toastError('Client Share Links are a Pro feature', 'Upgrade to Pro to share read-only links with clients.');
      navigate('/billing');
      return;
    }
    setSharing(true);
    try {
      let project = activeProject;
      // Shared links are resolved by share_token + is_shared === true in Firestore.
      if (!project.is_shared || !project.share_token) {
        const shareToken = project.share_token || crypto.randomUUID();
        project = await updateProject.mutateAsync({
          id: project.id,
          is_shared: true,
          share_token: shareToken,
        });
        setActiveProject(project);
      }
      const url = `${window.location.origin}/share/${project.share_token}`;
      try {
        await navigator.clipboard.writeText(url);
        setCopiedLink(true);
        success(
          'Link copied',
          isDemoMode
            ? 'Sandbox Demo share links work in this browser session only.'
            : 'Client share link copied to clipboard'
        );
        setTimeout(() => setCopiedLink(false), 2000);
      } catch {
        info('Share link enabled', 'Clipboard access denied — copy the link from the Share box below.');
      }
    } catch (err: unknown) {
      toastError('Could not create share link', errMsg(err));
    } finally {
      setSharing(false);
    }
  }

  async function handleRevokeShare() {
    if (!activeProject) return;
    setSharing(true);
    try {
      const updated = await updateProject.mutateAsync({
        id: activeProject.id,
        is_shared: false,
        share_token: null,
      });
      setActiveProject(updated);
      success('Share link revoked', 'External access has been disabled.');
    } catch (err: unknown) {
      toastError('Could not revoke link', errMsg(err));
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Project Configuration</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{activeProject.name} · Engagement settings</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => handleClone(false)} disabled={cloning} className="btn-secondary">
            <Copy className="w-4 h-4" />
            Duplicate as Scenario
          </button>
          <button onClick={() => handleClone(true)} disabled={cloning} className="btn-secondary text-brand-600 dark:text-brand-400">
            <Save className="w-4 h-4" />
            Save as Template
          </button>
          <button onClick={handleShare} disabled={sharing} className="btn-primary">
            {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            {copiedLink ? 'Copied!' : 'Share with Client'}
          </button>
        </div>
      </div>

      {activeProject.is_shared && activeProject.share_token && (
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3 border-emerald-500/30 bg-emerald-500/5">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">Public Share Link Active</p>
            <p className="text-xs font-mono text-foreground truncate mt-0.5">{`${window.location.origin}/share/${activeProject.share_token}`}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={handleShare} disabled={sharing} className="btn-secondary btn-sm text-xs">
              Copy URL
            </button>
            <button type="button" onClick={handleRevokeShare} disabled={sharing} className="btn-danger btn-sm text-xs">
              Revoke Share
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Identity */}
        <div className="card p-6 space-y-4">
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">Identity & Client</h3>
          <Field label="Customer Name" value={config.customer_name} onChange={v => upd('customer_name', v)} />
          <Field label="Project Name" value={config.project_name} onChange={v => upd('project_name', v)} />
          <Field label="Project / Opp ID" value={config.project_id_ref} onChange={v => upd('project_id_ref', v)} />
          <div className="space-y-1.5">
            <label className="label">Contract Type</label>
            <select
              value={config.contract_type ?? ''}
              onChange={e => upd('contract_type', e.target.value)}
              className="input"
            >
              {CONTRACT_TYPES.map(ct => <option key={ct} value={ct}>{ct}</option>)}
            </select>
          </div>
        </div>

        {/* Timeline */}
        <div className="card p-6 space-y-4">
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">Timeline & Effort</h3>
          <Field label="Start Date" type="date" value={config.start_date} onChange={v => upd('start_date', v)} />
          <Field label="Duration (Months)" type="number" min={1} max={60} value={config.duration_months ?? 12} onChange={v => updInt('duration_months', v)} />
          <Field label="Hours per Month" type="number" min={1} max={744} value={config.hours_per_month ?? 146} onChange={v => updInt('hours_per_month', v)} />
          <div className="flex justify-between items-center pt-2 border-t border-border">
            <span className="text-sm text-muted-foreground/80">End Date (Calc)</span>
            <span className="text-sm font-bold text-foreground">{endDate}</span>
          </div>
        </div>

        {/* Commercial */}
        <div className="card p-6 space-y-4">
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">Commercial Terms</h3>
          <Field
            label="Risk Reserve (%)" type="number" step="0.1" min={0} max={50}
            value={fmtPctInput(config.risk_reserve)}
            onChange={v => updPct('risk_reserve', v)}
            tooltip="Contingency buffer for unforeseen delivery risks (0–50%)."
          />
          <Field
            label="Global Discount (%)" type="number" step="0.1" min={0} max={100}
            value={fmtPctInput(config.global_discount)}
            onChange={v => updPct('global_discount', v)}
            tooltip="Negotiated reduction applied across all resource list prices (0–100%)."
          />
          <Field
            label="Global Allowance (%)" type="number" step="0.1" min={0} max={100}
            value={fmtPctInput(config.global_allowance)}
            onChange={v => updPct('global_allowance', v)}
            tooltip="Contractual uplift for travel, overheads, or management fees (0–100%)."
          />
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border">
            <div className="space-y-1.5">
              <label className="label text-xs">Cost Currency</label>
              <select value={config.cost_currency ?? 'MYR'} onChange={e => upd('cost_currency', e.target.value)} className="input text-xs py-1.5">
                {forex.map(f => <option key={f.code} value={f.code}>{f.code}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="label text-xs">Sell Currency</label>
              <select value={config.sell_currency ?? 'MYR'} onChange={e => upd('sell_currency', e.target.value)} className="input text-xs py-1.5">
                {forex.map(f => <option key={f.code} value={f.code}>{f.code}</option>)}
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
