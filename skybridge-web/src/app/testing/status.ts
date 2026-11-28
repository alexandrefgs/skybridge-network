import { ServiceState, StatusComponentData, StatusPoint, SystemStatus } from '../core/status/status.models';

const END = Date.parse('2026-11-28T14:58:00Z');

function points(base: number, spikeFrom = -1, lost: number[] = []): StatusPoint[] {
  return Array.from({ length: 288 }, (_, i) => {
    const atUtc = new Date(END - (287 - i) * 5 * 60_000).toISOString();
    if (lost.includes(i)) return { atUtc, responseMs: null, state: 'Outage' as ServiceState };
    const ms = Math.round(base + 40 * Math.sin(i / 20) + (i >= spikeFrom && spikeFrom >= 0 ? 2600 : 0));
    const state: ServiceState = ms > 2000 ? 'Degraded' : 'Operational';
    return { atUtc, responseMs: ms, state };
  });
}

function days(bad: Record<number, ServiceState> = {}) {
  return Array.from({ length: 90 }, (_, i) => ({
    date: new Date(END - (89 - i) * 86_400_000).toISOString().slice(0, 10),
    state: (i < 60 ? null : bad[i] ?? 'Operational') as ServiceState | null
  }));
}

function component(component: StatusComponentData['component'], state: ServiceState, ms: number | null, uptime: number, last24: StatusPoint[], bad = {}): StatusComponentData {
  return { component, state, responseMs: ms, uptimePercent: uptime, days: days(bad), last24Hours: last24 };
}

export const degradedStatus: SystemStatus = {
  overall: 'Degraded',
  checkedAtUtc: '2026-11-28T14:58:12Z',
  version: '1f09171',
  startedAtUtc: '2026-11-27T14:05:00Z',
  region: 'Campinas, BR',
  components: [
    component('Api', 'Operational', 38, 99.98, points(40), { 75: 'Degraded' }),
    component('Database', 'Operational', 6, 100, points(6)),
    component('Vatsim', 'Operational', 284, 99.91, points(280), { 70: 'Degraded' }),
    component('Ivao', 'Degraded', 2900, 98.72, points(420, 270, [170, 171, 172]), { 66: 'Outage', 88: 'Degraded', 89: 'Degraded' }),
    component('SimBrief', 'Operational', 412, 99.85, points(410))
  ],
  events: [
    { component: 'Ivao', state: 'Degraded', startedAtUtc: '2026-11-28T14:20:00Z', endedAtUtc: null },
    { component: 'Ivao', state: 'Outage', startedAtUtc: '2026-11-28T03:12:00Z', endedAtUtc: '2026-11-28T03:34:00Z' }
  ]
};

export const operationalStatus: SystemStatus = {
  ...degradedStatus,
  overall: 'Operational',
  components: degradedStatus.components.map(c => ({ ...c, state: 'Operational' as ServiceState })),
  events: []
};

export const emptyStatus: SystemStatus = {
  overall: null,
  checkedAtUtc: null,
  version: 'dev',
  startedAtUtc: '2026-11-28T14:58:00Z',
  region: 'Local',
  components: (['Api', 'Database', 'Vatsim', 'Ivao', 'SimBrief'] as const).map(name => ({
    component: name, state: null, responseMs: null, uptimePercent: null, days: days().map(d => ({ ...d, state: null })), last24Hours: []
  })),
  events: []
};