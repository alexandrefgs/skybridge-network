import { TestBed } from '@angular/core/testing';
import { degradedStatus } from '../../testing/status';
import { ProbeTopology } from './probe-topology';

describe('ProbeTopology', () => {
  it('links the server to each network it checks, with slower pulses on slow links', async () => {
    const fixture = TestBed.createComponent(ProbeTopology);
    const components = degradedStatus.components.map(c => c.component === 'SimBrief' ? { ...c, state: 'Outage' as const } : c);
    fixture.componentRef.setInput('components', components);
    fixture.componentRef.setInput('region', 'Campinas, BR');
    await fixture.whenStable();

    const nodes = Array.from(fixture.nativeElement.querySelectorAll('[data-testid="topology-node"]')) as Element[];
    expect(nodes.map(n => n.textContent)).toEqual([
      expect.stringContaining('VATSIM'), expect.stringContaining('IVAO'), expect.stringContaining('SIMBRIEF')
    ]);
    expect(nodes[1].textContent).toContain('2.9 s');
    expect(nodes[2].textContent).toContain('no answer');
    expect(fixture.nativeElement.querySelectorAll('[data-testid="topology-pulse"]').length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('CAMPINAS, BR');
  });
});