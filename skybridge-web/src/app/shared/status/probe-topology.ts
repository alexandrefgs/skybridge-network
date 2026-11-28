import { Component, computed, input } from '@angular/core';
import { StatusComponentData } from '../../core/status/status.models';
import { COMPONENTS, TONE_COLOR, responseLabel, stateTone } from './status-view';

const CORE = { x: 400, y: 190 };
const SLOTS = [70, 190, 310];

@Component({
  selector: 'sb-probe-topology',
  host: { class: 'block' },
  template: `
    <svg viewBox="0 0 520 380" class="w-full" role="img" aria-label="SkyBridge server and the networks it checks" data-testid="topology">
      <defs>
        <radialGradient id="sb-core-glow">
          <stop offset="0" stop-color="var(--sb-primary)" stop-opacity="0.45" />
          <stop offset="1" stop-color="var(--sb-primary)" stop-opacity="0" />
        </radialGradient>
      </defs>
      @for (node of nodes(); track node.name) {
        <path [attr.d]="node.path" fill="none" [attr.stroke]="node.color" stroke-opacity="0.55" stroke-width="1.5" [attr.stroke-dasharray]="node.tone === 'ok' ? null : '6 6'" />
        @if (node.speed; as speed) {
          <circle r="3" [attr.fill]="node.color" data-testid="topology-pulse">
            <animateMotion [attr.dur]="speed" repeatCount="indefinite" [attr.path]="node.path" />
          </circle>
        }
        <g [attr.transform]="'translate(' + (node.x - 70) + ',' + (node.y - 26) + ')'" data-testid="topology-node">
          <rect width="140" height="52" rx="8" class="fill-surface" [attr.stroke]="node.color" stroke-opacity="0.6" />
          <text x="14" y="22" class="fill-foreground font-mono text-[11px] tracking-[0.14em]">{{ node.name }}</text>
          <text x="14" y="40" class="font-mono text-[12px]" [attr.fill]="node.color">{{ node.latency }}</text>
          <circle cx="124" cy="18" r="4" [attr.fill]="node.color" />
        </g>
      }
      <circle [attr.cx]="core.x" [attr.cy]="core.y" r="78" fill="url(#sb-core-glow)" />
      <circle [attr.cx]="core.x" [attr.cy]="core.y" r="54" class="fill-surface" stroke="var(--sb-primary)" stroke-width="1.5" />
      <text [attr.x]="core.x" [attr.y]="core.y - 4" text-anchor="middle" class="fill-foreground font-display text-[16px] font-bold">SkyBridge</text>
      <text [attr.x]="core.x" [attr.y]="core.y + 14" text-anchor="middle" class="fill-muted font-mono text-[10px]">{{ region().toUpperCase() }}</text>
    </svg>
  `
})
export class ProbeTopology {
  readonly components = input<StatusComponentData[]>([]);
  readonly region = input('');

  protected readonly core = CORE;
  protected readonly nodes = computed(() =>
    this.components()
      .filter(c => c.component === 'Vatsim' || c.component === 'Ivao' || c.component === 'SimBrief')
      .map((c, i) => {
        const tone = stateTone(c.state);
        const x = 90;
        const y = SLOTS[i] ?? SLOTS[SLOTS.length - 1];
        const midX = (CORE.x + x) / 2;
        return {
          name: COMPONENTS[c.component].tab,
          tone,
          color: TONE_COLOR[tone],
          latency: c.state === 'Outage' ? 'no answer' : responseLabel(c.responseMs),
          speed: tone === 'ok' ? '3s' : tone === 'warn' ? '6s' : null,
          x,
          y,
          path: `M${CORE.x},${CORE.y} C${midX},${CORE.y} ${midX},${y} ${x + 70},${y}`
        };
      }));
}