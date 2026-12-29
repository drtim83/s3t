import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Network, Sparkles, Download, Copy, Check, Plus, Trash2, Upload,
  Wand2, Code2, Eye, Layers, Loader2, ZoomIn, ZoomOut, RotateCcw,
  ArrowRightLeft, Link2, Box, Search, Info,
} from 'lucide-react';
import { useUIStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import { useBillingStore } from '../../store/billingStore';
import { useAuth } from '../../hooks/useAuth';
import { useWBSElements } from '../../hooks/useWBS';
import { auth } from '../../lib/firebase';
import { aiRequestHeaders } from '../../lib/billing';
import {
  ARCH_CATEGORIES,
  ARCH_CATEGORY_MAP,
  ARCH_PROVIDERS,
  ARCH_ZONES,
  ARCH_ZONE_MAP,
  ARCHITECTURE_TEMPLATES,
  computeArchitectureLayout,
  computeEdgeLabelPositions,
  generateArchitectureLocally,
  generateDrawioXml,
  generateMermaidCode,
  renderArchitectureSvg,
  sanitizeArchitectureDiagram,
  svgToPngBytes,
  type ArchDirection,
  type ArchEdge,
  type ArchNode,
  type ArchServiceCategory,
  type ArchZoneId,
  type ArchitectureDiagram,
  type CloudProvider,
  type CustomIconAsset,
} from '../../lib/architecture';
import {
  autoMatchCustomIcons,
  clearCustomIcons,
  deleteCustomIcon,
  listCustomIcons,
  parseIconPackFiles,
  saveCustomIcons,
} from '../../lib/iconPackStore';

type MainTab = 'canvas' | 'mermaid' | 'icons';
type InspectorTab = 'inspector' | 'nodes' | 'edges';

function slugifyFile(name: string): string {
  return name.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'architecture';
}

function downloadBlob(content: string | Uint8Array, filename: string, mime: string) {
  const blob = content instanceof Uint8Array
    ? new Blob([new Uint8Array(content)], { type: mime })
    : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function makeShortId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 6)
    : Math.random().toString(36).slice(2, 8);
  return `${prefix}_${rand}`;
}

export function ArchitecturePage() {
  const { activeProject } = useUIStore();
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  const { isDemoMode } = useAuth();
  const entitlement = useBillingStore(s => s.entitlement);
  const { success, error: toastError, info } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const pid = activeProject?.id ?? '';
  const storedArch = useEngagementStore(s => (pid ? s.architectures[pid] ?? null : null));
  const setArchitecture = useEngagementStore(s => s.setArchitecture);
  const getDocuments = useEngagementStore(s => s.getDocuments);
  const getExpenses = useEngagementStore(s => s.getExpenses);
  const { data: wbsData } = useWBSElements(pid || null);

  const [mainTab, setMainTab] = useState<MainTab>('canvas');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('inspector');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [mermaidZoom, setMermaidZoom] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [copiedMermaid, setCopiedMermaid] = useState(false);
  const [mermaidSvg, setMermaidSvg] = useState('');
  const [mermaidErr, setMermaidErr] = useState<string | null>(null);

  // BYO Icon Pack state (IndexedDB)
  const [customIcons, setCustomIcons] = useState<CustomIconAsset[]>([]);
  const [iconSearch, setIconSearch] = useState('');
  const [iconBusy, setIconBusy] = useState(false);
  const iconInputRef = useRef<HTMLInputElement | null>(null);

  // Add Edge quick form
  const [newEdgeSource, setNewEdgeSource] = useState('');
  const [newEdgeTarget, setNewEdgeTarget] = useState('');
  const [newEdgeLabel, setNewEdgeLabel] = useState('');
  const [newEdgeProtocol, setNewEdgeProtocol] = useState('HTTPS');
  const autoGenRanRef = useRef<string>('');

  const diagram: ArchitectureDiagram | null = storedArch;

  useEffect(() => {
    void listCustomIcons().then(setCustomIcons);
  }, []);

  const persistDiagram = useCallback(
    (next: ArchitectureDiagram) => {
      if (!pid) return;
      setArchitecture(pid, { ...next, updated_at: new Date().toISOString() });
    },
    [pid, setArchitecture]
  );

  const handleGenerate = useCallback(
    async (providerHint?: CloudProvider, skipConfirm = false) => {
      if (!activeProject || !pid) return;
      if (!skipConfirm && diagram && diagram.nodes.length > 0) {
        const ok = window.confirm(
          'Replace your existing Solution Architecture diagram with a newly generated blueprint?'
        );
        if (!ok) return;
      }
      const effectiveProvider = providerHint ?? diagram?.provider;
      setGenerating(true);
      try {
        const docs = getDocuments(pid);
        const rfpText = docs
          .filter(d => d.extracted_text)
          .map(d => `### ${d.name}\n${d.extracted_text.slice(0, 18000)}`)
          .join('\n\n')
          .slice(0, 45000);
        const wbsNames = (wbsData?.flat ?? []).slice(0, 40).map(w => w.name);
        const boqNames = getExpenses(pid).slice(0, 40).map(e => `${e.description} (${e.category})`);

        const allowByok = Boolean(
          entitlement && (entitlement.plan === 'basic' || (entitlement.plan === 'pro' && entitlement.creditsRemaining <= 0))
        );

        let result: ArchitectureDiagram | null = null;
        if (!isDemoMode && auth?.currentUser) {
          try {
            const res = await fetch('/api/generate-architecture', {
              method: 'POST',
              headers: await aiRequestHeaders(allowByok),
              body: JSON.stringify({
                projectName: activeProject.name,
                description: activeProject.description ?? '',
                rfpText,
                wbsNames,
                boqNames,
                provider: effectiveProvider,
              }),
            });
            const body = (await res.json().catch(() => ({}))) as {
              ok?: boolean;
              mode?: string;
              data?: unknown;
              message?: string;
            };
            if (res.ok && body.mode === 'cloud' && body.data) {
              result = sanitizeArchitectureDiagram(body.data, `${activeProject.name} Architecture`);
            } else if (res.status === 402 || res.status === 400) {
              info('Using local blueprint', body.message ?? 'Generated deterministically from your project context.');
            }
          } catch {
            // Fall through to deterministic local generator
          }
        }

        if (!result) {
          result = generateArchitectureLocally(
            activeProject.name,
            activeProject.description ?? '',
            rfpText,
            wbsNames,
            boqNames,
            effectiveProvider
          );
        }

        persistDiagram(result);
        setSelectedNodeId(result.nodes[0]?.id ?? null);
        setSelectedEdgeId(null);
        success(
          'Architecture generated',
          `${result.nodes.length} components · ${result.edges.length} connections (${result.source === 'cloud' ? 'Cloud AI' : 'Local Blueprint'})`
        );
      } catch (err) {
        toastError('Generation failed', err instanceof Error ? err.message : 'Unable to generate architecture diagram.');
      } finally {
        setGenerating(false);
      }
    },
    [activeProject, pid, diagram, getDocuments, getExpenses, wbsData, entitlement, isDemoMode, persistDiagram, success, toastError, info]
  );

  // Support /architecture?generate=1 shortcut from AI Parser
  useEffect(() => {
    if (searchParams.get('generate') === '1' && activeProject && pid && autoGenRanRef.current !== pid) {
      autoGenRanRef.current = pid;
      const next = new URLSearchParams(searchParams);
      next.delete('generate');
      setSearchParams(next, { replace: true });
      void handleGenerate(diagram?.provider);
    }
  }, [searchParams, setSearchParams, activeProject, pid, diagram?.provider, handleGenerate]);

  const mermaidCode = useMemo(
    () => (diagram ? generateMermaidCode(diagram, isDark ? 'dark' : 'light') : ''),
    [diagram, isDark]
  );

  // Lazy-render Mermaid SVG only when Mermaid tab is active
  useEffect(() => {
    if (mainTab !== 'mermaid' || !mermaidCode) return;
    let cancelled = false;

    void (async () => {
      try {
        const mod = await import('mermaid');
        const mermaid = mod.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: isDark ? 'dark' : 'default',
          flowchart: { curve: 'basis' },
        });
        const renderId = `s3t_mermaid_${Date.now()}`;
        const { svg } = await mermaid.render(renderId, mermaidCode);
        if (!cancelled) {
          setMermaidErr(null);
          setMermaidSvg(svg);
        }
      } catch (err) {
        if (!cancelled) {
          setMermaidSvg('');
          setMermaidErr(err instanceof Error ? err.message : 'Could not render Mermaid diagram.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mainTab, mermaidCode, isDark]);

  const layout = useMemo(() => (diagram ? computeArchitectureLayout(diagram) : null), [diagram]);
  const iconMap = useMemo(() => new Map(customIcons.map(i => [i.id, i])), [customIcons]);

  const selectedNode = diagram?.nodes.find(n => n.id === selectedNodeId) ?? null;
  const selectedEdge = diagram?.edges.find(e => e.id === selectedEdgeId) ?? null;

  const filteredIcons = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    if (!q) return customIcons;
    return customIcons.filter(
      i =>
        i.name.toLowerCase().includes(q) ||
        i.packName.toLowerCase().includes(q) ||
        i.tags.some(t => t.includes(q))
    );
  }, [customIcons, iconSearch]);

  // ── Node / Edge Mutations ──────────────────────────────────────────────────
  const updateNode = (nodeId: string, patch: Partial<ArchNode>) => {
    if (!diagram) return;
    persistDiagram({
      ...diagram,
      nodes: diagram.nodes.map(n => (n.id === nodeId ? { ...n, ...patch } : n)),
    });
  };

  const addNode = () => {
    if (!diagram) return;
    const id = makeShortId('node');
    const newNode: ArchNode = {
      id,
      label: 'New Component',
      subtitle: 'Configure in Inspector',
      zone: 'app_compute',
      category: 'compute',
    };
    persistDiagram({ ...diagram, nodes: [...diagram.nodes, newNode] });
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    setInspectorTab('inspector');
  };

  const deleteNode = (nodeId: string) => {
    if (!diagram) return;
    persistDiagram({
      ...diagram,
      nodes: diagram.nodes.filter(n => n.id !== nodeId),
      edges: diagram.edges.filter(e => e.source !== nodeId && e.target !== nodeId),
    });
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const updateEdge = (edgeId: string, patch: Partial<ArchEdge>) => {
    if (!diagram) return;
    persistDiagram({
      ...diagram,
      edges: diagram.edges.map(e => (e.id === edgeId ? { ...e, ...patch } : e)),
    });
  };

  const addEdge = () => {
    if (!diagram) return;
    if (!newEdgeSource || !newEdgeTarget || newEdgeSource === newEdgeTarget) {
      toastError('Select two different components', 'Choose distinct source and target nodes.');
      return;
    }
    const id = makeShortId('edge');
    persistDiagram({
      ...diagram,
      edges: [
        ...diagram.edges,
        {
          id,
          source: newEdgeSource,
          target: newEdgeTarget,
          label: newEdgeLabel.trim() || undefined,
          protocol: newEdgeProtocol.trim() || undefined,
          style: 'solid',
        },
      ],
    });
    setNewEdgeLabel('');
    setSelectedEdgeId(id);
    setSelectedNodeId(null);
    setInspectorTab('inspector');
  };

  const deleteEdge = (edgeId: string) => {
    if (!diagram) return;
    persistDiagram({ ...diagram, edges: diagram.edges.filter(e => e.id !== edgeId) });
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
  };

  // ── Exports ────────────────────────────────────────────────────────────────
  const handleExportDrawio = () => {
    if (!diagram) return;
    const xml = generateDrawioXml(diagram, customIcons);
    downloadBlob(xml, `${slugifyFile(diagram.title)}.drawio`, 'application/xml;charset=utf-8');
    success('Exported .drawio', 'Open in diagrams.net, Draw.io Desktop, or VS Code.');
  };

  const handleExportMermaid = () => {
    if (!diagram) return;
    downloadBlob(mermaidCode, `${slugifyFile(diagram.title)}.mmd`, 'text/plain;charset=utf-8');
    success('Exported Mermaid (.mmd)', 'Ready for GitHub, Notion, Confluence, or Markdown.');
  };

  const handleCopyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(mermaidCode);
      setCopiedMermaid(true);
      setTimeout(() => setCopiedMermaid(false), 1800);
    } catch {
      toastError('Copy failed', 'Select the Mermaid text manually to copy.');
    }
  };

  const handleExportSvg = () => {
    if (!diagram) return;
    const svg = renderArchitectureSvg(diagram, customIcons, isDark ? 'dark' : 'light');
    downloadBlob(svg, `${slugifyFile(diagram.title)}.svg`, 'image/svg+xml;charset=utf-8');
    success('Exported SVG', 'Vector diagram saved.');
  };

  const handleExportPng = async () => {
    if (!diagram) return;
    try {
      const svg = renderArchitectureSvg(diagram, customIcons, 'light');
      const { bytes } = await svgToPngBytes(svg, 2);
      downloadBlob(bytes, `${slugifyFile(diagram.title)}.png`, 'image/png');
      success('Exported PNG', 'High-resolution PNG ready for slides or proposals.');
    } catch (err) {
      toastError('PNG export failed', err instanceof Error ? err.message : 'Unable to rasterize diagram.');
    }
  };

  // ── BYO Icon Pack Upload ───────────────────────────────────────────────────
  const handleUploadIcons = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIconBusy(true);
    try {
      const { icons, skipped } = await parseIconPackFiles(files);
      if (icons.length === 0) {
        toastError('No usable icons found', 'Upload .zip (SVG/PNG), .svg, .png, or Draw.io .mxlibrary files (≤256 KB each).');
        return;
      }
      await saveCustomIcons(icons);
      const updated = await listCustomIcons();
      setCustomIcons(updated);
      success(
        `Imported ${icons.length} icon${icons.length === 1 ? '' : 's'}`,
        skipped > 0 ? `Skipped ${skipped} unsupported or oversized file(s). Stored in IndexedDB.` : 'Stored locally in your browser (IndexedDB).'
      );
    } catch (err) {
      toastError('Icon pack import failed', err instanceof Error ? err.message : 'Could not read uploaded files.');
    } finally {
      setIconBusy(false);
      if (iconInputRef.current) iconInputRef.current.value = '';
    }
  };

  const handleAutoMatchIcons = () => {
    if (!diagram) return;
    const matches = autoMatchCustomIcons(diagram.nodes, customIcons);
    const count = Object.keys(matches).length;
    if (count === 0) {
      info('No automatic matches', 'Try selecting a node and assigning an icon manually in the Inspector.');
      return;
    }
    persistDiagram({
      ...diagram,
      nodes: diagram.nodes.map(n => (matches[n.id] ? { ...n, customIconId: matches[n.id] } : n)),
    });
    success(`Matched ${count} component${count === 1 ? '' : 's'}`, 'Custom icons applied to canvas, SVG, PNG, and .drawio exports.');
  };

  const handleDeleteIcon = async (id: string) => {
    await deleteCustomIcon(id);
    setCustomIcons(prev => prev.filter(i => i.id !== id));
    if (diagram && diagram.nodes.some(n => n.customIconId === id)) {
      persistDiagram({
        ...diagram,
        nodes: diagram.nodes.map(n => (n.customIconId === id ? { ...n, customIconId: undefined } : n)),
      });
    }
  };

  const handleClearIcons = async () => {
    await clearCustomIcons();
    setCustomIcons([]);
    if (diagram && diagram.nodes.some(n => n.customIconId)) {
      persistDiagram({
        ...diagram,
        nodes: diagram.nodes.map(n => ({ ...n, customIconId: undefined })),
      });
    }
    info('Icon pack cleared', 'Reverted diagram nodes to built-in Draw.io stencils.');
  };

  if (!activeProject) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground">Solution Architecture</h1>
        <div className="card p-16 flex items-center justify-center">
          <p className="text-muted-foreground text-sm">Select a project to design its solution architecture.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center shrink-0">
            <Network className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-foreground truncate">Solution Architecture</h1>
            <p className="text-sm text-muted-foreground mt-0.5 truncate">
              {activeProject.name} · Lightweight viewer, property editor, Mermaid &amp; Draw.io export
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="btn-primary bg-brand-600 hover:bg-brand-700 text-white"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Generating…' : 'AI Generate from RFP & BoQ'}
          </button>
          <button type="button" onClick={handleExportDrawio} disabled={!diagram} className="btn-secondary disabled:opacity-40">
            <Download className="w-4 h-4" /> .drawio
          </button>
          <button type="button" onClick={handleExportMermaid} disabled={!diagram} className="btn-secondary disabled:opacity-40">
            <Code2 className="w-4 h-4" /> .mmd
          </button>
          <button type="button" onClick={handleExportSvg} disabled={!diagram} className="btn-secondary disabled:opacity-40">
            SVG
          </button>
          <button type="button" onClick={() => void handleExportPng()} disabled={!diagram} className="btn-secondary disabled:opacity-40">
            PNG
          </button>
        </div>
      </div>

      {/* Empty State */}
      {!diagram && (
        <div className="card p-10 space-y-6">
          <div className="max-w-xl mx-auto text-center space-y-2">
            <h2 className="text-lg font-bold text-foreground">No architecture diagram yet</h2>
            <p className="text-sm text-muted-foreground">
              Generate one from your RFP Vault, WBS, and Procurement BoQ, or start from a cloud blueprint below. Exported <code>.drawio</code> files automatically use official AWS, Azure, and GCP stencils.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {ARCHITECTURE_TEMPLATES.map(tpl => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  const built = tpl.build(activeProject.name);
                  persistDiagram(built);
                  setSelectedNodeId(built.nodes[0]?.id ?? null);
                  success('Template loaded', tpl.label);
                }}
                className="text-left p-4 rounded-xl border border-border bg-secondary/40 hover:border-brand-500/50 hover:bg-secondary/70 transition-all space-y-1.5"
              >
                <p className="text-sm font-bold text-foreground">{tpl.label}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{tpl.description}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Workspace */}
      {diagram && layout && (
        <>
          {/* Diagram Metadata & Controls Bar */}
          <div className="card p-3.5 flex flex-wrap items-center gap-3">
            <input
              type="text"
              aria-label="Diagram title"
              value={diagram.title}
              onChange={e => persistDiagram({ ...diagram, title: e.target.value })}
              className="input text-sm font-semibold flex-[2] min-w-[280px]"
            />

            <select
              aria-label="Cloud provider"
              value={diagram.provider}
              onChange={e => persistDiagram({ ...diagram, provider: e.target.value as CloudProvider })}
              className="input text-xs w-44"
            >
              {ARCH_PROVIDERS.map(p => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => persistDiagram({ ...diagram, direction: (diagram.direction === 'LR' ? 'TB' : 'LR') as ArchDirection })}
              className="btn-secondary btn-sm"
              title="Toggle layout direction"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              {diagram.direction === 'LR' ? 'Left → Right' : 'Top → Bottom'}
            </button>

            <select
              aria-label="Load starter template"
              defaultValue=""
              onChange={e => {
                const tpl = ARCHITECTURE_TEMPLATES.find(t => t.id === e.target.value);
                if (!tpl) return;
                const built = tpl.build(activeProject.name);
                persistDiagram(built);
                setSelectedNodeId(built.nodes[0]?.id ?? null);
                setSelectedEdgeId(null);
                success('Template applied', tpl.label);
                e.target.value = '';
              }}
              className="input text-xs w-48"
            >
              <option value="" disabled>Load template…</option>
              {ARCHITECTURE_TEMPLATES.map(t => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>

            <span className="text-[11px] text-muted-foreground tabular-nums px-2 py-1 rounded-md bg-secondary border border-border">
              {diagram.nodes.length} nodes · {diagram.edges.length} links
            </span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left / Center Viewer Pane */}
            <div className="xl:col-span-8 card overflow-hidden">
              {/* Main Tabs */}
              <div className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-secondary/30">
                <div className="inline-flex rounded-lg border border-border overflow-hidden bg-card text-xs font-semibold">
                  {([
                    { id: 'canvas', label: 'Interactive Viewer', icon: Eye },
                    { id: 'mermaid', label: 'Mermaid View & Code', icon: Code2 },
                    { id: 'icons', label: `BYO Icon Pack (${customIcons.length})`, icon: Layers },
                  ] as const).map(tab => {
                    const Icon = tab.icon;
                    const active = mainTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setMainTab(tab.id)}
                        className={`px-3 py-1.5 flex items-center gap-1.5 transition-colors ${
                          active ? 'bg-brand-600 text-white' : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {mainTab === 'canvas' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Zoom out"
                      disabled={zoom <= 0.6}
                      onClick={() => setZoom(z => Math.max(0.6, Math.round((z - 0.1) * 10) / 10))}
                      className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] tabular-nums text-muted-foreground w-11 text-center">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      aria-label="Zoom in"
                      disabled={zoom >= 1.5}
                      onClick={() => setZoom(z => Math.min(1.5, Math.round((z + 0.1) * 10) / 10))}
                      className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Reset zoom"
                      onClick={() => setZoom(1)}
                      className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {mainTab === 'mermaid' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Mermaid zoom out"
                      disabled={mermaidZoom <= 0.6}
                      onClick={() => setMermaidZoom(z => Math.max(0.6, Math.round((z - 0.2) * 10) / 10))}
                      className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] tabular-nums text-muted-foreground w-11 text-center">
                      {Math.round(mermaidZoom * 100)}%
                    </span>
                    <button
                      type="button"
                      aria-label="Mermaid zoom in"
                      disabled={mermaidZoom >= 2.0}
                      onClick={() => setMermaidZoom(z => Math.min(2.0, Math.round((z + 0.2) * 10) / 10))}
                      className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Reset Mermaid zoom"
                      onClick={() => setMermaidZoom(1)}
                      className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Tab 1: Interactive SVG Canvas */}
              {mainTab === 'canvas' && (
                <div className="p-4 overflow-auto min-h-[380px] max-h-[680px] bg-slate-50/70 dark:bg-[#080d18]">
                  <div
                    style={{
                      minWidth: `${Math.round(Math.min(layout.width, 1120) * zoom)}px`,
                      width: zoom === 1 ? '100%' : `${Math.round(zoom * 100)}%`,
                    }}
                    className="mx-auto"
                  >
                    <svg
                      viewBox={`0 0 ${Math.round(layout.width)} ${Math.round(layout.height)}`}
                      className="block w-full h-auto rounded-xl border border-border shadow-sm"
                    >
                      <rect
                        width="100%"
                        height="100%"
                        rx="12"
                        fill={isDark ? '#0b1120' : '#ffffff'}
                      />
                      <defs>
                        <marker id="ui-arch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                          <path d="M 0 1 L 10 5 L 0 9 z" fill={isDark ? '#94a3b8' : '#475569'} />
                        </marker>
                        <marker id="ui-arch-arrow-sel" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                          <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                        </marker>
                      </defs>

                      <text x="28" y="30" fontSize="16" fontWeight="700" fill={isDark ? '#f8fafc' : '#0f172a'}>
                        {diagram.title}
                      </text>
                      <text x="28" y="48" fontSize="10.5" fill={isDark ? '#94a3b8' : '#475569'}>
                        {`${diagram.provider.toUpperCase()} · Click any component or link to edit properties`}
                      </text>

                      {/* Zones */}
                      {layout.zones.map(z => (
                        <g key={z.meta.id}>
                          <rect
                            x={z.x}
                            y={z.y}
                            width={z.w}
                            height={z.h}
                            rx="12"
                            fill={isDark ? z.meta.fillDark : z.meta.fillLight}
                            stroke={isDark ? z.meta.borderDark : z.meta.borderLight}
                            strokeWidth="1.5"
                          />
                          <rect x={z.x + 12} y={z.y + 10} width="8" height="8" rx="2" fill={z.meta.color} />
                          <text
                            x={z.x + 26}
                            y={z.y + 18}
                            fontSize="10.5"
                            fontWeight="700"
                            fill={isDark ? '#f1f5f9' : '#0f172a'}
                          >
                            {z.meta.label.toUpperCase()}
                          </text>
                        </g>
                      ))}

                      {/* Edge lines (behind nodes) */}
                      {diagram.edges.map(e => {
                        const src = layout.nodeById[e.source];
                        const tgt = layout.nodeById[e.target];
                        if (!src || !tgt) return null;
                        const sx = src.x + src.w / 2;
                        const sy = src.y + src.h / 2;
                        const tx = tgt.x + tgt.w / 2;
                        const ty = tgt.y + tgt.h / 2;
                        const horiz = Math.abs(sx - tx) > Math.abs(sy - ty) || (diagram.direction === 'LR' && src.x !== tgt.x);
                        let d: string;
                        if (horiz) {
                          const goRight = tx >= sx;
                          const x1 = goRight ? src.x + src.w : src.x;
                          const x2 = goRight ? tgt.x : tgt.x + tgt.w;
                          const midX = (x1 + x2) / 2;
                          d = `M ${x1} ${sy} L ${midX} ${sy} L ${midX} ${ty} L ${x2} ${ty}`;
                        } else {
                          const goDown = ty >= sy;
                          const y1 = goDown ? src.y + src.h : src.y;
                          const y2 = goDown ? tgt.y : tgt.y + tgt.h;
                          const midY = (y1 + y2) / 2;
                          d = `M ${sx} ${y1} L ${sx} ${midY} L ${tx} ${midY} L ${tx} ${y2}`;
                        }
                        const isSel = selectedEdgeId === e.id;
                        return (
                          <g
                            key={e.id}
                            className="cursor-pointer"
                            onClick={() => {
                              setSelectedEdgeId(e.id);
                              setSelectedNodeId(null);
                              setInspectorTab('inspector');
                            }}
                          >
                            <path d={d} fill="none" stroke="transparent" strokeWidth="10" />
                            <path
                              d={d}
                              fill="none"
                              stroke={isSel ? '#6366f1' : isDark ? '#94a3b8' : '#475569'}
                              strokeWidth={isSel ? 2.5 : 1.5}
                              strokeDasharray={e.style === 'dashed' ? '5 4' : undefined}
                              markerEnd={isSel ? 'url(#ui-arch-arrow-sel)' : 'url(#ui-arch-arrow)'}
                            />
                          </g>
                        );
                      })}

                      {/* Nodes */}
                      {layout.nodes.map(ln => {
                        const z = ARCH_ZONE_MAP[ln.node.zone];
                        const cat = ARCH_CATEGORY_MAP[ln.node.category];
                        const icon = ln.node.customIconId ? iconMap.get(ln.node.customIconId) : undefined;
                        const isSel = selectedNodeId === ln.node.id;
                        const labelShort = ln.node.label.length > 20 ? `${ln.node.label.slice(0, 19)}…` : ln.node.label;
                        const subShort = ln.node.subtitle
                          ? ln.node.subtitle.length > 22
                            ? `${ln.node.subtitle.slice(0, 21)}…`
                            : ln.node.subtitle
                          : '';
                        return (
                          <g
                            key={ln.node.id}
                            className="cursor-pointer"
                            onClick={() => {
                              setSelectedNodeId(ln.node.id);
                              setSelectedEdgeId(null);
                              setInspectorTab('inspector');
                            }}
                          >
                            {isSel && (
                              <rect
                                x={ln.x - 3}
                                y={ln.y - 3}
                                width={ln.w + 6}
                                height={ln.h + 6}
                                rx="12"
                                fill="none"
                                stroke="#6366f1"
                                strokeWidth="2"
                                strokeDasharray="4 2"
                              />
                            )}
                            <rect
                              x={ln.x}
                              y={ln.y}
                              width={ln.w}
                              height={ln.h}
                              rx="10"
                              fill={isDark ? '#111827' : '#ffffff'}
                              stroke={isSel ? '#6366f1' : z.color}
                              strokeWidth={isSel ? 2 : 1.5}
                            />
                            {icon ? (
                              <image
                                href={icon.dataUrl}
                                x={ln.x + 10}
                                y={ln.y + 17}
                                width="32"
                                height="32"
                                preserveAspectRatio="xMidYMid meet"
                              />
                            ) : (
                              <>
                                <rect
                                  x={ln.x + 10}
                                  y={ln.y + 17}
                                  width="32"
                                  height="32"
                                  rx="7"
                                  fill={z.color}
                                  fillOpacity="0.14"
                                />
                                <text
                                  x={ln.x + 26}
                                  y={ln.y + 36}
                                  textAnchor="middle"
                                  fontSize="8.5"
                                  fontWeight="800"
                                  fill={z.color}
                                >
                                  {cat.short}
                                </text>
                              </>
                            )}
                            <text
                              x={ln.x + 49}
                              y={subShort ? ln.y + 29 : ln.y + 37}
                              fontSize="10.5"
                              fontWeight="700"
                              fill={isDark ? '#f8fafc' : '#0f172a'}
                            >
                              {labelShort}
                            </text>
                            {subShort && (
                              <text
                                x={ln.x + 49}
                                y={ln.y + 46}
                                fontSize="8.5"
                                fill={isDark ? '#94a3b8' : '#475569'}
                              >
                                {subShort}
                              </text>
                            )}
                          </g>
                        );
                      })}

                      {/* Edge labels above nodes with collision avoidance */}
                      {(() => {
                        const labelPositions = computeEdgeLabelPositions(layout, diagram.edges, diagram.direction);
                        return diagram.edges.map(e => {
                          const lp = labelPositions[e.id];
                          if (!lp) return null;
                          const isSel = selectedEdgeId === e.id;
                          return (
                            <g
                              key={`lbl-${e.id}`}
                              className="cursor-pointer"
                              onClick={() => {
                                setSelectedEdgeId(e.id);
                                setSelectedNodeId(null);
                                setInspectorTab('inspector');
                              }}
                            >
                              <rect
                                x={lp.lx - lp.tw / 2}
                                y={lp.ly - 8}
                                width={lp.tw}
                                height="15"
                                rx="4"
                                fill={isDark ? '#0f172a' : '#f8fafc'}
                                stroke={isSel ? '#6366f1' : isDark ? '#334155' : '#cbd5e1'}
                                strokeWidth="0.9"
                              />
                              <text
                                x={lp.lx}
                                y={lp.ly + 2.5}
                                textAnchor="middle"
                                fontSize="8.5"
                                fontWeight="600"
                                fill={isSel ? '#6366f1' : isDark ? '#cbd5e1' : '#334155'}
                              >
                                {lp.text}
                              </text>
                            </g>
                          );
                        });
                      })()}
                    </svg>
                  </div>
                  {diagram.summary && (
                    <p className="text-xs text-muted-foreground mt-3 max-w-3xl">{diagram.summary}</p>
                  )}
                </div>
              )}

              {/* Tab 2: Live Mermaid Preview & Code */}
              {mainTab === 'mermaid' && (
                <div className="p-4 space-y-4">
                  <div className="rounded-xl border border-border bg-white dark:bg-[#0b1120] p-4 overflow-auto min-h-[280px] flex items-center justify-center">
                    {mermaidErr ? (
                      <p className="text-xs text-red-600 dark:text-red-400">Mermaid render error: {mermaidErr}</p>
                    ) : mermaidSvg ? (
                      <div className="w-full overflow-auto">
                        <div
                          style={{
                            width: `${Math.round(mermaidZoom * 100)}%`,
                            minWidth: `${Math.round(Math.min(720, 720 * mermaidZoom))}px`,
                          }}
                          className="mx-auto [&_svg]:w-full [&_svg]:h-auto"
                          dangerouslySetInnerHTML={{ __html: mermaidSvg }}
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Loader2 className="w-4 h-4 animate-spin" /> Rendering Mermaid diagram…
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Mermaid Source (<code>.mmd</code>)
                      </p>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => void handleCopyMermaid()} className="btn-secondary btn-sm">
                          {copiedMermaid ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedMermaid ? 'Copied' : 'Copy Code'}
                        </button>
                        <button type="button" onClick={handleExportMermaid} className="btn-secondary btn-sm">
                          <Download className="w-3.5 h-3.5" /> Download .mmd
                        </button>
                      </div>
                    </div>
                    <pre className="rounded-xl border border-border bg-secondary/50 p-3 text-xs font-mono text-foreground overflow-x-auto max-h-64 whitespace-pre">
                      {mermaidCode}
                    </pre>
                  </div>
                </div>
              )}

              {/* Tab 3: BYO Icon Pack Uploader */}
              {mainTab === 'icons' && (
                <div className="p-4 space-y-4">
                  <div className="rounded-xl border border-border bg-secondary/40 p-3.5 flex items-start gap-2.5 text-xs text-muted-foreground">
                    <Info className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
                    <p>
                      <strong className="text-foreground">Built-in Draw.io icons work automatically.</strong> Exported <code>.drawio</code> files reference official AWS, Azure, and GCP stencils with zero setup. Upload your own <code>.zip</code>, <code>.svg</code>, <code>.png</code>, or Draw.io <code>.mxlibrary</code> pack here (stored privately in your browser&apos;s IndexedDB) to render custom vendor logos (e.g., Huawei Cloud, Alibaba, Databricks, Fortinet) inside S3T, PNG, and SOW <code>.docx</code>.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={iconInputRef}
                      type="file"
                      multiple
                      accept=".zip,.svg,.png,.mxlibrary,.xml"
                      className="hidden"
                      onChange={e => void handleUploadIcons(e.target.files)}
                    />
                    <button
                      type="button"
                      onClick={() => iconInputRef.current?.click()}
                      disabled={iconBusy}
                      className="btn-primary bg-brand-600 hover:bg-brand-700 text-white btn-sm"
                    >
                      {iconBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      Upload Icon Pack
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoMatchIcons}
                      disabled={customIcons.length === 0}
                      className="btn-secondary btn-sm disabled:opacity-40"
                    >
                      <Wand2 className="w-3.5 h-3.5" /> Auto-Match to Nodes
                    </button>
                    {customIcons.length > 0 && (
                      <button type="button" onClick={() => void handleClearIcons()} className="btn-ghost btn-sm text-red-600 dark:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" /> Clear All
                      </button>
                    )}
                    <div className="relative flex-1 min-w-[180px] ml-auto">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder="Filter icons…"
                        value={iconSearch}
                        onChange={e => setIconSearch(e.target.value)}
                        className="input text-xs pl-8 w-full"
                      />
                    </div>
                  </div>

                  {filteredIcons.length === 0 ? (
                    <div className="border border-dashed border-border rounded-xl p-10 text-center text-xs text-muted-foreground">
                      {customIcons.length === 0
                        ? 'No custom icon packs uploaded yet. Click "Upload Icon Pack" to add AWS, Azure, GCP, or custom SVGs/PNGs.'
                        : 'No icons match your filter.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                      {filteredIcons.map(icon => (
                        <div
                          key={icon.id}
                          className="rounded-xl border border-border bg-card p-2.5 flex flex-col items-center gap-1.5 group relative"
                        >
                          <img src={icon.dataUrl} alt={icon.name} className="w-9 h-9 object-contain" />
                          <p className="text-[11px] font-semibold text-foreground text-center truncate w-full" title={icon.name}>
                            {icon.name}
                          </p>
                          <p className="text-[9px] text-muted-foreground truncate w-full text-center">{icon.packName}</p>
                          <div className="flex gap-1 w-full pt-0.5">
                            {selectedNode && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateNode(selectedNode.id, { customIconId: icon.id });
                                  success('Icon assigned', `${icon.name} → ${selectedNode.label}`);
                                }}
                                className="flex-1 text-[10px] font-semibold py-0.5 rounded bg-brand-600 text-white hover:bg-brand-700"
                              >
                                Apply
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Delete icon ${icon.name}`}
                              onClick={() => void handleDeleteIcon(icon.id)}
                              className="p-1 rounded text-muted-foreground hover:text-red-500 border border-border"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Property Editor Pane */}
            <div className="xl:col-span-4 card overflow-hidden">
              <div className="px-3 py-2.5 border-b border-border bg-secondary/30 flex items-center gap-1">
                {([
                  { id: 'inspector', label: 'Inspector', icon: Box },
                  { id: 'nodes', label: `Nodes (${diagram.nodes.length})`, icon: Layers },
                  { id: 'edges', label: `Links (${diagram.edges.length})`, icon: Link2 },
                ] as const).map(tab => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInspectorTab(tab.id)}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                        inspectorTab === tab.id
                          ? 'bg-brand-600 text-white'
                          : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="p-4 space-y-4 max-h-[680px] overflow-y-auto">
                {/* Inspector Tab */}
                {inspectorTab === 'inspector' && (
                  <>
                    {selectedNode && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Component Properties</span>
                          <button
                            type="button"
                            onClick={() => deleteNode(selectedNode.id)}
                            className="text-xs text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>

                        <div className="space-y-1">
                          <label className="label text-xs" htmlFor="arch-node-label">Label</label>
                          <input
                            id="arch-node-label"
                            type="text"
                            value={selectedNode.label}
                            onChange={e => updateNode(selectedNode.id, { label: e.target.value })}
                            className="input text-sm w-full"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="label text-xs" htmlFor="arch-node-subtitle">Subtitle / Spec</label>
                          <input
                            id="arch-node-subtitle"
                            type="text"
                            value={selectedNode.subtitle ?? ''}
                            onChange={e => updateNode(selectedNode.id, { subtitle: e.target.value })}
                            className="input text-sm w-full"
                            placeholder="e.g. Redshift Serverless · Multi-AZ"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className="label text-xs" htmlFor="arch-node-zone">Zone</label>
                            <select
                              id="arch-node-zone"
                              value={selectedNode.zone}
                              onChange={e => updateNode(selectedNode.id, { zone: e.target.value as ArchZoneId })}
                              className="input text-xs w-full"
                            >
                              {ARCH_ZONES.map(z => (
                                <option key={z.id} value={z.id}>{z.label}</option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="label text-xs" htmlFor="arch-node-cat">Category</label>
                            <select
                              id="arch-node-cat"
                              value={selectedNode.category}
                              onChange={e => updateNode(selectedNode.id, { category: e.target.value as ArchServiceCategory })}
                              className="input text-xs w-full"
                            >
                              {ARCH_CATEGORIES.map(c => (
                                <option key={c.id} value={c.id}>{c.label}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="label text-xs" htmlFor="arch-node-provider">Stencil Provider Override</label>
                          <select
                            id="arch-node-provider"
                            value={selectedNode.provider ?? ''}
                            onChange={e => updateNode(selectedNode.id, { provider: (e.target.value || undefined) as CloudProvider | undefined })}
                            className="input text-xs w-full"
                          >
                            <option value="">Use diagram default ({diagram.provider.toUpperCase()})</option>
                            {ARCH_PROVIDERS.map(p => (
                              <option key={p.id} value={p.id}>{p.label}</option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="label text-xs" htmlFor="arch-node-icon">BYO Custom Icon</label>
                          <select
                            id="arch-node-icon"
                            value={selectedNode.customIconId ?? ''}
                            onChange={e => updateNode(selectedNode.id, { customIconId: e.target.value || undefined })}
                            className="input text-xs w-full"
                          >
                            <option value="">None (use built-in stencil)</option>
                            {customIcons.map(i => (
                              <option key={i.id} value={i.id}>{i.name} ({i.packName})</option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="label text-xs" htmlFor="arch-node-notes">Sizing / Design Notes</label>
                          <textarea
                            id="arch-node-notes"
                            rows={3}
                            value={selectedNode.notes ?? ''}
                            onChange={e => updateNode(selectedNode.id, { notes: e.target.value })}
                            className="input text-xs w-full resize-none"
                            placeholder="Optional notes included in SOW Architecture table…"
                          />
                        </div>
                      </div>
                    )}

                    {!selectedNode && selectedEdge && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Connection Properties</span>
                          <button
                            type="button"
                            onClick={() => deleteEdge(selectedEdge.id)}
                            className="text-xs text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className="label text-xs" htmlFor="arch-edge-src">Source</label>
                            <select
                              id="arch-edge-src"
                              value={selectedEdge.source}
                              onChange={e => {
                                if (e.target.value === selectedEdge.target) {
                                  toastError('Invalid connection', 'Select two different components.');
                                  return;
                                }
                                updateEdge(selectedEdge.id, { source: e.target.value });
                              }}
                              className="input text-xs w-full"
                            >
                              {diagram.nodes.map(n => (
                                <option key={n.id} value={n.id} disabled={n.id === selectedEdge.target}>
                                  {n.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="label text-xs" htmlFor="arch-edge-tgt">Target</label>
                            <select
                              id="arch-edge-tgt"
                              value={selectedEdge.target}
                              onChange={e => {
                                if (e.target.value === selectedEdge.source) {
                                  toastError('Invalid connection', 'Select two different components.');
                                  return;
                                }
                                updateEdge(selectedEdge.id, { target: e.target.value });
                              }}
                              className="input text-xs w-full"
                            >
                              {diagram.nodes.map(n => (
                                <option key={n.id} value={n.id} disabled={n.id === selectedEdge.source}>
                                  {n.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="label text-xs" htmlFor="arch-edge-label">Label</label>
                          <input
                            id="arch-edge-label"
                            type="text"
                            value={selectedEdge.label ?? ''}
                            onChange={e => updateEdge(selectedEdge.id, { label: e.target.value })}
                            className="input text-sm w-full"
                            placeholder="e.g. Delta Sync"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className="label text-xs" htmlFor="arch-edge-proto">Protocol</label>
                            <input
                              id="arch-edge-proto"
                              type="text"
                              value={selectedEdge.protocol ?? ''}
                              onChange={e => updateEdge(selectedEdge.id, { protocol: e.target.value })}
                              className="input text-xs w-full"
                              placeholder="HTTPS"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="label text-xs" htmlFor="arch-edge-style">Line Style</label>
                            <select
                              id="arch-edge-style"
                              value={selectedEdge.style ?? 'solid'}
                              onChange={e => updateEdge(selectedEdge.id, { style: e.target.value as 'solid' | 'dashed' })}
                              className="input text-xs w-full"
                            >
                              <option value="solid">Solid (Sync)</option>
                              <option value="dashed">Dashed (Async / IAM)</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}

                    {!selectedNode && !selectedEdge && (
                      <div className="space-y-3 py-6 text-center">
                        <p className="text-xs text-muted-foreground">
                          Click any component or connector in the diagram to inspect and edit its properties.
                        </p>
                        <button type="button" onClick={addNode} className="btn-secondary btn-sm">
                          <Plus className="w-3.5 h-3.5" /> Add Component
                        </button>
                      </div>
                    )}

                    {/* Diagram Summary */}
                    <div className="pt-3 border-t border-border space-y-1">
                      <label className="label text-xs" htmlFor="arch-summary">Architecture Summary (SOW)</label>
                      <textarea
                        id="arch-summary"
                        rows={4}
                        value={diagram.summary}
                        onChange={e => persistDiagram({ ...diagram, summary: e.target.value })}
                        className="input text-xs w-full resize-none"
                      />
                    </div>
                  </>
                )}

                {/* Nodes List Tab */}
                {inspectorTab === 'nodes' && (
                  <div className="space-y-3">
                    <button type="button" onClick={addNode} className="btn-primary btn-sm w-full bg-brand-600 hover:bg-brand-700 text-white">
                      <Plus className="w-3.5 h-3.5" /> Add Component
                    </button>
                    <div className="space-y-1.5">
                      {diagram.nodes.map(n => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setSelectedNodeId(n.id);
                            setSelectedEdgeId(null);
                            setInspectorTab('inspector');
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                            selectedNodeId === n.id
                              ? 'border-brand-500 bg-brand-500/10'
                              : 'border-border hover:bg-secondary/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground truncate">{n.label}</span>
                            <span
                              className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
                              style={{ backgroundColor: `${ARCH_ZONE_MAP[n.zone].color}22`, color: ARCH_ZONE_MAP[n.zone].color }}
                            >
                              {ARCH_ZONE_MAP[n.zone].shortLabel}
                            </span>
                          </div>
                          {n.subtitle && <p className="text-[10px] text-muted-foreground truncate mt-0.5">{n.subtitle}</p>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Edges List Tab */}
                {inspectorTab === 'edges' && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-xl border border-border bg-secondary/40 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Add Connection</p>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label="New connection source"
                          value={newEdgeSource}
                          onChange={e => setNewEdgeSource(e.target.value)}
                          className="input text-xs"
                        >
                          <option value="">Source…</option>
                          {diagram.nodes.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}
                        </select>
                        <select
                          aria-label="New connection target"
                          value={newEdgeTarget}
                          onChange={e => setNewEdgeTarget(e.target.value)}
                          className="input text-xs"
                        >
                          <option value="">Target…</option>
                          {diagram.nodes.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Label"
                          value={newEdgeLabel}
                          onChange={e => setNewEdgeLabel(e.target.value)}
                          className="input text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Protocol"
                          value={newEdgeProtocol}
                          onChange={e => setNewEdgeProtocol(e.target.value)}
                          className="input text-xs"
                        />
                      </div>
                      <button type="button" onClick={addEdge} className="btn-primary btn-sm w-full bg-brand-600 hover:bg-brand-700 text-white">
                        <Plus className="w-3.5 h-3.5" /> Add Link
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {diagram.edges.map(e => {
                        const s = diagram.nodes.find(n => n.id === e.source)?.label ?? e.source;
                        const t = diagram.nodes.find(n => n.id === e.target)?.label ?? e.target;
                        return (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => {
                              setSelectedEdgeId(e.id);
                              setSelectedNodeId(null);
                              setInspectorTab('inspector');
                            }}
                            className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                              selectedEdgeId === e.id
                                ? 'border-brand-500 bg-brand-500/10'
                                : 'border-border hover:bg-secondary/60'
                            }`}
                          >
                            <p className="text-xs font-semibold text-foreground truncate">{s} → {t}</p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {[e.label, e.protocol, e.style === 'dashed' ? 'dashed' : 'solid'].filter(Boolean).join(' · ')}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
