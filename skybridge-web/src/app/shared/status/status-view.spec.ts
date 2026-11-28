import { StatusPoint } from '../../core/status/status.models';
import { degradedStatus } from '../../testing/status';
import {
  chartScale, durationLabel, lostRuns, nextCheckIn, overallUptime, plot, responseLabel, responseParts, responseStats, stateLabel, upFor
} from './status-view';

const point = (responseMs: number | null, state: StatusPoint['state'] = 'Operational', atUtc = '2026-11-28T12:00:00Z'): StatusPoint =>
  ({ atUtc, responseMs, state });

describe('status view helpers', () => {
  it('writes response times in ms or seconds', () => {
    expect(responseLabel(38)).toBe('38 ms');
    expect(responseLabel(2900)).toBe('2.9 s');
    expect(responseLabel(null)).toBe('—');
    expect(responseParts(2900)).toEqual({ value: '2.9', unit: 's' });
    expect(responseParts(6)).toEqual({ value: '6', unit: 'ms' });
  });

  it('sums up a day of response times', () => {
    const stats = responseStats([point(100), point(300), point(null, 'Outage'), point(2600, 'Degraded')]);

    expect(stats).toEqual({ average: 1000, p95: 2600, slowest: 2600, uptime: 75 });
    expect(responseStats([])).toEqual({ average: null, p95: null, slowest: null, uptime: null });
  });

  it('measures how long an incident lasted', () => {
    expect(durationLabel('2026-11-28T03:12:00Z', '2026-11-28T03:34:00Z')).toBe('22 min');
    expect(durationLabel('2026-11-28T10:00:00Z', '2026-11-28T11:40:00Z')).toBe('1 h 40 min');
    expect(durationLabel('2026-11-28T10:00:00Z', '2026-11-28T12:00:00Z')).toBe('2 h');
    expect(durationLabel('2026-11-28T10:00:00Z', null)).toBe('ongoing');
  });

  it('reads the server clock for the telemetry bar', () => {
    const now = Date.parse('2026-11-28T14:58:30Z');

    expect(upFor('2026-11-27T14:05:00Z', now)).toBe('1D 00H 53M');
    expect(nextCheckIn('2026-11-28T14:58:12Z', now)).toBe(42);
    expect(nextCheckIn('2026-11-28T14:50:00Z', now)).toBe(0);
    expect(nextCheckIn(null, now)).toBeNull();
    expect(overallUptime(degradedStatus.components)).toBe(99.69);
  });

  it('scales the chart to the slowest answer with round steps', () => {
    expect(chartScale([point(40)])).toEqual({ ceiling: 60, step: 20 });
    expect(chartScale([point(420), point(null, 'Outage')])).toEqual({ ceiling: 600, step: 200 });
    expect(chartScale([point(3900)])).toEqual({ ceiling: 6000, step: 2000 });
    expect(stateLabel(null)).toBe('No data');
    expect(stateLabel('Operational')).toBe('Nominal');
  });

  it('breaks the line where checks were lost and groups the lost checks', () => {
    const points = [
      point(100, 'Operational', '2026-11-28T12:00:00Z'),
      point(120, 'Operational', '2026-11-28T12:05:00Z'),
      point(null, 'Outage', '2026-11-28T12:10:00Z'),
      point(null, 'Outage', '2026-11-28T12:15:00Z'),
      point(110, 'Operational', '2026-11-28T12:20:00Z')
    ];

    const drawn = plot(points, p => Date.parse(p.atUtc) / 300_000 % 100, ms => ms, 0);

    expect(drawn.lines.length).toBe(2);
    expect(drawn.areas.length).toBe(2);
    expect(lostRuns(points)).toEqual([{ from: '2026-11-28T12:10:00Z', to: '2026-11-28T12:15:00Z' }]);
  });
});