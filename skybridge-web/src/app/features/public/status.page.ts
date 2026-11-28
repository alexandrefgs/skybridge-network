import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, interval, of, startWith, switchMap } from 'rxjs';
import { ClientConfigService } from '../../core/config/client-config.service';
import { StatusComponentName, SystemStatus } from '../../core/status/status.models';
import { StatusService } from '../../core/status/status.service';
import { LatencyChart } from '../../shared/status/latency-chart';
import { ProbeTopology } from '../../shared/status/probe-topology';
import { StatusTile } from '../../shared/status/status-tile';
import {
  COMPONENTS, SLOW_MS, TONE_COLOR, durationLabel, nextCheckIn, overallUptime, responseLabel, responseStats, stateTone, upFor
} from '../../shared/status/status-view';

@Component({
  selector: 'sb-status-page',
  imports: [DatePipe, DecimalPipe, StatusTile, LatencyChart, ProbeTopology],
  template: `
    <div class="mx-auto max-w-6xl">
      @if (status(); as data) {
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-line bg-surface/60 px-4 py-2.5 font-mono text-[11px] tracking-[0.18em] text-muted" data-testid="status-hud">
          <span>SYS://STATUS</span>
          <span>UTC <b class="font-medium text-foreground">{{ clock() | date: 'HH:mm:ss' : 'UTC' }}</b></span>
          <span>BUILD <b class="font-medium text-foreground" data-testid="status-version">{{ data.version }}</b></span>
          <span>UPTIME <b class="font-medium text-foreground" data-testid="server-uptime">{{ serverUptime() }}</b></span>
          <span>NODE <b class="font-medium text-foreground">{{ node() }}</b></span>
          <span>PROBES <b class="font-medium text-foreground">{{ data.components.length }} / 60 s</b></span>
        </div>

        <section class="sb-scanlines relative mt-4 grid items-center gap-8 overflow-hidden rounded-2xl border border-line bg-surface p-8 md:grid-cols-[auto_1fr_auto]"
          [style.background-image]="'radial-gradient(600px 260px at 12% 50%, ' + heroGlow() + ', transparent 70%)'" data-testid="status-banner">
          <div class="sb-radar" [style.--c]="heroColor()" aria-hidden="true"><span></span><i></i><i></i><i></i></div>
          <div>
            <p class="font-mono text-[11px] tracking-[0.3em] text-primary">SYSTEM STATUS</p>
            <h1 class="mt-2 font-display text-4xl font-bold tracking-tight md:text-5xl" data-testid="status-title">
              {{ hero().lead }} <em class="not-italic" [style.color]="heroColor()">{{ hero().word }}</em>
            </h1>
            <p class="mt-2 max-w-2xl text-muted" data-testid="status-summary">{{ hero().text }}</p>
          </div>
          <div class="font-mono md:text-right">
            <p class="bg-gradient-to-b from-foreground to-muted bg-clip-text text-5xl font-bold tracking-tighter text-transparent" data-testid="overall-uptime">
              {{ uptime() === null ? '—' : (uptime() | number: '1.2-2') + '%' }}
            </p>
            <p class="mt-1 text-[11px] tracking-[0.24em] text-muted">UPTIME · 90 DAYS</p>
          </div>
        </section>

        <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          @for (item of data.components; track item.component) {
            <sb-status-tile [data]="item" />
          }
        </div>

        <div class="mt-3 grid gap-3 lg:grid-cols-[1.55fr_1fr]">
          <section class="rounded-xl border border-line bg-surface p-5" data-testid="status-chart">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <p class="font-mono text-[10px] tracking-[0.22em] text-muted">LATENCY · LAST 24 H · {{ info(selected()).name.toUpperCase() }}</p>
              <div class="flex gap-1 rounded-lg border border-line bg-background p-0.5 font-mono text-[11px]">
                @for (item of data.components; track item.component) {
                  <button type="button" class="rounded-md px-2.5 py-1 transition-colors"
                    [class]="item.component === selected() ? 'bg-surface-2 text-foreground shadow-[inset_0_-2px_0_var(--sb-primary)]' : 'text-muted hover:text-foreground'"
                    (click)="selected.set(item.component)" [attr.data-testid]="'tab-' + item.component">{{ info(item.component).tab }}</button>
                }
              </div>
            </div>

            <dl class="my-4 grid grid-cols-2 overflow-hidden rounded-lg border border-line sm:grid-cols-4" data-testid="chart-stats">
              <div class="border-b border-r border-line px-3.5 py-3 sm:border-b-0">
                <dt class="font-mono text-[10px] tracking-[0.2em] text-muted">AVG</dt>
                <dd class="mt-1.5 font-mono text-xl" data-testid="stat-average">{{ response(stats().average) }}</dd>
              </div>
              <div class="border-b border-line px-3.5 py-3 sm:border-b-0 sm:border-r">
                <dt class="font-mono text-[10px] tracking-[0.2em] text-muted">P95</dt>
                <dd class="mt-1.5 font-mono text-xl" [class.text-amber-500]="slow(stats().p95)">{{ response(stats().p95) }}</dd>
              </div>
              <div class="border-r border-line px-3.5 py-3">
                <dt class="font-mono text-[10px] tracking-[0.2em] text-muted">PEAK</dt>
                <dd class="mt-1.5 font-mono text-xl" [class.text-amber-500]="slow(stats().slowest)">{{ response(stats().slowest) }}</dd>
              </div>
              <div class="px-3.5 py-3">
                <dt class="font-mono text-[10px] tracking-[0.2em] text-muted">AVAIL 24H</dt>
                <dd class="mt-1.5 font-mono text-xl" data-testid="stat-uptime">{{ stats().uptime === null ? '—' : (stats().uptime | number: '1.0-2') + '%' }}</dd>
              </div>
            </dl>

            <sb-latency-chart [points]="points()" [checkedAtUtc]="data.checkedAtUtc" [name]="info(selected()).name" />
          </section>

          <section class="rounded-xl border border-line bg-surface p-5" data-testid="status-topology">
            <div class="flex items-center justify-between font-mono text-[10px] tracking-[0.22em]">
              <span class="text-muted">PROBE TOPOLOGY</span>
              <span class="text-emerald-500">● LIVE</span>
            </div>
            <sb-probe-topology class="mt-2" [components]="data.components" [region]="data.region" />
            <p class="text-[13px] text-muted">Every minute the server checks each network it depends on. Dots travel faster on healthy links.</p>
          </section>
        </div>

        <section class="mt-3 overflow-hidden rounded-xl border border-line bg-background" data-testid="status-events">
          <div class="flex items-center gap-2 border-b border-line bg-surface px-4 py-2.5">
            <i class="h-2.5 w-2.5 rounded-full bg-line"></i><i class="h-2.5 w-2.5 rounded-full bg-line"></i><i class="h-2.5 w-2.5 rounded-full bg-line"></i>
            <span class="ml-2 font-mono text-[10px] tracking-[0.22em] text-muted">EVENT LOG · LAST 48 H</span>
          </div>
          @for (event of data.events; track event.component + event.startedAtUtc) {
            <div class="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 border-b border-line/50 px-4 py-2.5 font-mono text-xs sm:grid-cols-[170px_60px_120px_1fr_110px]" data-testid="status-event">
              <span class="text-muted/70">{{ event.startedAtUtc | date: 'dd-MM HH:mm:ss' : 'UTC' }}Z</span>
              <span class="rounded border px-1 py-0.5 text-center text-[10px] tracking-[0.12em]" [style.color]="levelColor(event.state)" [style.border-color]="levelColor(event.state)">{{ event.state === 'Outage' ? 'CRIT' : 'WARN' }}</span>
              <span class="hidden text-muted sm:inline">{{ info(event.component).slug }}</span>
              <span class="col-span-3 sm:col-span-1">{{ event.state === 'Outage' ? 'no response · 10 s timeout' : 'latency above SLA (2 s)' }}<span class="text-muted sm:hidden"> · {{ info(event.component).slug }}</span></span>
              <span class="text-right" [class]="event.endedAtUtc ? 'text-muted' : 'text-amber-500'">{{ duration(event.startedAtUtc, event.endedAtUtc).toUpperCase() }}</span>
            </div>
          }
          @if (!data.events.length) {
            <div class="border-b border-line/50 px-4 py-2.5 font-mono text-xs text-muted" data-testid="no-events">No incidents in the last 48 hours.</div>
          }
          @if (data.checkedAtUtc) {
            <div class="grid grid-cols-[auto_1fr] items-center gap-3 px-4 py-2.5 font-mono text-xs sm:grid-cols-[170px_60px_120px_1fr]" data-testid="log-heartbeat">
              <span class="text-muted/70">{{ data.checkedAtUtc | date: 'dd-MM HH:mm:ss' : 'UTC' }}Z</span>
              <span class="rounded border border-emerald-500/40 px-1 py-0.5 text-center text-[10px] tracking-[0.12em] text-emerald-500">OK</span>
              <span class="hidden text-muted sm:inline">monitor</span>
              <span class="col-span-2 sm:col-span-1">{{ data.components.length }} probes completed · {{ nextLabel() }}<span class="sb-cursor"></span></span>
            </div>
          }
        </section>

        <p class="mt-5 text-sm text-muted">
          Something wrong that shows as nominal?
          @if (config.discordUrl(); as discord) {
            Tell us on <a [href]="discord" target="_blank" rel="noopener" class="text-primary hover:underline">Discord</a>.
          } @else {
            Tell the staff.
          }
        </p>
      } @else if (failed()) {
        <p class="font-mono text-xs tracking-[0.3em] text-primary">SYSTEM STATUS</p>
        <p class="sb-card mt-4 p-6 text-muted" data-testid="status-error">We could not load the status right now. If this page keeps failing, the site may be having trouble.</p>
      } @else {
        <p class="font-mono text-xs tracking-[0.3em] text-muted">CONNECTING TO SYS://STATUS<span class="sb-cursor"></span></p>
      }
    </div>
  `
})
export class StatusPage {
  protected readonly config = inject(ClientConfigService);
  protected readonly status = signal<SystemStatus | null>(null);
  protected readonly failed = signal(false);
  protected readonly selected = signal<StatusComponentName>('Api');
  protected readonly clock = signal(Date.now());

  protected readonly points = computed(() =>
    this.status()?.components.find(c => c.component === this.selected())?.last24Hours ?? []);
  protected readonly stats = computed(() => responseStats(this.points()));
  protected readonly uptime = computed(() => overallUptime(this.status()?.components ?? []));
  protected readonly serverUptime = computed(() => upFor(this.status()!.startedAtUtc, this.clock()));
  protected readonly node = computed(() => this.status()!.region.toUpperCase().replace(/,\s*/g, '-').replace(/\s+/g, '-'));
  protected readonly nextLabel = computed(() => {
    const seconds = nextCheckIn(this.status()?.checkedAtUtc ?? null, this.clock());
    return seconds === null ? 'waiting' : seconds === 0 ? 'next check due' : `next in ${seconds} s`;
  });

  protected readonly heroColor = computed(() => TONE_COLOR[stateTone(this.status()?.overall ?? null)]);
  protected readonly heroGlow = computed(() => {
    const tone = stateTone(this.status()?.overall ?? null);
    return tone === 'none' ? 'transparent' : `color-mix(in srgb, ${TONE_COLOR[tone]} 14%, transparent)`;
  });
  protected readonly hero = computed(() => {
    const data = this.status();
    const names = (state: string) => data?.components.filter(c => c.state === state).map(c => COMPONENTS[c.component].name) ?? [];
    const list = (items: string[]) => items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0] ?? '';
    switch (data?.overall) {
      case 'Operational':
        return { lead: 'Systems', word: 'nominal', text: 'Every service and network we depend on is answering normally.' };
      case 'Degraded': {
        const slow = names('Degraded');
        return { lead: 'Systems', word: 'degraded', text: `${list(slow)} ${slow.length === 1 ? 'is' : 'are'} answering above 2 s. Everything else is nominal.` };
      }
      case 'Outage': {
        const down = names('Outage');
        return { lead: 'Partial', word: 'outage', text: `${list(down)} ${down.length === 1 ? 'is' : 'are'} not responding. We are watching it.` };
      }
      default:
        return { lead: 'Collecting', word: 'data', text: 'The first checks run a minute after the server starts.' };
    }
  });

  protected readonly info = (component: StatusComponentName) => COMPONENTS[component];
  protected readonly response = responseLabel;
  protected readonly duration = durationLabel;

  constructor() {
    const service = inject(StatusService);
    interval(30_000)
      .pipe(
        startWith(0),
        switchMap(() => service.get().pipe(catchError(() => of(null)))),
        takeUntilDestroyed()
      )
      .subscribe(status => {
        if (status) {
          this.status.set(status);
          this.failed.set(false);
        } else if (!this.status()) {
          this.failed.set(true);
        }
      });
    interval(1000).pipe(takeUntilDestroyed()).subscribe(() => this.clock.set(Date.now()));
  }

  protected slow(ms: number | null): boolean {
    return ms !== null && ms > SLOW_MS;
  }

  protected levelColor(state: string): string {
    return state === 'Outage' ? TONE_COLOR.down : TONE_COLOR.warn;
  }
}