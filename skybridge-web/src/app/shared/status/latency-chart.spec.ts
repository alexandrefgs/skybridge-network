import { ComponentFixture, TestBed } from '@angular/core/testing';
import { degradedStatus } from '../../testing/status';
import { LatencyChart } from './latency-chart';

describe('LatencyChart', () => {
  let fixture: ComponentFixture<LatencyChart>;
  const query = (id: string) => fixture.nativeElement.querySelector(`[data-testid="${id}"]`) as SVGElement | null;

  async function draw(component = 3) {
    fixture = TestBed.createComponent(LatencyChart);
    fixture.componentRef.setInput('points', degradedStatus.components[component].last24Hours);
    fixture.componentRef.setInput('checkedAtUtc', degradedStatus.checkedAtUtc);
    fixture.componentRef.setInput('name', 'IVAO feed');
    await fixture.whenStable();
  }

  it('draws the latency with the SLA line and marks the lost checks', async () => {
    await draw();

    expect(query('chart')!.getAttribute('aria-label')).toContain('IVAO feed');
    expect(fixture.nativeElement.querySelectorAll('polyline').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('[data-testid="lost-band"]').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('SLA · 2 s');
  });

  it('hides the SLA line when every answer is far below it', async () => {
    await draw(0);

    expect(fixture.nativeElement.textContent).not.toContain('SLA · 2 s');
  });

  it('follows the mouse with a crosshair and the value under it', async () => {
    await draw();
    const svg = query('chart')!;
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 696, height: 264, right: 696, bottom: 264, x: 0, y: 0, toJSON: () => ({}) });

    svg.dispatchEvent(new MouseEvent('mousemove', { clientX: 638, clientY: 50 }));
    await fixture.whenStable();

    expect(query('crosshair')).not.toBeNull();
    expect(query('crosshair-value')!.textContent).toMatch(/s$/);

    svg.dispatchEvent(new MouseEvent('mouseleave'));
    await fixture.whenStable();
    expect(query('crosshair')).toBeNull();
  });

  it('explains the empty chart on a fresh server', async () => {
    fixture = TestBed.createComponent(LatencyChart);
    await fixture.whenStable();

    expect(query('chart-empty')).not.toBeNull();
  });
});