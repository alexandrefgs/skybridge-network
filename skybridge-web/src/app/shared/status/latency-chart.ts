import { DatePipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { StatusPoint } from '../../core/status/status.models';
import { SLOW_MS, chartScale, lostRuns, plot, responseLabel } from './status-view';

const W = 640;
const H = 230;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

@Component({
  selector: 'sb-latency-chart',
  imports: [DatePipe],
  host: { class: 'block' },
  template: `
    @if (points().length) {
      <div class="-mx-2 overflow-x-auto px-2">
        <svg class="w-full min-w-[560px] select-none" [attr.viewBox]="'0 -8 ' + (width + 56) + ' ' + (height + 34)" role="img"
          [attr.aria-label]="'Latency of ' + name() + ' in the last 24 hours'" data-testid="chart"
          (mousemove)="hover($event)" (mouseleave)="hovered.set(null)">
          <defs>
            <linearGradient id="sb-latency-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stop-color="var(--sb-primary)" stop-opacity="0.45" />
              <stop offset="1" stop-color="var(--sb-primary)" stop-opacity="0" />
            </linearGradient>
            <pattern id="sb-latency-dots" width="12" height="12" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1" fill="currentColor" fill-opacity="0.08" />
            </pattern>
          </defs>
          <rect [attr.width]="width" [attr.height]="height" fill="url(#sb-latency-dots)" class="text-foreground" />
          @if (chart().slowY !== null) {
            <rect x="0" y="0" [attr.width]="width" [attr.height]="chart().slowY" fill="#f59e0b" fill-opacity="0.06" />
          }
          @for (line of chart().grid; track line.y) {
            <line x1="0" [attr.x2]="width" [attr.y1]="line.y" [attr.y2]="line.y" stroke="currentColor" stroke-opacity="0.08" class="text-foreground" />
            <text [attr.x]="width + 10" [attr.y]="line.y + 4" class="fill-muted font-mono text-[11px]">{{ line.label }}</text>
          }
          @if (chart().slowY; as slowY) {
            <line x1="0" [attr.x2]="width" [attr.y1]="slowY" [attr.y2]="slowY" stroke="#f59e0b" stroke-opacity="0.6" stroke-dasharray="3 5" />
            <text x="8" [attr.y]="slowY - 8" fill="#f59e0b" class="font-mono text-[10px] tracking-[0.12em]">SLA · 2 s</text>
          }
          @for (band of chart().lost; track band.x) {
            <rect [attr.x]="band.x" y="0" [attr.width]="band.width" [attr.height]="height" fill="#ef4444" fill-opacity="0.14" data-testid="lost-band" />
            <text [attr.x]="band.x + band.width / 2" y="14" text-anchor="middle" fill="#ef4444" class="font-mono text-[10px]">LOST</text>
          }
          @for (area of chart().areas; track $index) {
            <polygon [attr.points]="area" fill="url(#sb-latency-area)" />
          }
          @for (line of chart().lines; track $index) {
            <polyline [attr.points]="line" fill="none" stroke="var(--sb-primary)" stroke-width="1.8" stroke-linejoin="round" class="sb-glow" />
          }
          @for (tick of chart().ticks; track tick.x) {
            <text [attr.x]="tick.x" [attr.y]="height + 22" text-anchor="middle" class="fill-muted font-mono text-[11px]">{{ tick.label }}</text>
          }
          @if (focus(); as f) {
            <g data-testid="crosshair">
              <line [attr.x1]="f.x" [attr.x2]="f.x" y1="0" [attr.y2]="height" stroke="currentColor" stroke-opacity="0.35" class="text-foreground" />
              @if (f.y !== null) {
                <circle [attr.cx]="f.x" [attr.cy]="f.y" r="4.5" class="fill-background" stroke="var(--sb-primary)" stroke-width="2" />
              }
              <g [attr.transform]="'translate(' + f.boxX + ',' + f.boxY + ')'">
                <rect width="150" height="48" rx="6" class="fill-background" stroke="currentColor" stroke-opacity="0.2" />
                <text x="12" y="19" class="fill-muted font-mono text-[11px]">{{ f.point.atUtc | date: 'HH:mm' : 'UTC' }} UTC</text>
                <text x="12" y="38" class="font-mono text-[15px] font-bold" [attr.fill]="f.color" data-testid="crosshair-value">{{ f.value }}</text>
                <text x="96" y="38" class="font-mono text-[10px]" [attr.fill]="f.color">{{ f.tag }}</text>
              </g>
            </g>
          }
        </svg>
      </div>
    } @else {
      <p class="rounded-lg border border-dashed border-line px-4 py-10 text-center text-sm text-muted" data-testid="chart-empty">
        The first checks show up here a minute after the server starts.
      </p>
    }
  `
})
export class LatencyChart {
  readonly points = input<StatusPoint[]>([]);
  readonly checkedAtUtc = input<string | null>(null);
  readonly name = input('');

  protected readonly width = W;
  protected readonly height = H;
  protected readonly hovered = signal<number | null>(null);

  private readonly window = computed(() => {
    const end = this.checkedAtUtc() ? Date.parse(this.checkedAtUtc()!) : Date.now();
    return { start: end - DAY_MS, end };
  });
  private readonly scale = computed(() => chartScale(this.points()));

  protected readonly chart = computed(() => {
    const points = this.points();
    const { start, end } = this.window();
    const { ceiling, step } = this.scale();
    const x = (at: string) => this.x(at);
    const y = (ms: number) => H - (ms / ceiling) * H;
    const drawn = plot(points, p => x(p.atUtc), y, H);
    const ticks: { x: number; label: string }[] = [];
    for (let at = Math.ceil(start / HOUR_MS / 4) * HOUR_MS * 4; at <= end; at += HOUR_MS * 4)
      ticks.push({ x: ((at - start) / DAY_MS) * W, label: `${String(new Date(at).getUTCHours()).padStart(2, '0')}:00` });

    return {
      ...drawn,
      grid: Array.from({ length: Math.round(ceiling / step) + 1 }, (_, i) => ({ y: y(i * step), label: i === 0 ? '0' : responseLabel(i * step) })),
      slowY: ceiling >= SLOW_MS ? y(SLOW_MS) : null,
      lost: lostRuns(points).map(run => ({ x: x(run.from) - 2, width: Math.max(4, x(run.to) - x(run.from) + 4) })),
      ticks
    };
  });

  protected readonly focus = computed(() => {
    const index = this.hovered();
    const point = index === null ? undefined : this.points()[index];
    if (!point) return null;
    const { ceiling } = this.scale();
    const x = this.x(point.atUtc);
    const y = point.responseMs === null ? null : H - (point.responseMs / ceiling) * H;
    const color = point.state === 'Outage' ? '#ef4444' : point.state === 'Degraded' ? '#f59e0b' : 'var(--sb-primary)';
    return {
      point,
      x,
      y,
      color,
      value: point.responseMs === null ? 'no answer' : responseLabel(point.responseMs),
      tag: point.state === 'Outage' ? 'LOST' : point.state === 'Degraded' ? 'SLOW' : 'OK',
      boxX: x > W - 170 ? x - 162 : x + 12,
      boxY: Math.min(H - 52, Math.max(0, (y ?? H / 2) - 30))
    };
  });

  protected hover(event: MouseEvent): void {
    const target = event.currentTarget as SVGSVGElement;
    const rect = target.getBoundingClientRect();
    if (!rect.width || !this.points().length) return;
    const viewX = ((event.clientX - rect.left) / rect.width) * (W + 56);
    const at = this.window().start + (viewX / W) * DAY_MS;
    let best = 0;
    this.points().forEach((p, i) => {
      if (Math.abs(Date.parse(p.atUtc) - at) < Math.abs(Date.parse(this.points()[best].atUtc) - at)) best = i;
    });
    this.hovered.set(best);
  }

  private x(at: string): number {
    const { start } = this.window();
    return Math.max(0, Math.min(W, ((Date.parse(at) - start) / DAY_MS) * W));
  }
}