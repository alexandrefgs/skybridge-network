import { ComponentFixture, TestBed } from '@angular/core/testing';
import { degradedStatus, emptyStatus } from '../../testing/status';
import { StatusTile } from './status-tile';

describe('StatusTile', () => {
  let fixture: ComponentFixture<StatusTile>;
  const query = (id: string) => fixture.nativeElement.querySelector(`[data-testid="${id}"]`) as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(StatusTile);
  });

  it('shows the state, the latency, a sparkline and 90 days of a component', async () => {
    fixture.componentRef.setInput('data', degradedStatus.components[3]);
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('IVAO feed');
    expect(fixture.nativeElement.textContent).toContain('api.ivao.aero');
    expect(query('tile-state').textContent).toContain('DEGRADED');
    expect(query('tile-latency').textContent!.replace(/\s+/g, '')).toBe('2.9s');
    expect(fixture.nativeElement.querySelectorAll('polyline').length).toBeGreaterThan(0);
    expect(query('tile-days').children.length).toBe(90);
    expect(query('tile-uptime').textContent).toContain('98.72%');
  });

  it('waits for data on a fresh server', async () => {
    fixture.componentRef.setInput('data', emptyStatus.components[0]);
    await fixture.whenStable();

    expect(query('tile-state').textContent).toContain('NO DATA');
    expect(query('tile-uptime').textContent).toContain('NO DATA');
    expect(fixture.nativeElement.querySelectorAll('polyline').length).toBe(0);
  });
});