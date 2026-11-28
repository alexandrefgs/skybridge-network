import { Component, computed, input } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { StatusComponentData } from '../../core/status/status.models';
import { COMPONENTS, TONE_COLOR, plot, responseParts, stateLabel, stateTone } from './status-view';

const W = 220;
const H = 44;

@Component({
  selector: 'sb-status-tile',
  imports: [DatePipe, DecimalPipe],
  host: { class: 'block' },
  template: `
    <article class="relative h-full overflow-hidden rounded-xl border bg-gradient-to-b from-surface to-background/40 p-4 transition-shadow"
      [style.border-color]="tone() === 'ok' || tone() === 'none' ? null : color()"
      [style.box-shadow]="tone() === 'ok' || tone() === 'none' ? null : '0 0 30px -10px ' + color()"
      [class.border-line]="tone() === 'ok' || tone() === 'none'" data-testid="status-tile">
      <div class="flex items-center gap-2">
        <span class="sb-led" [style.--c]="color()"></span>
        <span class="font-mono text-[10px] tracking-[0.18em]" [style.color]="color()" data-testid="tile-state">{{ label().toUpperCase() }}</span>
        <span class="ml-auto truncate font-mono text-[10px] text-muted/70">{{ info().host }}</span>
      </div>
      <p class="mt-3.5 font-semibold">{{ info().name }}</p>
      <p class="font-mono" data-testid="tile-latency">
        <span class="text-3xl font-bold tracking-tight">{{ latency().value }}</span><span class="ml-1 text-sm text-muted">{{ latency().unit }}</span>
      </p>

      <svg class="-mx-4 mt-2 block h-11 w-[calc(100%+2rem)]" [attr.viewBox]="'0 0 ' + width + ' ' + height" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient [attr.id]="gradient()" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" [attr.stop-color]="lineColor()" stop-opacity="0.35" />
            <stop offset="1" [attr.stop-color]="lineColor()" stop-opacity="0" />
          </linearGradient>
        </defs>
        @for (area of spark().areas; track $index) {
          <polygon [attr.points]="area" [attr.fill]="'url(#' + gradient() + ')'" />
        }
        @for (line of spark().lines; track $index) {
          <polyline [attr.points]="line" fill="none" [attr.stroke]="lineColor()" stroke-width="1.4" vector-effect="non-scaling-stroke" />
        }
      </svg>

      <div class="mt-2.5 flex h-3.5 gap-px" data-testid="tile-days">
        @for (day of data().days; track day.date) {
          <i class="flex-1 rounded-[1px]" [style.background]="dayColor(day.state)" [attr.title]="(day.date | date: 'd MMM' : 'UTC') + ' · ' + dayLabel(day.state)"></i>
        }
      </div>
      <div class="mt-2 flex justify-between font-mono text-[10px] tracking-[0.14em] text-muted/70">
        <span>90D</span>
        <span class="text-muted" data-testid="tile-uptime">{{ data().uptimePercent === null ? 'NO DATA' : (data().uptimePercent | number: '1.2-2') + '%' }}</span>
      </div>
    </article>
  `
})
export class StatusTile {
  readonly data = input.required<StatusComponentData>();

  protected readonly width = W;
  protected readonly height = H;
  protected readonly info = computed(() => COMPONENTS[this.data().component]);
  protected readonly tone = computed(() => stateTone(this.data().state));
  protected readonly color = computed(() => TONE_COLOR[this.tone()]);
  protected readonly lineColor = computed(() => (this.tone() === 'ok' || this.tone() === 'none' ? 'var(--sb-primary)' : this.color()));
  protected readonly label = computed(() => stateLabel(this.data().state));
  protected readonly latency = computed(() => responseParts(this.data().responseMs));
  protected readonly gradient = computed(() => `sb-spark-${this.data().component}`);
  protected readonly spark = computed(() => {
    const points = this.data().last24Hours;
    const ceiling = Math.max(1, ...points.map(p => p.responseMs ?? 0)) * 1.15;
    const first = points.length ? Date.parse(points[0].atUtc) : 0;
    const span = points.length > 1 ? Date.parse(points[points.length - 1].atUtc) - first : 1;
    return plot(points, p => ((Date.parse(p.atUtc) - first) / span) * W, ms => H - (ms / ceiling) * H, H);
  });

  protected dayColor(state: StatusComponentData['state']): string {
    return TONE_COLOR[stateTone(state)];
  }

  protected dayLabel(state: StatusComponentData['state']): string {
    return stateLabel(state);
  }
}