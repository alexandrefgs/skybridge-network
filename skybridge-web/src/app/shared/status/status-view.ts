import { ServiceState, StatusComponentData, StatusComponentName, StatusPoint } from '../../core/status/status.models';

export const COMPONENTS: Record<StatusComponentName, { name: string; tab: string; host: string; slug: string }> = {
  Api: { name: 'Website & API', tab: 'API', host: 'app · internal', slug: 'web-api' },
  Database: { name: 'Database', tab: 'DB', host: 'sql · internal', slug: 'database' },
  Vatsim: { name: 'VATSIM feed', tab: 'VATSIM', host: 'data.vatsim.net', slug: 'vatsim-feed' },
  Ivao: { name: 'IVAO feed', tab: 'IVAO', host: 'api.ivao.aero', slug: 'ivao-feed' },
  SimBrief: { name: 'SimBrief', tab: 'SIMBRIEF', host: 'simbrief.com', slug: 'simbrief' }
};

export const SLOW_MS = 2000;
export const CHECK_INTERVAL_MS = 60_000;

export type Tone = 'ok' | 'warn' | 'down' | 'none';

export const TONE_COLOR: Record<Tone, string> = {
  ok: '#10b981',
  warn: '#f59e0b',
  down: '#ef4444',
  none: 'var(--sb-line)'
};

export function stateTone(state: ServiceState | null): Tone {
  switch (state) {
    case 'Operational': return 'ok';
    case 'Degraded': return 'warn';
    case 'Outage': return 'down';
    default: return 'none';
  }
}

export function stateLabel(state: ServiceState | null): string {
  switch (state) {
    case 'Operational': return 'Nominal';
    case 'Degraded': return 'Degraded';
    case 'Outage': return 'Outage';
    default: return 'No data';
  }
}

export function responseLabel(ms: number | null): string {
  if (ms === null) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
}

export function responseParts(ms: number | null): { value: string; unit: string } {
  if (ms === null) return { value: '—', unit: '' };
  return ms >= 1000 ? { value: (ms / 1000).toFixed(1), unit: 's' } : { value: String(ms), unit: 'ms' };
}

export interface ResponseStats {
  average: number | null;
  p95: number | null;
  slowest: number | null;
  uptime: number | null;
}

export function responseStats(points: StatusPoint[]): ResponseStats {
  const values = points.map(p => p.responseMs).filter((v): v is number => v !== null).sort((a, b) => a - b);
  if (!points.length) return { average: null, p95: null, slowest: null, uptime: null };
  const up = points.filter(p => p.state !== 'Outage').length;
  return {
    average: values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : null,
    p95: values.length ? values[Math.min(values.length - 1, Math.ceil(values.length * 0.95) - 1)] : null,
    slowest: values.length ? values[values.length - 1] : null,
    uptime: Math.round((up / points.length) * 10000) / 100
  };
}

export function durationLabel(fromUtc: string, toUtc: string | null): string {
  if (!toUtc) return 'ongoing';
  const minutes = Math.max(1, Math.round((Date.parse(toUtc) - Date.parse(fromUtc)) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
}

export function upFor(startedAtUtc: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(startedAtUtc)) / 60_000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(minutes / 1440)}D ${pad(Math.floor(minutes / 60) % 24)}H ${pad(minutes % 60)}M`;
}

export function overallUptime(components: StatusComponentData[]): number | null {
  const values = components.map(c => c.uptimePercent).filter((v): v is number => v !== null);
  return values.length ? Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 100) / 100 : null;
}

export function nextCheckIn(checkedAtUtc: string | null, now: number): number | null {
  if (!checkedAtUtc) return null;
  return Math.max(0, Math.ceil((Date.parse(checkedAtUtc) + CHECK_INTERVAL_MS - now) / 1000));
}

export function chartScale(points: StatusPoint[]): { ceiling: number; step: number } {
  const highest = Math.max(1, ...points.map(p => p.responseMs ?? 0)) * 1.25;
  const step = [10, 20, 50, 100, 200, 250, 500, 1000, 2000, 5000].find(s => highest / s <= 4) ?? 10000;
  return { ceiling: Math.ceil(highest / step) * step, step };
}

export interface Plot {
  lines: string[];
  areas: string[];
}

export function plot(points: StatusPoint[], x: (point: StatusPoint) => number, y: (ms: number) => number, floor: number, maxGapMs = 10 * 60_000): Plot {
  const segments: StatusPoint[][] = [];
  let previous: StatusPoint | null = null;
  for (const point of points) {
    if (point.responseMs === null) {
      previous = null;
      continue;
    }
    if (!previous || Date.parse(point.atUtc) - Date.parse(previous.atUtc) > maxGapMs) segments.push([]);
    segments[segments.length - 1].push(point);
    previous = point;
  }

  const coords = (segment: StatusPoint[]) => segment.map(p => `${x(p).toFixed(1)},${y(p.responseMs!).toFixed(1)}`).join(' ');
  return {
    lines: segments.map(coords),
    areas: segments.map(s => `${x(s[0]).toFixed(1)},${floor} ${coords(s)} ${x(s[s.length - 1]).toFixed(1)},${floor}`)
  };
}

export function lostRuns(points: StatusPoint[]): { from: string; to: string }[] {
  const runs: { from: string; to: string }[] = [];
  for (const point of points) {
    if (point.state !== 'Outage') continue;
    const last = runs[runs.length - 1];
    if (last && Date.parse(point.atUtc) - Date.parse(last.to) <= 5 * 60_000) last.to = point.atUtc;
    else runs.push({ from: point.atUtc, to: point.atUtc });
  }
  return runs;
}