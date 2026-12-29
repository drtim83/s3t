import { useEffect, useMemo, useRef, useState } from 'react';
import type { WBSElement } from '../../lib/database.types';

function parseLocalDate(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(iso);
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface GanttTask {
  id: string;
  code: string;
  name: string;
  level: number;
  start: Date;
  end: Date;
  effort: number;
  status: string;
  phase: string;
}

interface GanttChartProps {
  elements: WBSElement[];
  projectStart?: string | null;
  projectEnd?: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function diffDays(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

const STATUS_COLORS: Record<string, string> = {
  not_started: '#6b7280',
  in_progress: '#6366f1',
  blocked:     '#ef4444',
  completed:   '#10b981',
  cancelled:   '#f97316',
};

const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// ─── Component ────────────────────────────────────────────────────────────────
export function GanttChart({ elements, projectStart, projectEnd }: GanttChartProps) {
  const [tooltip, setTooltip] = useState<{ task: GanttTask; x: number; y: number } | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  // Filter elements that have dates
  const tasks: GanttTask[] = useMemo(() => {
    const dated = elements.filter(e => e.start_date && e.end_date);
    if (dated.length === 0) return [];
    return dated.map(e => ({
      id: e.id,
      code: e.wbs_code,
      name: e.name,
      level: e.level ?? 1,
      start: parseLocalDate(e.start_date!),
      end: parseLocalDate(e.end_date!),
      effort: e.effort_hours ?? 0,
      status: e.status,
      phase: e.phase ?? '—',
    }));
  }, [elements]);

  const { minDate, maxDate, totalDays } = useMemo(() => {
    if (tasks.length === 0) {
      const now = new Date();
      return { minDate: now, maxDate: addDays(now, 90), totalDays: 90 };
    }
    const startTimes = tasks.map(t => t.start.getTime());
    const endTimes   = tasks.map(t => t.end.getTime());
    if (projectStart) {
      const ps = parseLocalDate(projectStart).getTime();
      if (!isNaN(ps)) startTimes.push(ps);
    }
    if (projectEnd) {
      const pe = parseLocalDate(projectEnd).getTime();
      if (!isNaN(pe)) endTimes.push(pe);
    }
    const min = new Date(Math.min(...startTimes));
    const max = new Date(Math.max(...endTimes));
    // Pad a bit
    const padded = addDays(max, 14);
    return { minDate: min, maxDate: padded, totalDays: Math.max(diffDays(min, padded), 30) };
  }, [tasks, projectStart, projectEnd]);

  const ROW_H = 36;
  const RIGHT_PAD = 24;
  const HEADER_H = 60;

  // Ensure every month column has >= 42px width so labels never collide on 36–60 month timelines
  const monthCount = useMemo(() => {
    const months =
      (maxDate.getFullYear() - minDate.getFullYear()) * 12 +
      (maxDate.getMonth() - minDate.getMonth()) +
      1;
    return Math.max(1, months);
  }, [minDate, maxDate]);

  const CHART_W = Math.max(900, Math.round(monthCount * 42));
  const SVG_W = CHART_W + RIGHT_PAD;
  const DAY_W = CHART_W / totalDays;
  const totalH = HEADER_H + tasks.length * ROW_H + 20;

  const palette = isDark
    ? {
        bg: '#0f0f17',
        rowStripe: 'rgba(255,255,255,0.02)',
        divider: 'rgba(255,255,255,0.08)',
        yearDivider: 'rgba(255,255,255,0.14)',
        monthGrid: 'rgba(255,255,255,0.05)',
        yearText: '#cbd5e1',
        monthText: '#94a3b8',
        todayBg: '#451a03',
        todayText: '#fbbf24',
      }
    : {
        bg: '#ffffff',
        rowStripe: 'rgba(15,23,42,0.03)',
        divider: '#cbd5e1',
        yearDivider: '#94a3b8',
        monthGrid: '#e2e8f0',
        yearText: '#0f172a',
        monthText: '#475569',
        todayBg: '#fef3c7',
        todayText: '#92400e',
      };

  // Build month tick marks (concise 3-letter month names)
  const monthTicks = useMemo(() => {
    const ticks: { x: number; label: string; isYearStart: boolean }[] = [];
    const cur = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    while (cur <= maxDate) {
      const x = diffDays(minDate, cur) * DAY_W;
      ticks.push({
        x,
        label: MONTH_LABELS[cur.getMonth()],
        isYearStart: cur.getMonth() === 0,
      });
      cur.setMonth(cur.getMonth() + 1);
    }
    return ticks;
  }, [minDate, maxDate, DAY_W]);

  // Build two-tier year spans clamped to [0, CHART_W]
  const yearSpans = useMemo(() => {
    const spans: { year: number; startX: number; endX: number }[] = [];
    const startYear = minDate.getFullYear();
    const endYear = maxDate.getFullYear();
    for (let y = startYear; y <= endYear; y++) {
      const yStart = new Date(y, 0, 1);
      const yEnd = new Date(y + 1, 0, 1);
      const sx = Math.max(0, diffDays(minDate, yStart) * DAY_W);
      const ex = Math.min(CHART_W, diffDays(minDate, yEnd) * DAY_W);
      if (ex > sx) {
        spans.push({ year: y, startX: sx, endX: ex });
      }
    }
    return spans;
  }, [minDate, maxDate, DAY_W, CHART_W]);

  const todayX = diffDays(minDate, new Date()) * DAY_W;

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground/80">
        <p className="text-sm">No WBS elements have start/end dates set.</p>
        <p className="text-xs text-gray-600">Add dates to WBS elements in the WBS Editor to see the Gantt chart.</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="flex rounded-xl border border-border overflow-hidden" style={{ backgroundColor: palette.bg }}>
        {/* Sticky Left Task Label Column */}
        <div className="w-[220px] shrink-0 border-r border-border bg-card z-10">
          <div
            className="flex items-end px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b border-border"
            style={{ height: HEADER_H }}
          >
            WBS Task
          </div>
          {tasks.map((task, i) => (
            <div
              key={task.id}
              onMouseEnter={e => {
                const rect = containerRef.current?.getBoundingClientRect();
                if (rect) {
                  const maxLeft = Math.max(8, rect.width - 210);
                  setTooltip({
                    task,
                    x: Math.max(8, Math.min(e.clientX - rect.left + 12, maxLeft)),
                    y: Math.max(8, e.clientY - rect.top - 10),
                  });
                }
              }}
              onMouseLeave={() => setTooltip(null)}
              title={`${task.code} ${task.name}`}
              className={`flex items-center px-3 truncate ${i % 2 === 0 ? (isDark ? 'bg-white/[0.02]' : 'bg-slate-50/70') : ''}`}
              style={{ height: ROW_H, paddingLeft: Math.min(36, 8 + task.level * 6) }}
            >
              <span className={`truncate ${task.level === 1 ? 'text-[11px] font-bold text-foreground' : 'text-[10px] text-muted-foreground'}`}>
                <span className="font-mono text-brand-600 dark:text-brand-400 mr-1.5">{task.code}</span>
                {task.name}
              </span>
            </div>
          ))}
        </div>

        {/* Scrollable Timeline Canvas */}
        <div className="flex-1 overflow-x-auto">
          <svg
            ref={svgRef}
            width={SVG_W}
            height={totalH}
            className="select-none block"
          >
            <defs>
              <linearGradient id="barGrad-progress" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>

            {/* Background */}
            <rect width={SVG_W} height={totalH} fill={palette.bg} />

            {/* Horizontal divider between Year row and Month row */}
            <line
              x1={0} y1={24}
              x2={SVG_W} y2={24}
              stroke={palette.divider} strokeWidth={1}
            />

            {/* Top tier: Year spans & crisp year boundary dividers */}
            {yearSpans.map(span => {
              const spanW = span.endX - span.startX;
              const centerX = span.startX + spanW / 2;
              return (
                <g key={span.year}>
                  {span.startX > 0 && (
                    <line
                      x1={span.startX} y1={0}
                      x2={span.startX} y2={totalH}
                      stroke={palette.yearDivider} strokeWidth={1}
                    />
                  )}
                  {spanW >= 32 && (
                    <text
                      x={centerX} y={16}
                      fill={palette.yearText} fontSize={10} fontWeight="bold"
                      textAnchor="middle" fontFamily="Inter, sans-serif"
                      letterSpacing="0.06em"
                    >
                      {span.year}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Bottom tier: Month gridlines & 3-letter labels */}
            {monthTicks.map((tick, i) => {
              const nextX = i + 1 < monthTicks.length ? monthTicks[i + 1].x : CHART_W;
              const colW = nextX - tick.x;
              const showLabel = tick.x >= 0 && tick.x <= CHART_W && CHART_W - tick.x >= 24 && colW >= 24;
              return (
                <g key={`${tick.label}-${i}`}>
                  {tick.x >= 0 && tick.x <= CHART_W && !tick.isYearStart && (
                    <line
                      x1={tick.x} y1={24}
                      x2={tick.x} y2={totalH}
                      stroke={palette.monthGrid} strokeWidth={1}
                    />
                  )}
                  {showLabel && (
                    <text
                      x={tick.x + colW / 2} y={39}
                      fill={palette.monthText} fontSize={9} fontWeight="600"
                      textAnchor="middle" fontFamily="monospace"
                    >
                      {tick.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Today line + clean pill badge below month labels */}
            {todayX >= 0 && todayX <= CHART_W && (
              <g>
                <line
                  x1={todayX} y1={46}
                  x2={todayX} y2={totalH}
                  stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="4 3"
                />
                <rect
                  x={Math.min(Math.max(2, todayX - 18), SVG_W - 40)}
                  y={46}
                  width={36}
                  height={12}
                  rx={3}
                  fill={palette.todayBg}
                  stroke="#f59e0b"
                  strokeWidth={0.75}
                />
                <text
                  x={Math.min(Math.max(20, todayX), SVG_W - 22)}
                  y={55}
                  fill={palette.todayText} fontSize={7.5} fontWeight="bold" textAnchor="middle"
                  fontFamily="Inter, sans-serif"
                >
                  TODAY
                </text>
              </g>
            )}

            {/* Header divider */}
            <line x1={0} y1={HEADER_H} x2={SVG_W} y2={HEADER_H} stroke={palette.divider} strokeWidth={1} />

            {/* Row bars */}
            {tasks.map((task, i) => {
              const y = HEADER_H + i * ROW_H;
              const barX = Math.max(0, diffDays(minDate, task.start) * DAY_W);
              const barW = Math.max(8, diffDays(task.start, task.end) * DAY_W);
              const barColor = STATUS_COLORS[task.status] ?? '#6b7280';
              const isEven = i % 2 === 0;

              return (
                <g key={task.id}
                  onMouseEnter={e => {
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (rect) {
                      const maxLeft = Math.max(8, rect.width - 210);
                      const rawX = e.clientX - rect.left + 12;
                      setTooltip({
                        task,
                        x: Math.max(8, Math.min(rawX, maxLeft)),
                        y: Math.max(8, e.clientY - rect.top - 10),
                      });
                    }
                  }}
                  onMouseLeave={() => setTooltip(null)}
                >
                  {/* Row background */}
                  <rect
                    x={0} y={y} width={SVG_W} height={ROW_H}
                    fill={isEven ? palette.rowStripe : 'transparent'}
                  />

                  {/* Gantt bar */}
                  <rect
                    x={barX} y={y + 8}
                    width={barW} height={ROW_H - 16}
                    rx={4}
                    fill={task.status === 'in_progress' ? 'url(#barGrad-progress)' : barColor}
                    fillOpacity={task.status === 'completed' ? 0.92 : 0.85}
                  />

                  {/* Status label if bar is wide enough */}
                  {barW > 46 && task.status === 'in_progress' && (
                    <text
                      x={barX + 6} y={y + ROW_H / 2 + 3}
                      fill="white" fontSize={8} fontWeight="bold"
                    >
                      In Progress
                    </text>
                  )}
                  {barW > 50 && task.status === 'completed' && (
                    <text
                      x={barX + 6} y={y + ROW_H / 2 + 3}
                      fill="white" fontSize={8} fontWeight="bold"
                    >
                      ✓ Done
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute z-50 pointer-events-none bg-card border border-border rounded-xl shadow-xl p-3 text-xs min-w-[180px] max-w-[260px]"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <p className="font-bold text-foreground mb-1">{tooltip.task.name}</p>
          <div className="space-y-0.5 text-muted-foreground">
            <p>Code: <span className="text-brand-400 font-mono">{tooltip.task.code}</span></p>
            <p>Phase: {tooltip.task.phase}</p>
            <p>Status: <span className="capitalize">{tooltip.task.status.replace('_', ' ')}</span></p>
            <p>Effort: {tooltip.task.effort > 0 ? `${tooltip.task.effort}h` : '—'}</p>
            <p>Start: {tooltip.task.start.toLocaleDateString()}</p>
            <p>End: {tooltip.task.end.toLocaleDateString()}</p>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 mt-3 text-[10px] text-muted-foreground/80">
        {Object.entries(STATUS_COLORS).map(([s, c]) => (
          <span key={s} className="flex items-center gap-1.5 capitalize">
            <span className="w-3 h-3 rounded-sm inline-block" style={{ background: c }} />
            {s.replace('_', ' ')}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-1 bg-amber-400 inline-block" />Today
        </span>
      </div>
    </div>
  );
}
