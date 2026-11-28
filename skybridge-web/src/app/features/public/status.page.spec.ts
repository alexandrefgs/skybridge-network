import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { degradedStatus, emptyStatus, operationalStatus } from '../../testing/status';
import { StatusPage } from './status.page';

describe('StatusPage', () => {
  let fixture: ComponentFixture<StatusPage>;
  let http: HttpTestingController;
  const query = (id: string) => fixture.nativeElement.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const all = (id: string) => Array.from(fixture.nativeElement.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(StatusPage);
  });

  afterEach(() => http.verify());

  async function load(status = degradedStatus) {
    await fixture.whenStable();
    http.match('/api/config/client').forEach(r => r.flush({ cartoApiKey: null, contactEmail: null, discordUrl: 'https://discord.gg/x', instagramUrl: null }));
    http.expectOne('/api/public/status').flush(status);
    await fixture.whenStable();
  }

  it('shows the telemetry bar and a degraded hero naming the slow component', async () => {
    await load();

    expect(query('status-version')!.textContent).toContain('1f09171');
    expect(query('status-hud')!.textContent).toContain('CAMPINAS-BR');
    expect(query('status-title')!.textContent!.replace(/\s+/g, ' ')).toContain('Systems degraded');
    expect(query('status-summary')!.textContent).toContain('IVAO feed is answering above 2 s');
    expect(query('overall-uptime')!.textContent).toContain('99.69%');
  });

  it('shows a tile for every component and the probe topology', async () => {
    await load();

    expect(all('status-tile').length).toBe(5);
    expect(all('topology-node').length).toBe(3);
  });

  it('charts the latency of the component picked on the tabs', async () => {
    await load();

    expect(query('chart')!.getAttribute('aria-label')).toContain('Website & API');
    query('tab-Ivao')!.click();
    await fixture.whenStable();

    expect(query('chart')!.getAttribute('aria-label')).toContain('IVAO feed');
    expect(query('stat-average')!.textContent).toMatch(/ms|s/);
  });

  it('logs the incidents like a terminal, ending with the last check', async () => {
    await load();

    const events = all('status-event');
    expect(events.length).toBe(2);
    expect(events[0].textContent).toContain('WARN');
    expect(events[0].textContent).toContain('ONGOING');
    expect(events[1].textContent).toContain('CRIT');
    expect(events[1].textContent).toContain('22 MIN');
    expect(query('log-heartbeat')!.textContent).toContain('5 probes completed');
  });

  it('says everything is nominal when it is', async () => {
    await load(operationalStatus);

    expect(query('status-title')!.textContent!.replace(/\s+/g, ' ')).toContain('Systems nominal');
    expect(query('no-events')).not.toBeNull();
  });

  it('explains that data is still being collected on a fresh server', async () => {
    await load(emptyStatus);

    expect(query('status-title')!.textContent!.replace(/\s+/g, ' ')).toContain('Collecting data');
    expect(query('chart-empty')).not.toBeNull();
    expect(query('log-heartbeat')).toBeNull();
  });

  it('says so when the status cannot be loaded', async () => {
    await fixture.whenStable();
    http.match('/api/config/client').forEach(r => r.flush({}));
    http.expectOne('/api/public/status').flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();

    expect(query('status-error')).not.toBeNull();
  });
});