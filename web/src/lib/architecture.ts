// S3T — Solution Architecture Diagram Model, Layout Engine, Mermaid, Draw.io & SVG/PNG Exporters
// Zero copyrighted cloud-vendor assets are bundled: exported .drawio files reference draw.io's
// built-in official stencil identifiers (mxgraph.aws4.*, img/lib/azure2/*, mxgraph.gcp2.*).

export type CloudProvider = 'aws' | 'azure' | 'gcp' | 'hybrid' | 'on-prem' | 'neutral';

export type ArchZoneId =
  | 'users'
  | 'edge_security'
  | 'app_compute'
  | 'data_ai'
  | 'integration'
  | 'ops_governance';

export type ArchServiceCategory =
  | 'users'
  | 'waf_gateway'
  | 'network'
  | 'compute'
  | 'container'
  | 'serverless'
  | 'database'
  | 'data_warehouse'
  | 'storage'
  | 'streaming'
  | 'ai_ml'
  | 'identity'
  | 'monitoring'
  | 'integration'
  | 'external';

export type ArchDirection = 'LR' | 'TB';

export interface ArchNode {
  id: string;
  label: string;
  subtitle?: string;
  zone: ArchZoneId;
  category: ArchServiceCategory;
  provider?: CloudProvider;
  customIconId?: string;
  notes?: string;
}

export interface ArchEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  protocol?: string;
  style?: 'solid' | 'dashed';
}

export interface ArchitectureDiagram {
  title: string;
  summary: string;
  provider: CloudProvider;
  direction: ArchDirection;
  nodes: ArchNode[];
  edges: ArchEdge[];
  updated_at: string;
  source?: 'template' | 'local' | 'cloud' | 'manual';
}

export interface CustomIconAsset {
  id: string;
  name: string;
  packName: string;
  mimeType: string;
  dataUrl: string;
  tags: string[];
  uploaded_at: string;
}

export interface ZoneMeta {
  id: ArchZoneId;
  label: string;
  shortLabel: string;
  color: string;
  fillLight: string;
  fillDark: string;
  borderLight: string;
  borderDark: string;
  mermaidFill: string;
  mermaidStroke: string;
}

export const ARCH_ZONES: ZoneMeta[] = [
  {
    id: 'users',
    label: 'Users & Channels',
    shortLabel: 'Users',
    color: '#6366f1',
    fillLight: '#eef2ff',
    fillDark: 'rgba(99,102,241,0.10)',
    borderLight: '#a5b4fc',
    borderDark: 'rgba(129,140,248,0.45)',
    mermaidFill: '#eef2ff',
    mermaidStroke: '#6366f1',
  },
  {
    id: 'edge_security',
    label: 'Edge & Security',
    shortLabel: 'Edge / Sec',
    color: '#ef4444',
    fillLight: '#fef2f2',
    fillDark: 'rgba(239,68,68,0.10)',
    borderLight: '#fca5a5',
    borderDark: 'rgba(248,113,113,0.45)',
    mermaidFill: '#fef2f2',
    mermaidStroke: '#ef4444',
  },
  {
    id: 'app_compute',
    label: 'Application & Compute',
    shortLabel: 'Compute',
    color: '#3b82f6',
    fillLight: '#eff6ff',
    fillDark: 'rgba(59,130,246,0.10)',
    borderLight: '#93c5fd',
    borderDark: 'rgba(96,165,250,0.45)',
    mermaidFill: '#eff6ff',
    mermaidStroke: '#3b82f6',
  },
  {
    id: 'data_ai',
    label: 'Data & AI Platform',
    shortLabel: 'Data & AI',
    color: '#10b981',
    fillLight: '#ecfdf5',
    fillDark: 'rgba(16,185,129,0.10)',
    borderLight: '#6ee7b7',
    borderDark: 'rgba(52,211,153,0.45)',
    mermaidFill: '#ecfdf5',
    mermaidStroke: '#10b981',
  },
  {
    id: 'integration',
    label: 'Integration & External',
    shortLabel: 'Integration',
    color: '#f59e0b',
    fillLight: '#fffbeb',
    fillDark: 'rgba(245,158,11,0.10)',
    borderLight: '#fcd34d',
    borderDark: 'rgba(251,191,36,0.45)',
    mermaidFill: '#fffbeb',
    mermaidStroke: '#f59e0b',
  },
  {
    id: 'ops_governance',
    label: 'Ops, IAM & Governance',
    shortLabel: 'Ops & Gov',
    color: '#8b5cf6',
    fillLight: '#f5f3ff',
    fillDark: 'rgba(139,92,246,0.10)',
    borderLight: '#c4b5fd',
    borderDark: 'rgba(167,139,250,0.45)',
    mermaidFill: '#f5f3ff',
    mermaidStroke: '#8b5cf6',
  },
];

export const ARCH_ZONE_MAP: Record<ArchZoneId, ZoneMeta> = ARCH_ZONES.reduce(
  (acc, z) => {
    acc[z.id] = z;
    return acc;
  },
  {} as Record<ArchZoneId, ZoneMeta>
);

export const ARCH_PROVIDERS: { id: CloudProvider; label: string; badge: string }[] = [
  { id: 'aws', label: 'AWS', badge: 'AWS' },
  { id: 'azure', label: 'Azure', badge: 'AZR' },
  { id: 'gcp', label: 'Google Cloud (GCP)', badge: 'GCP' },
  { id: 'hybrid', label: 'Hybrid Cloud', badge: 'HYB' },
  { id: 'on-prem', label: 'On-Premises', badge: 'ONP' },
  { id: 'neutral', label: 'Vendor-Neutral', badge: 'STD' },
];

export const ARCH_CATEGORIES: { id: ArchServiceCategory; label: string; short: string }[] = [
  { id: 'users', label: 'Users / Clients', short: 'USR' },
  { id: 'waf_gateway', label: 'WAF / API Gateway', short: 'GW' },
  { id: 'network', label: 'Network / VPC / CDN', short: 'NET' },
  { id: 'compute', label: 'Compute / VMs', short: 'CMP' },
  { id: 'container', label: 'Containers / K8s', short: 'K8S' },
  { id: 'serverless', label: 'Serverless / Functions', short: 'FN' },
  { id: 'database', label: 'Database (SQL / NoSQL)', short: 'DB' },
  { id: 'data_warehouse', label: 'Data Warehouse / Lakehouse', short: 'DW' },
  { id: 'storage', label: 'Object Storage', short: 'STR' },
  { id: 'streaming', label: 'Streaming / Messaging', short: 'STRM' },
  { id: 'ai_ml', label: 'AI / ML / GenAI', short: 'AI' },
  { id: 'identity', label: 'Identity / IAM / KMS', short: 'IAM' },
  { id: 'monitoring', label: 'Monitoring / SIEM / Logs', short: 'OBS' },
  { id: 'integration', label: 'Integration / ETL / CDC', short: 'ETL' },
  { id: 'external', label: 'External System / Legacy', short: 'EXT' },
];

export const ARCH_CATEGORY_MAP: Record<ArchServiceCategory, { label: string; short: string }> =
  ARCH_CATEGORIES.reduce(
    (acc, c) => {
      acc[c.id] = { label: c.label, short: c.short };
      return acc;
    },
    {} as Record<ArchServiceCategory, { label: string; short: string }>
  );

// ─── Native Draw.io Stencil References (Zero Bundled Vendor Assets) ──────────
const DRAWIO_AWS_STENCILS: Record<ArchServiceCategory, string> = {
  users: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#232F3D;strokeColor=none;shape=mxgraph.aws4.users;',
  waf_gateway: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#E7157B;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.api_gateway;',
  network: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#8C4FFF;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.cloudfront;',
  compute: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#ED7100;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.ec2;',
  container: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#ED7100;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.eks;',
  serverless: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#ED7100;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.lambda;',
  database: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#C925D1;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.rds;',
  data_warehouse: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#8C4FFF;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.redshift;',
  storage: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#7AA116;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.s3;',
  streaming: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#8C4FFF;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.kinesis;',
  ai_ml: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#01A88D;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.bedrock;',
  identity: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#DD344C;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.identity_and_access_management;',
  monitoring: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#E7157B;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.cloudwatch;',
  integration: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#8C4FFF;strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.glue;',
  external: 'sketch=0;outlineConnect=0;fontColor=#232F3E;fillColor=#232F3D;strokeColor=none;shape=mxgraph.aws4.traditional_server;',
};

const DRAWIO_AZURE_STENCILS: Record<ArchServiceCategory, string> = {
  users: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/identity/Users.svg;',
  waf_gateway: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/networking/Application_Gateways.svg;',
  network: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/networking/Virtual_Networks.svg;',
  compute: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/compute/Virtual_Machine.svg;',
  container: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/compute/Kubernetes_Services.svg;',
  serverless: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/compute/Function_Apps.svg;',
  database: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/databases/SQL_Database.svg;',
  data_warehouse: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/analytics/Azure_Synapse_Analytics.svg;',
  storage: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/storage/Storage_Accounts.svg;',
  streaming: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/analytics/Event_Hubs.svg;',
  ai_ml: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/ai_machine_learning/Azure_OpenAI.svg;',
  identity: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/identity/Azure_Active_Directory.svg;',
  monitoring: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/management_governance/Monitor.svg;',
  integration: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/databases/Data_Factories.svg;',
  external: 'image;aspect=fixed;html=1;align=center;fontSize=11;image=img/lib/azure2/general/Resource_Groups.svg;',
};

const DRAWIO_GCP_STENCILS: Record<ArchServiceCategory, string> = {
  users: 'sketch=0;html=1;shape=mxgraph.gcp2.users;fillColor=#4285F4;strokeColor=none;',
  waf_gateway: 'sketch=0;html=1;shape=mxgraph.gcp2.cloud_armor;fillColor=#4285F4;strokeColor=none;',
  network: 'sketch=0;html=1;shape=mxgraph.gcp2.virtual_private_cloud;fillColor=#4285F4;strokeColor=none;',
  compute: 'sketch=0;html=1;shape=mxgraph.gcp2.compute_engine;fillColor=#4285F4;strokeColor=none;',
  container: 'sketch=0;html=1;shape=mxgraph.gcp2.kubernetes_engine;fillColor=#4285F4;strokeColor=none;',
  serverless: 'sketch=0;html=1;shape=mxgraph.gcp2.cloud_functions;fillColor=#4285F4;strokeColor=none;',
  database: 'sketch=0;html=1;shape=mxgraph.gcp2.cloud_sql;fillColor=#4285F4;strokeColor=none;',
  data_warehouse: 'sketch=0;html=1;shape=mxgraph.gcp2.bigquery;fillColor=#4285F4;strokeColor=none;',
  storage: 'sketch=0;html=1;shape=mxgraph.gcp2.cloud_storage;fillColor=#4285F4;strokeColor=none;',
  streaming: 'sketch=0;html=1;shape=mxgraph.gcp2.cloud_pubsub;fillColor=#4285F4;strokeColor=none;',
  ai_ml: 'sketch=0;html=1;shape=mxgraph.gcp2.ai_platform;fillColor=#4285F4;strokeColor=none;',
  identity: 'sketch=0;html=1;shape=mxgraph.gcp2.cloud_iam;fillColor=#4285F4;strokeColor=none;',
  monitoring: 'sketch=0;html=1;shape=mxgraph.gcp2.stackdriver;fillColor=#4285F4;strokeColor=none;',
  integration: 'sketch=0;html=1;shape=mxgraph.gcp2.dataflow;fillColor=#4285F4;strokeColor=none;',
  external: 'sketch=0;html=1;shape=mxgraph.gcp2.on_prem_server;fillColor=#64748b;strokeColor=none;',
};

export function getDrawioNodeStyle(
  node: ArchNode,
  defaultProvider: CloudProvider,
  customIcon?: CustomIconAsset
): { style: string; iconOnly: boolean } {
  if (customIcon) {
    // Draw.io style strings delimit properties with `;`, so strip `;base64,` inside data URIs
    const drawioImg = customIcon.dataUrl.replace(/;base64,/, ',');
    return {
      style: `shape=image;html=1;verticalLabelPosition=bottom;labelBackgroundColor=#ffffff;verticalAlign=top;aspect=fixed;imageAspect=0;image=${drawioImg};fontSize=11;fontColor=#0f172a;`,
      iconOnly: true,
    };
  }
  const provider = node.provider ?? defaultProvider;
  if (provider === 'aws') {
    return {
      style: `${DRAWIO_AWS_STENCILS[node.category]}verticalLabelPosition=bottom;verticalAlign=top;align=center;fontSize=11;html=1;`,
      iconOnly: true,
    };
  }
  if (provider === 'azure') {
    return {
      style: `${DRAWIO_AZURE_STENCILS[node.category]}verticalLabelPosition=bottom;verticalAlign=top;fontColor=#0f172a;`,
      iconOnly: true,
    };
  }
  if (provider === 'gcp') {
    return {
      style: `${DRAWIO_GCP_STENCILS[node.category]}verticalLabelPosition=bottom;verticalAlign=top;align=center;fontSize=11;fontColor=#0f172a;`,
      iconOnly: true,
    };
  }
  const zone = ARCH_ZONE_MAP[node.zone];
  return {
    style: `rounded=1;whiteSpace=wrap;html=1;arcSize=12;fillColor=#ffffff;strokeColor=${zone.color};strokeWidth=1.5;fontColor=#0f172a;fontSize=11;shadow=0;`,
    iconOnly: false,
  };
}

// ─── Deterministic Layout Engine ─────────────────────────────────────────────
export interface LayoutZone {
  meta: ZoneMeta;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutNode {
  node: ArchNode;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ArchitectureLayout {
  width: number;
  height: number;
  zones: LayoutZone[];
  nodes: LayoutNode[];
  nodeById: Record<string, LayoutNode>;
}

const NODE_W = 196;
const NODE_H = 66;
const NODE_GAP_X = 24;
const NODE_GAP_Y = 20;
const ZONE_PAD_X = 18;
const ZONE_PAD_TOP = 38;
const ZONE_PAD_BOTTOM = 18;
const ZONE_GAP = 64;
const OUTER_PAD = 28;
const HEADER_SPACE = 64;

export function computeArchitectureLayout(diagram: ArchitectureDiagram): ArchitectureLayout {
  const populatedZones = ARCH_ZONES.filter(z => diagram.nodes.some(n => n.zone === z.id));
  const zones: LayoutZone[] = [];
  const nodes: LayoutNode[] = [];
  const nodeById: Record<string, LayoutNode> = {};

  if (populatedZones.length === 0) {
    return { width: 820, height: 320, zones: [], nodes: [], nodeById: {} };
  }

  if (diagram.direction === 'LR') {
    let maxZoneH = 160;
    const zoneNodeGroups = populatedZones.map(meta => {
      const zNodes = diagram.nodes.filter(n => n.zone === meta.id);
      const cols = zNodes.length > 4 ? 2 : 1;
      const rows = Math.ceil(zNodes.length / cols);
      const h = ZONE_PAD_TOP + rows * NODE_H + Math.max(0, rows - 1) * NODE_GAP_Y + ZONE_PAD_BOTTOM;
      const w = ZONE_PAD_X * 2 + cols * NODE_W + Math.max(0, cols - 1) * NODE_GAP_X;
      if (h > maxZoneH) maxZoneH = h;
      return { meta, zNodes, cols, w };
    });

    let curX = OUTER_PAD;
    for (const grp of zoneNodeGroups) {
      zones.push({
        meta: grp.meta,
        x: curX,
        y: HEADER_SPACE,
        w: grp.w,
        h: maxZoneH,
      });

      const rows = Math.ceil(grp.zNodes.length / grp.cols);
      const contentH = rows * NODE_H + Math.max(0, rows - 1) * NODE_GAP_Y;
      const startY = HEADER_SPACE + ZONE_PAD_TOP + Math.max(0, (maxZoneH - ZONE_PAD_TOP - ZONE_PAD_BOTTOM - contentH) / 2);

      grp.zNodes.forEach((node, idx) => {
        const col = idx % grp.cols;
        const row = Math.floor(idx / grp.cols);
        const ln: LayoutNode = {
          node,
          x: curX + ZONE_PAD_X + col * (NODE_W + NODE_GAP_X),
          y: startY + row * (NODE_H + NODE_GAP_Y),
          w: NODE_W,
          h: NODE_H,
        };
        nodes.push(ln);
        nodeById[node.id] = ln;
      });
      curX += grp.w + ZONE_GAP;
    }

    return {
      width: Math.max(760, curX - ZONE_GAP + OUTER_PAD),
      height: HEADER_SPACE + maxZoneH + OUTER_PAD,
      zones,
      nodes,
      nodeById,
    };
  }

  // Top-to-Bottom ('TB') horizontal swimlane bands
  let maxZoneW = 540;
  const bandGroups = populatedZones.map(meta => {
    const zNodes = diagram.nodes.filter(n => n.zone === meta.id);
    const maxCols = 4;
    const cols = Math.min(maxCols, Math.max(1, zNodes.length));
    const rows = Math.ceil(zNodes.length / maxCols);
    const w = ZONE_PAD_X * 2 + cols * NODE_W + Math.max(0, cols - 1) * NODE_GAP_X;
    const h = ZONE_PAD_TOP + rows * NODE_H + Math.max(0, rows - 1) * NODE_GAP_Y + ZONE_PAD_BOTTOM;
    if (w > maxZoneW) maxZoneW = w;
    return { meta, zNodes, maxCols, h };
  });

  let curY = HEADER_SPACE;
  for (const grp of bandGroups) {
    zones.push({
      meta: grp.meta,
      x: OUTER_PAD,
      y: curY,
      w: maxZoneW,
      h: grp.h,
    });

    const rowCount = Math.ceil(grp.zNodes.length / grp.maxCols);
    grp.zNodes.forEach((node, idx) => {
      const row = Math.floor(idx / grp.maxCols);
      const col = idx % grp.maxCols;
      const itemsInRow = row === rowCount - 1 ? grp.zNodes.length - row * grp.maxCols : grp.maxCols;
      const rowW = itemsInRow * NODE_W + Math.max(0, itemsInRow - 1) * NODE_GAP_X;
      const startX = OUTER_PAD + (maxZoneW - rowW) / 2;
      const ln: LayoutNode = {
        node,
        x: startX + col * (NODE_W + NODE_GAP_X),
        y: curY + ZONE_PAD_TOP + row * (NODE_H + NODE_GAP_Y),
        w: NODE_W,
        h: NODE_H,
      };
      nodes.push(ln);
      nodeById[node.id] = ln;
    });
    curY += grp.h + ZONE_GAP;
  }

  return {
    width: maxZoneW + OUTER_PAD * 2,
    height: curY - ZONE_GAP + OUTER_PAD,
    zones,
    nodes,
    nodeById,
  };
}

// ─── Escaping Helpers ────────────────────────────────────────────────────────
function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeMermaidId(id: string): string {
  const clean = id.replace(/[^A-Za-z0-9_]/g, '_');
  return /^[A-Za-z_]/.test(clean) ? clean : `n_${clean}`;
}

function sanitizeMermaidText(raw: string): string {
  return raw
    .replace(/["`<>]/g, "'")
    .replace(/[[{]/g, '(')
    .replace(/[\]}]/g, ')')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function wrapText(text: string, maxChars: number, maxLines = 2): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > maxChars - 1 ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
  }
  return lines;
}

// ─── Mermaid Generator ───────────────────────────────────────────────────────
export function generateMermaidCode(
  diagram: ArchitectureDiagram,
  theme: 'light' | 'dark' = 'light'
): string {
  const lines: string[] = [`flowchart ${diagram.direction || 'LR'}`];

  if (diagram.nodes.length === 0) {
    lines.push('  empty["No architecture components defined yet"]');
    return lines.join('\n');
  }

  for (const zone of ARCH_ZONES) {
    const zNodes = diagram.nodes.filter(n => n.zone === zone.id);
    if (zNodes.length === 0) continue;
    const sgId = `zone_${zone.id}`;
    lines.push(`  subgraph ${sgId}["${sanitizeMermaidText(zone.label) || 'Zone'}"]`);
    for (const n of zNodes) {
      const mId = sanitizeMermaidId(n.id);
      const rawTitle = sanitizeMermaidText(n.label).replace(/[()]/g, '').trim();
      const title = rawTitle || sanitizeMermaidText(n.subtitle || '') || 'Component';
      const subClean = n.subtitle ? sanitizeMermaidText(n.subtitle).replace(/[()]/g, '').trim() : '';
      const sub = subClean && rawTitle ? ` - ${subClean}` : '';
      lines.push(`    ${mId}["${title}${sub}"]`);
    }
    lines.push('  end');
  }

  const validIds = new Set(diagram.nodes.map(n => n.id));
  for (const e of diagram.edges) {
    if (!validIds.has(e.source) || !validIds.has(e.target)) continue;
    const src = sanitizeMermaidId(e.source);
    const tgt = sanitizeMermaidId(e.target);
    const edgeText = [e.label, e.protocol].filter(Boolean).join(' / ');
    const safeLabel = sanitizeMermaidText(edgeText);
    const arrow = e.style === 'dashed' ? '-.->' : '-->';
    if (safeLabel) {
      lines.push(`  ${src} ${e.style === 'dashed' ? `-. "${safeLabel}" .->` : `-->|"${safeLabel}"|`} ${tgt}`);
    } else {
      lines.push(`  ${src} ${arrow} ${tgt}`);
    }
  }

  const isDark = theme === 'dark';
  for (const zone of ARCH_ZONES) {
    if (!diagram.nodes.some(n => n.zone === zone.id)) continue;
    const fill = isDark ? zone.fillDark : zone.mermaidFill;
    const stroke = isDark ? zone.borderDark : zone.mermaidStroke;
    const textColor = isDark ? '#e2e8f0' : '#0f172a';
    lines.push(`  style zone_${zone.id} fill:${fill},stroke:${stroke},stroke-width:1.5px,color:${textColor}`);
  }

  return lines.join('\n');
}

// ─── Draw.io (.drawio) XML Exporter ──────────────────────────────────────────
export function generateDrawioXml(
  diagram: ArchitectureDiagram,
  customIcons: CustomIconAsset[] = []
): string {
  const layout = computeArchitectureLayout(diagram);
  const iconMap = new Map(customIcons.map(i => [i.id, i]));
  const cells: string[] = [
    '<mxCell id="0"/>',
    '<mxCell id="1" parent="0"/>',
  ];

  // Title banner
  cells.push(
    `<mxCell id="title" value="${escapeXml(`${diagram.title} (${diagram.provider.toUpperCase()})`)}" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;fontSize=16;fontStyle=1;fontColor=#0f172a;" vertex="1" parent="1">` +
      `<mxGeometry x="${OUTER_PAD}" y="14" width="${Math.max(400, layout.width - OUTER_PAD * 2)}" height="32" as="geometry"/>` +
    `</mxCell>`
  );

  // Zone containers
  for (const z of layout.zones) {
    const zStyle = `swimlane;whiteSpace=wrap;html=1;startSize=28;rounded=1;arcSize=6;fillColor=${z.meta.fillLight};strokeColor=${z.meta.color};strokeWidth=1.5;fontStyle=1;fontSize=12;fontColor=#0f172a;collapsible=0;`;
    cells.push(
      `<mxCell id="zone-${escapeXml(z.meta.id)}" value="${escapeXml(z.meta.label)}" style="${escapeXml(zStyle)}" vertex="1" parent="1">` +
        `<mxGeometry x="${Math.round(z.x)}" y="${Math.round(z.y)}" width="${Math.round(z.w)}" height="${Math.round(z.h)}" as="geometry"/>` +
      `</mxCell>`
    );
  }

  // Nodes (inside their zone container with relative coordinates)
  const zoneById = new Map(layout.zones.map(z => [z.meta.id, z]));
  for (const ln of layout.nodes) {
    const parentZone = zoneById.get(ln.node.zone);
    const parentId = parentZone ? `zone-${parentZone.meta.id}` : '1';
    const relX = parentZone ? ln.x - parentZone.x : ln.x;
    const relY = parentZone ? ln.y - parentZone.y : ln.y;
    const customIcon = ln.node.customIconId ? iconMap.get(ln.node.customIconId) : undefined;
    const { style, iconOnly } = getDrawioNodeStyle(ln.node, diagram.provider, customIcon);
    // Escape XML exactly ONCE (outer attribute); sanitize raw < > so Draw.io HTML label stays valid
    const safeText = (s: string) => s.replace(/</g, '(').replace(/>/g, ')');
    const labelHtml = ln.node.subtitle
      ? `${safeText(ln.node.label)}<br/><font style="font-size:9px;color:#475569">${safeText(ln.node.subtitle)}</font>`
      : safeText(ln.node.label);

    if (iconOnly) {
      const iconSize = 48;
      const iconX = relX + (ln.w - iconSize) / 2;
      const iconY = relY + 2;
      cells.push(
        `<mxCell id="node-${escapeXml(ln.node.id)}" value="${escapeXml(labelHtml)}" style="${escapeXml(style)}" vertex="1" parent="${escapeXml(parentId)}">` +
          `<mxGeometry x="${Math.round(iconX)}" y="${Math.round(iconY)}" width="${iconSize}" height="${iconSize}" as="geometry"/>` +
        `</mxCell>`
      );
    } else {
      cells.push(
        `<mxCell id="node-${escapeXml(ln.node.id)}" value="${escapeXml(labelHtml)}" style="${escapeXml(style)}" vertex="1" parent="${escapeXml(parentId)}">` +
          `<mxGeometry x="${Math.round(relX)}" y="${Math.round(relY)}" width="${Math.round(ln.w)}" height="${Math.round(ln.h)}" as="geometry"/>` +
        `</mxCell>`
      );
    }
  }

  // Edges
  for (const e of diagram.edges) {
    if (!layout.nodeById[e.source] || !layout.nodeById[e.target]) continue;
    const eLabel = [e.label, e.protocol].filter(Boolean).join(' · ');
    const dashed = e.style === 'dashed' ? 'dashed=1;dashPattern=6 4;' : '';
    const eStyle = `edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#475569;strokeWidth=1.5;endArrow=classic;endFill=1;fontSize=9;fontColor=#334155;labelBackgroundColor=#ffffff;${dashed}`;
    cells.push(
      `<mxCell id="edge-${escapeXml(e.id)}" value="${escapeXml(eLabel)}" style="${escapeXml(eStyle)}" edge="1" source="node-${escapeXml(e.source)}" target="node-${escapeXml(e.target)}" parent="1">` +
        `<mxGeometry relative="1" as="geometry"/>` +
      `</mxCell>`
    );
  }

  const modDate = diagram.updated_at || new Date().toISOString();
  return [
    `<mxfile host="S3T" modified="${escapeXml(modDate)}" agent="S3T Solution Architecture" version="24.0.0" type="device">`,
    `  <diagram id="s3t-arch" name="${escapeXml(diagram.title)}">`,
    `    <mxGraphModel dx="1420" dy="820" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${Math.max(1169, Math.round(layout.width))}" pageHeight="${Math.max(827, Math.round(layout.height))}" math="0" shadow="0">`,
    `      <root>`,
    ...cells.map(c => `        ${c}`),
    `      </root>`,
    `    </mxGraphModel>`,
    `  </diagram>`,
    `</mxfile>`,
  ].join('\n');
}

// ─── Self-Contained SVG Renderer & PNG Converter ─────────────────────────────
function computeEdgePath(src: LayoutNode, tgt: LayoutNode, direction: ArchDirection): { d: string; lx: number; ly: number } {
  const sx = src.x + src.w / 2;
  const sy = src.y + src.h / 2;
  const tx = tgt.x + tgt.w / 2;
  const ty = tgt.y + tgt.h / 2;

  if (Math.abs(sx - tx) > Math.abs(sy - ty) || (direction === 'LR' && src.x !== tgt.x)) {
    const goRight = tx >= sx;
    const x1 = goRight ? src.x + src.w : src.x;
    const y1 = sy;
    const x2 = goRight ? tgt.x : tgt.x + tgt.w;
    const y2 = ty;
    const midX = (x1 + x2) / 2;
    return {
      d: `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`,
      lx: midX,
      ly: (y1 + y2) / 2,
    };
  }

  const goDown = ty >= sy;
  const x1 = sx;
  const y1 = goDown ? src.y + src.h : src.y;
  const x2 = tx;
  const y2 = goDown ? tgt.y : tgt.y + tgt.h;
  const midY = (y1 + y2) / 2;
  return {
    d: `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`,
    lx: (x1 + x2) / 2,
    ly: midY,
  };
}

export interface PlacedEdgeLabel {
  lx: number;
  ly: number;
  tw: number;
  text: string;
}

export function computeEdgeLabelPositions(
  layout: ArchitectureLayout,
  edges: ArchEdge[],
  direction: ArchDirection
): Record<string, PlacedEdgeLabel> {
  const placed: Record<string, PlacedEdgeLabel> = {};
  const boxes: { x1: number; y1: number; x2: number; y2: number }[] = layout.nodes.map(n => ({
    x1: n.x - 4,
    y1: n.y - 4,
    x2: n.x + n.w + 4,
    y2: n.y + n.h + 4,
  }));

  const overlapArea = (a: { x1: number; y1: number; x2: number; y2: number }, b: { x1: number; y1: number; x2: number; y2: number }) => {
    const ox = Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1));
    const oy = Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
    return ox * oy;
  };

  const pillH = 15;
  const candidateOffsets: [number, number][] = [
    [0, 0],
    [0, -18], [0, 18],
    [0, -34], [0, 34],
    [0, -50], [0, 50],
    [0, -66], [0, 66],
    [-40, -18], [40, -18],
    [-40, 18], [40, 18],
    [-70, 0], [70, 0],
    [0, -82], [0, 82],
  ];

  for (const e of edges) {
    const raw = [e.label, e.protocol].filter(Boolean).join(' · ');
    if (!raw) continue;
    const src = layout.nodeById[e.source];
    const tgt = layout.nodeById[e.target];
    if (!src || !tgt) continue;
    const text = raw.length > 24 ? `${raw.slice(0, 23)}…` : raw;
    const tw = Math.min(134, text.length * 5.6 + 10);
    const { lx: baseX, ly: baseY } = computeEdgePath(src, tgt, direction);

    let bestX = baseX;
    let bestY = baseY;
    let bestScore = Number.POSITIVE_INFINITY;

    for (const [dx, dy] of candidateOffsets) {
      const cx = Math.max(tw / 2 + 8, Math.min(layout.width - tw / 2 - 8, baseX + dx));
      const cy = Math.max(pillH / 2 + 8, Math.min(layout.height - pillH / 2 - 8, baseY + dy));
      const cand = { x1: cx - tw / 2 - 2, y1: cy - pillH / 2 - 2, x2: cx + tw / 2 + 2, y2: cy + pillH / 2 + 2 };
      let score = 0;
      for (const b of boxes) score += overlapArea(cand, b);
      // Slight preference for staying close to the original edge midpoint
      score += (Math.abs(dx) + Math.abs(dy)) * 0.05;
      if (score < bestScore) {
        bestScore = score;
        bestX = cx;
        bestY = cy;
        if (score < 1) break;
      }
    }

    placed[e.id] = { lx: bestX, ly: bestY, tw, text };
    boxes.push({ x1: bestX - tw / 2 - 2, y1: bestY - pillH / 2 - 2, x2: bestX + tw / 2 + 2, y2: bestY + pillH / 2 + 2 });
  }

  return placed;
}

export function renderArchitectureSvg(
  diagram: ArchitectureDiagram,
  customIcons: CustomIconAsset[] = [],
  theme: 'light' | 'dark' = 'light'
): string {
  const layout = computeArchitectureLayout(diagram);
  const iconMap = new Map(customIcons.map(i => [i.id, i]));
  const isDark = theme === 'dark';
  const bg = isDark ? '#0b1120' : '#ffffff';
  const titleColor = isDark ? '#f8fafc' : '#0f172a';
  const subColor = isDark ? '#94a3b8' : '#475569';
  const cardBg = isDark ? '#111827' : '#ffffff';
  const edgeStroke = isDark ? '#94a3b8' : '#475569';
  const pillBg = isDark ? '#0f172a' : '#f8fafc';

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${Math.round(layout.width)} ${Math.round(layout.height)}" width="${Math.round(layout.width)}" height="${Math.round(layout.height)}" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif">`,
    `<defs>`,
    `  <marker id="s3t-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">`,
    `    <path d="M 0 1 L 10 5 L 0 9 z" fill="${edgeStroke}"/>`,
    `  </marker>`,
    `</defs>`,
    `<rect width="100%" height="100%" rx="12" fill="${bg}"/>`,
    `<text x="${OUTER_PAD}" y="30" font-size="16" font-weight="700" fill="${titleColor}">${escapeXml(diagram.title)}</text>`,
    `<text x="${OUTER_PAD}" y="48" font-size="10.5" fill="${subColor}">${escapeXml(`${diagram.provider.toUpperCase()} · ${diagram.nodes.length} components · ${diagram.edges.length} connections · Generated by S3T`)}</text>`,
  ];

  // Zones
  for (const z of layout.zones) {
    const fill = isDark ? z.meta.fillDark : z.meta.fillLight;
    const stroke = isDark ? z.meta.borderDark : z.meta.borderLight;
    parts.push(
      `<g>`,
      `  <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`,
      `  <rect x="${z.x + 12}" y="${z.y + 10}" width="8" height="8" rx="2" fill="${z.meta.color}"/>`,
      `  <text x="${z.x + 26}" y="${z.y + 18}" font-size="10.5" font-weight="700" letter-spacing="0.4" fill="${titleColor}">${escapeXml(z.meta.label.toUpperCase())}</text>`,
      `</g>`
    );
  }

  // Edge lines (behind nodes so connectors attach cleanly)
  const labelPositions = computeEdgeLabelPositions(layout, diagram.edges, diagram.direction);
  const edgeLabelParts: string[] = [];
  for (const e of diagram.edges) {
    const src = layout.nodeById[e.source];
    const tgt = layout.nodeById[e.target];
    if (!src || !tgt) continue;
    const { d } = computeEdgePath(src, tgt, diagram.direction);
    const dash = e.style === 'dashed' ? ' stroke-dasharray="5 4"' : '';
    parts.push(`<path d="${d}" fill="none" stroke="${edgeStroke}" stroke-width="1.5"${dash} marker-end="url(#s3t-arrow)"/>`);
    const lp = labelPositions[e.id];
    if (lp) {
      edgeLabelParts.push(
        `<rect x="${lp.lx - lp.tw / 2}" y="${lp.ly - 8}" width="${lp.tw}" height="15" rx="4" fill="${pillBg}" stroke="${isDark ? '#334155' : '#cbd5e1'}" stroke-width="0.8"/>`,
        `<text x="${lp.lx}" y="${lp.ly + 2.5}" text-anchor="middle" font-size="8.5" font-weight="600" fill="${subColor}">${escapeXml(lp.text)}</text>`
      );
    }
  }

  // Nodes
  for (const ln of layout.nodes) {
    const z = ARCH_ZONE_MAP[ln.node.zone];
    const cat = ARCH_CATEGORY_MAP[ln.node.category];
    const customIcon = ln.node.customIconId ? iconMap.get(ln.node.customIconId) : undefined;
    const titleLines = wrapText(ln.node.label, 22, 2);
    const subLine = ln.node.subtitle ? wrapText(ln.node.subtitle, 26, 1)[0] : '';

    parts.push(`<g>`);
    parts.push(`<rect x="${ln.x}" y="${ln.y}" width="${ln.w}" height="${ln.h}" rx="10" fill="${cardBg}" stroke="${z.color}" stroke-width="1.5"/>`);
    if (customIcon) {
      parts.push(`<image href="${escapeXml(customIcon.dataUrl)}" x="${ln.x + 10}" y="${ln.y + 17}" width="32" height="32" preserveAspectRatio="xMidYMid meet"/>`);
    } else {
      parts.push(
        `<rect x="${ln.x + 10}" y="${ln.y + 17}" width="32" height="32" rx="7" fill="${z.color}" fill-opacity="0.18"/>`,
        `<text x="${ln.x + 26}" y="${ln.y + 36}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${titleColor}">${escapeXml(cat.short)}</text>`
      );
    }
    const textX = ln.x + 50;
    const firstY = titleLines.length > 1 ? ln.y + 23 : ln.y + (subLine ? 28 : 37);
    titleLines.forEach((line, idx) => {
      parts.push(`<text x="${textX}" y="${firstY + idx * 12}" font-size="10" font-weight="700" fill="${titleColor}">${escapeXml(line)}</text>`);
    });
    if (subLine) {
      parts.push(`<text x="${textX}" y="${ln.y + 52}" font-size="8.5" fill="${subColor}">${escapeXml(subLine)}</text>`);
    }
    parts.push(`</g>`);
  }

  // Edge label pills above nodes/zones so they never get clipped
  parts.push(...edgeLabelParts);

  parts.push(`</svg>`);
  return parts.join('\n');
}

export async function svgToPngBytes(svgString: string, scale = 2): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const wMatch = svgString.match(/width="(\d+)"/);
  const hMatch = svgString.match(/height="(\d+)"/);
  const width = wMatch ? Number(wMatch[1]) : 1100;
  const height = hMatch ? Number(hMatch[1]) : 520;

  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to rasterize architecture diagram'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
    });
    const arr = new Uint8Array(await pngBlob.arrayBuffer());
    return { bytes: arr, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ─── Starter Templates ───────────────────────────────────────────────────────
export interface ArchitectureTemplate {
  id: string;
  label: string;
  description: string;
  build: (projectName?: string) => ArchitectureDiagram;
}

export const ARCHITECTURE_TEMPLATES: ArchitectureTemplate[] = [
  {
    id: 'data-lakehouse',
    label: 'Enterprise Data Lakehouse & Migration',
    description: 'CDC ingestion, object lakehouse, analytics warehouse, IAM & FinOps',
    build: (name = 'Enterprise Data Lakehouse') => ({
      title: `${name} Architecture`,
      summary: 'Multi-wave CDC migration into a governed cloud lakehouse with semantic BI layer and zero-trust security.',
      provider: 'aws',
      direction: 'LR',
      source: 'template',
      updated_at: new Date().toISOString(),
      nodes: [
        { id: 'bi-users', label: 'Executive & BI Users', subtitle: 'Web / Power BI / Tableau', zone: 'users', category: 'users' },
        { id: 'legacy-erp', label: 'Core Banking & ERP', subtitle: 'Oracle / SAP Source', zone: 'integration', category: 'external' },
        { id: 'waf-gw', label: 'WAF & PrivateLink', subtitle: 'TLS 1.3 · Zero Trust', zone: 'edge_security', category: 'waf_gateway' },
        { id: 'cdc-ingest', label: 'CDC & Batch Pipeline', subtitle: 'AWS DMS / Glue ETL', zone: 'app_compute', category: 'integration' },
        { id: 'raw-lake', label: 'Data Lakehouse', subtitle: 'S3 Bronze / Silver / Gold', zone: 'data_ai', category: 'storage' },
        { id: 'dwh', label: 'Enterprise Warehouse', subtitle: 'Redshift / Serverless', zone: 'data_ai', category: 'data_warehouse' },
        { id: 'dq-engine', label: 'DQ & Reconciliation', subtitle: 'Automated Checks', zone: 'app_compute', category: 'serverless' },
        { id: 'iam-kms', label: 'IAM & KMS Encryption', subtitle: 'SSO · RBAC · Audit', zone: 'ops_governance', category: 'identity' },
        { id: 'siem-obs', label: 'Observability & FinOps', subtitle: 'CloudWatch · SIEM', zone: 'ops_governance', category: 'monitoring' },
      ],
      edges: [
        { id: 'e1', source: 'bi-users', target: 'waf-gw', protocol: 'HTTPS', label: 'Dashboards' },
        { id: 'e2', source: 'legacy-erp', target: 'cdc-ingest', protocol: 'VPN / CDC', label: 'Delta Sync' },
        { id: 'e3', source: 'waf-gw', target: 'dwh', protocol: 'SQL / TLS', label: 'Queries' },
        { id: 'e4', source: 'cdc-ingest', target: 'raw-lake', protocol: 'Parquet', label: 'Ingest' },
        { id: 'e5', source: 'raw-lake', target: 'dq-engine', protocol: 'Events', label: 'Validate' },
        { id: 'e6', source: 'dq-engine', target: 'dwh', protocol: 'Curated', label: 'Publish' },
        { id: 'e7', source: 'iam-kms', target: 'raw-lake', protocol: 'KMS', style: 'dashed', label: 'Encrypt' },
        { id: 'e8', source: 'siem-obs', target: 'cdc-ingest', protocol: 'Logs', style: 'dashed', label: 'Telemetry' },
      ],
    }),
  },
  {
    id: 'genai-rag',
    label: 'GenAI RAG & Agentic Platform',
    description: 'Enterprise chat UI, guardrails, orchestrator, vector DB & foundation LLM',
    build: (name = 'GenAI RAG Platform') => ({
      title: `${name} Architecture`,
      summary: 'Grounded Retrieval-Augmented Generation pipeline with guardrails, vector search, evaluation, and enterprise SSO.',
      provider: 'gcp',
      direction: 'LR',
      source: 'template',
      updated_at: new Date().toISOString(),
      nodes: [
        { id: 'end-users', label: 'Staff & Analysts', subtitle: 'Copilot Web Portal', zone: 'users', category: 'users' },
        { id: 'api-armor', label: 'Cloud Armor & API GW', subtitle: 'Rate Limit · DLP', zone: 'edge_security', category: 'waf_gateway' },
        { id: 'agent-api', label: 'RAG Orchestrator API', subtitle: 'Cloud Run / GKE', zone: 'app_compute', category: 'container' },
        { id: 'guardrails', label: 'Safety & PII Filter', subtitle: 'Prompt Shield', zone: 'edge_security', category: 'identity' },
        { id: 'llm', label: 'Foundation LLM', subtitle: 'Vertex AI / Gemini', zone: 'data_ai', category: 'ai_ml' },
        { id: 'vec-db', label: 'Vector Knowledge Store', subtitle: 'Embeddings Index', zone: 'data_ai', category: 'database' },
        { id: 'doc-bucket', label: 'Document Store', subtitle: 'Cloud Storage PDFs', zone: 'data_ai', category: 'storage' },
        { id: 'eval-obs', label: 'Eval & Token FinOps', subtitle: 'Logging · Cost Alerts', zone: 'ops_governance', category: 'monitoring' },
        { id: 'crm-ext', label: 'Enterprise Systems', subtitle: 'SharePoint / ERP API', zone: 'integration', category: 'external' },
      ],
      edges: [
        { id: 'g1', source: 'end-users', target: 'api-armor', protocol: 'HTTPS', label: 'Prompt' },
        { id: 'g2', source: 'api-armor', target: 'guardrails', protocol: 'TLS', label: 'Inspect' },
        { id: 'g3', source: 'guardrails', target: 'agent-api', protocol: 'gRPC', label: 'Clean Query' },
        { id: 'g4', source: 'agent-api', target: 'vec-db', protocol: 'Vector', label: 'Top-K Retrieve' },
        { id: 'g5', source: 'agent-api', target: 'llm', protocol: 'REST', label: 'Grounded Prompt' },
        { id: 'g6', source: 'crm-ext', target: 'doc-bucket', protocol: 'Webhook', label: 'Sync Docs' },
        { id: 'g7', source: 'doc-bucket', target: 'vec-db', protocol: 'Embed', label: 'Chunk & Index' },
        { id: 'g8', source: 'agent-api', target: 'eval-obs', protocol: 'OTel', style: 'dashed', label: 'Traces & Cost' },
      ],
    }),
  },
  {
    id: 'three-tier-cloud',
    label: '3-Tier Cloud Web Application',
    description: 'CDN/WAF, containerized microservices, managed SQL, cache & CI/CD',
    build: (name = 'Cloud Application') => ({
      title: `${name} Architecture`,
      summary: 'High-availability 3-tier cloud web platform with WAF edge protection, auto-scaled containers, and managed database.',
      provider: 'azure',
      direction: 'LR',
      source: 'template',
      updated_at: new Date().toISOString(),
      nodes: [
        { id: 'web-users', label: 'Web & Mobile Users', subtitle: 'Browser / iOS / Android', zone: 'users', category: 'users' },
        { id: 'cdn-waf', label: 'Front Door & WAF', subtitle: 'CDN · DDoS · TLS', zone: 'edge_security', category: 'waf_gateway' },
        { id: 'app-gw', label: 'API Management', subtitle: 'OAuth2 · Throttling', zone: 'edge_security', category: 'network' },
        { id: 'aks', label: 'App Microservices', subtitle: 'AKS / Auto-Scale', zone: 'app_compute', category: 'container' },
        { id: 'workers', label: 'Async Job Workers', subtitle: 'Functions / Queue', zone: 'app_compute', category: 'serverless' },
        { id: 'sql-db', label: 'Managed SQL DB', subtitle: 'Multi-AZ Failover', zone: 'data_ai', category: 'database' },
        { id: 'blob', label: 'Object & File Store', subtitle: 'Encrypted Blobs', zone: 'data_ai', category: 'storage' },
        { id: 'entra', label: 'Identity & Key Vault', subtitle: 'Entra ID · SSO', zone: 'ops_governance', category: 'identity' },
        { id: 'monitor', label: 'Monitor & Alerts', subtitle: 'Logs · APM · SLA', zone: 'ops_governance', category: 'monitoring' },
      ],
      edges: [
        { id: 't1', source: 'web-users', target: 'cdn-waf', protocol: 'HTTPS' },
        { id: 't2', source: 'cdn-waf', target: 'app-gw', protocol: 'TLS 1.3' },
        { id: 't3', source: 'app-gw', target: 'aks', protocol: 'REST' },
        { id: 't4', source: 'aks', target: 'sql-db', protocol: 'TDS / TLS' },
        { id: 't5', source: 'aks', target: 'workers', protocol: 'Queue', style: 'dashed' },
        { id: 't6', source: 'workers', target: 'blob', protocol: 'HTTPS' },
        { id: 't7', source: 'entra', target: 'aks', protocol: 'OIDC', style: 'dashed' },
        { id: 't8', source: 'aks', target: 'monitor', protocol: 'Telemetry', style: 'dashed' },
      ],
    }),
  },
  {
    id: 'hybrid-zero-trust',
    label: 'Zero-Trust Hybrid Integration',
    description: 'On-prem core connected to cloud API hub, event bus & governance plane',
    build: (name = 'Hybrid Integration') => ({
      title: `${name} Architecture`,
      summary: 'Hybrid enterprise integration hub connecting on-premises legacy cores to cloud services over private interconnect.',
      provider: 'hybrid',
      direction: 'LR',
      source: 'template',
      updated_at: new Date().toISOString(),
      nodes: [
        { id: 'partners', label: 'Agencies & Partners', subtitle: 'External Consumers', zone: 'users', category: 'users' },
        { id: 'edge-fw', label: 'Zero-Trust API Edge', subtitle: 'mTLS · WAF', zone: 'edge_security', category: 'waf_gateway' },
        { id: 'vpn', label: 'Private Interconnect', subtitle: 'Direct / ExpressRoute', zone: 'edge_security', category: 'network' },
        { id: 'esb', label: 'Event & API Hub', subtitle: 'Kafka / Service Bus', zone: 'app_compute', category: 'streaming' },
        { id: 'mdm', label: 'Governance & Catalog', subtitle: 'Data Lineage / MDM', zone: 'data_ai', category: 'data_warehouse' },
        { id: 'onprem-core', label: 'On-Prem Legacy Core', subtitle: 'Mainframe / Oracle', zone: 'integration', category: 'external' },
        { id: 'siem', label: 'Unified SIEM & SOC', subtitle: 'Audit · Compliance', zone: 'ops_governance', category: 'monitoring' },
      ],
      edges: [
        { id: 'h1', source: 'partners', target: 'edge-fw', protocol: 'mTLS' },
        { id: 'h2', source: 'edge-fw', target: 'esb', protocol: 'HTTPS' },
        { id: 'h3', source: 'esb', target: 'vpn', protocol: 'Private' },
        { id: 'h4', source: 'vpn', target: 'onprem-core', protocol: 'ISO / SQL' },
        { id: 'h5', source: 'esb', target: 'mdm', protocol: 'Events' },
        { id: 'h6', source: 'siem', target: 'edge-fw', protocol: 'Audit', style: 'dashed' },
      ],
    }),
  },
];

// ─── Local Deterministic Architecture Generator (Demo / Offline Fallback) ────
export function generateArchitectureLocally(
  projectName: string,
  description: string,
  rfpText: string,
  wbsNames: string[],
  boqNames: string[],
  providerHint?: CloudProvider
): ArchitectureDiagram {
  const corpus = [projectName, description, rfpText.slice(0, 40000), ...wbsNames, ...boqNames].join('\n').toLowerCase();

  let provider: CloudProvider = providerHint ?? 'neutral';
  if (!providerHint) {
    const awsScore = (corpus.match(/\b(aws|amazon|s3|redshift|ec2|eks|lambda|bedrock|glue|dms)\b/g) ?? []).length;
    const azureScore = (corpus.match(/\b(azure|synapse|databricks|entra|aks|event hub|power bi|openai)\b/g) ?? []).length;
    const gcpScore = (corpus.match(/\b(gcp|google cloud|bigquery|vertex|gke|cloud run|pub\/sub|gemini)\b/g) ?? []).length;
    const onPremScore = (corpus.match(/\b(on-prem|on premise|data cent(?:re|er)|mainframe|bare metal)\b/g) ?? []).length;
    const top = Math.max(awsScore, azureScore, gcpScore);
    if (top === 0) provider = onPremScore > 0 ? 'on-prem' : 'aws';
    else if (awsScore === top && azureScore > 0) provider = 'hybrid';
    else if (awsScore === top) provider = 'aws';
    else if (azureScore === top) provider = 'azure';
    else provider = 'gcp';
  }

  const hasGenAI = /\b(gen\s*ai|llm|rag|agentic|copilot|chatbot|embedding|vector|openai|gemini|bedrock|vertex)\b/.test(corpus);
  const hasData = /\b(migration|lakehouse|warehouse|etl|cdc|bigquery|redshift|synapse|spark|bi|tableau|power bi|data quality)\b/.test(corpus);
  const hasML = /\b(machine learning|\bml\b|mlops|churn|predict|model|training|sagemaker|feature store)\b/.test(corpus);

  if (hasGenAI) {
    const d = ARCHITECTURE_TEMPLATES.find(t => t.id === 'genai-rag')!.build(projectName);
    return { ...d, provider, source: 'local', updated_at: new Date().toISOString() };
  }

  if (hasData || hasML) {
    const d = ARCHITECTURE_TEMPLATES.find(t => t.id === 'data-lakehouse')!.build(projectName);
    if (hasML && !d.nodes.some(n => n.category === 'ai_ml')) {
      d.nodes.push({
        id: 'ml-platform',
        label: 'ML & Feature Platform',
        subtitle: 'Training · MLOps · Serving',
        zone: 'data_ai',
        category: 'ai_ml',
      });
      d.edges.push({
        id: 'e-ml',
        source: 'raw-lake',
        target: 'ml-platform',
        protocol: 'Features',
        label: 'Train / Score',
      });
    }
    if (boqNames.length > 0 && /\b(firewall|siem|soc|waf)\b/.test(corpus)) {
      const secNode = d.nodes.find(n => n.id === 'waf-gw');
      if (secNode) secNode.subtitle = 'NGFW · WAF · PrivateLink';
    }
    return { ...d, provider, source: 'local', updated_at: new Date().toISOString() };
  }

  const base = ARCHITECTURE_TEMPLATES.find(t => t.id === 'three-tier-cloud')!.build(projectName);
  return { ...base, provider, source: 'local', updated_at: new Date().toISOString() };
}

export function sanitizeArchitectureDiagram(raw: unknown, fallbackTitle: string): ArchitectureDiagram | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const validZones = new Set<ArchZoneId>(ARCH_ZONES.map(z => z.id));
  const validCats = new Set<ArchServiceCategory>(ARCH_CATEGORIES.map(c => c.id));
  const validProviders = new Set<CloudProvider>(['aws', 'azure', 'gcp', 'hybrid', 'on-prem', 'neutral']);

  const rawNodes = Array.isArray(obj.nodes) ? obj.nodes : [];
  const nodes: ArchNode[] = [];
  const seenIds = new Set<string>();
  rawNodes.slice(0, 40).forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const n = item as Record<string, unknown>;
    const rawId = typeof n.id === 'string' && n.id.trim() ? n.id.trim() : `node_${idx + 1}`;
    if (seenIds.has(rawId)) return;
    seenIds.add(rawId);
    const label = typeof n.label === 'string' && n.label.trim() ? n.label.trim().slice(0, 80) : `Component ${idx + 1}`;
    const zone = typeof n.zone === 'string' && validZones.has(n.zone as ArchZoneId) ? (n.zone as ArchZoneId) : 'app_compute';
    const category =
      typeof n.category === 'string' && validCats.has(n.category as ArchServiceCategory)
        ? (n.category as ArchServiceCategory)
        : 'compute';
    nodes.push({
      id: rawId,
      label,
      subtitle: typeof n.subtitle === 'string' ? n.subtitle.trim().slice(0, 80) : undefined,
      zone,
      category,
      provider: typeof n.provider === 'string' && validProviders.has(n.provider as CloudProvider) ? (n.provider as CloudProvider) : undefined,
      notes: typeof n.notes === 'string' ? n.notes.trim().slice(0, 400) : undefined,
    });
  });

  if (nodes.length === 0) return null;

  const rawEdges = Array.isArray(obj.edges) ? obj.edges : [];
  const edges: ArchEdge[] = [];
  rawEdges.slice(0, 60).forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const e = item as Record<string, unknown>;
    const source = typeof e.source === 'string' ? e.source.trim() : '';
    const target = typeof e.target === 'string' ? e.target.trim() : '';
    if (!seenIds.has(source) || !seenIds.has(target) || source === target) return;
    edges.push({
      id: typeof e.id === 'string' && e.id.trim() ? e.id.trim() : `edge_${idx + 1}`,
      source,
      target,
      label: typeof e.label === 'string' ? e.label.trim().slice(0, 40) : undefined,
      protocol: typeof e.protocol === 'string' ? e.protocol.trim().slice(0, 30) : undefined,
      style: e.style === 'dashed' ? 'dashed' : 'solid',
    });
  });

  const provider =
    typeof obj.provider === 'string' && validProviders.has(obj.provider as CloudProvider)
      ? (obj.provider as CloudProvider)
      : 'neutral';

  return {
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 100) : fallbackTitle,
    summary: typeof obj.summary === 'string' ? obj.summary.trim().slice(0, 500) : '',
    provider,
    direction: obj.direction === 'TB' ? 'TB' : 'LR',
    nodes,
    edges,
    updated_at: new Date().toISOString(),
    source: 'cloud',
  };
}
