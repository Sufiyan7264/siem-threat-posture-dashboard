import { AfterViewInit, ApplicationRef, Component, HostListener, NgZone, OnDestroy, computed, inject, signal } from '@angular/core';
import { gsap } from 'gsap';
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  ChevronRight,
  Clock3,
  Database,
  FileText,
  Layers,
  LucideAngularModule,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Zap
} from 'lucide-angular';
import {
  KINDS,
  OVERVIEW_EDGES,
  TACTICS,
  TIME_RANGES,
  Tactic,
  TimeRange,
  categoryQueueUrl,
  count,
  listFor,
  panelSummary,
  tacticCoverage
} from './data';

const MAX_FAN_ITEMS = 15;

export const LINE_TIMING = {
  overview: { duration: 1.4, stagger: 0.08, ease: 'power2.inOut' },
  leftCurves: { duration: 1.5, stagger: 0.07, cardDelay: 0.25, ease: 'power2.inOut' },
  fanCurves: { duration: 1.5, stagger: 0.07, listDelay: 0.6, ease: 'power2.out' }
};

interface CurveData {
  d: string;
  taper: string;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
}

function cubicTaper(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  x3: number, y3: number,
  wStart = 0.5, wMid = 2.2, wEnd = 0.3,
  steps = 28
): CurveData {
  const d = `M${x0} ${y0}C${x1} ${y1} ${x2} ${y2} ${x3} ${y3}`;
  const upper: string[] = [];
  const lower: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;

    const x = mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3;
    const y = mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3;

    const dx = 3 * mt * mt * (x1 - x0) + 6 * mt * t * (x2 - x1) + 3 * t * t * (x3 - x2);
    const dy = 3 * mt * mt * (y1 - y0) + 6 * mt * t * (y2 - y1) + 3 * t * t * (y3 - y2);
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const bell = Math.sin(Math.PI * Math.pow(t, 0.85));
    const base = wStart * (1 - t) + wEnd * t;
    const halfW = (base + (wMid - base) * Math.pow(bell, 1.35)) * 0.5;

    upper.push(`${(x + nx * halfW).toFixed(1)} ${(y + ny * halfW).toFixed(1)}`);
    lower.unshift(`${(x - nx * halfW).toFixed(1)} ${(y - ny * halfW).toFixed(1)}`);
  }

  return { d, taper: `M${upper.join('L')}L${lower.join('L')}Z`, sx: x0, sy: y0, ex: x3, ey: y3 };
}

@Component({
  selector: 'app-root',
  imports: [LucideAngularModule],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements AfterViewInit, OnDestroy {
  private app = inject(ApplicationRef);
  private zone = inject(NgZone);
  readonly icons = { ArrowLeft, ArrowUpRight, ChevronRight, Clock3, RotateCw, TrendingDown, TrendingUp, ShieldCheck, Sparkles };
  readonly cardIcons = [Layers, Zap, ShieldAlert, Bell, Database];
  readonly tileIcons = [ShieldAlert, FileText, Bell, Database];
  readonly timeRanges = TIME_RANGES;
  tactics = TACTICS;
  edges = OVERVIEW_EDGES;
  timeRange = signal<TimeRange>('24h');
  sel = signal<Tactic | null>(null);
  pi = signal(2);
  scale = signal(1);
  stageW = signal(1360);
  scrollOffset = signal(0);
  hasScrolled = signal(false);
  busy = false;
  private tl?: gsap.core.Timeline;
  private fanTl?: gsap.core.Timeline;
  private waveTweens: gsap.core.Tween[] = [];
  private targetOffset = 0;
  private scrollRaf = 0;

  orgSummary = computed(() => {
    const r = this.timeRange();
    const totalAlerts = this.tactics.reduce((sum, t) => sum + count(t, 3, r), 0);
    const avgCoverage = Math.round(this.tactics.reduce((sum, t) => sum + tacticCoverage(t, r), 0) / this.tactics.length);
    return { avgCoverage, totalAlerts };
  });

  telemetry = computed(() => {
    const t = this.sel();
    return t ? panelSummary(t, this.timeRange()) : null;
  });

  techTotal = computed(() => {
    const t = this.sel();
    return t && this.pi() === 0 ? Math.max(0, count(t, 0, this.timeRange())) : 0;
  });

  isTechScroll = computed(() => this.pi() === 0 && this.techTotal() > MAX_FAN_ITEMS);
  maxScrollOffset = computed(() => Math.max(0, this.techTotal() - MAX_FAN_ITEMS));

  scrollRange = computed(() => {
    const total = this.techTotal();
    const start = Math.min(Math.max(1, Math.round(this.scrollOffset()) + 1), Math.max(1, total - MAX_FAN_ITEMS + 1));
    const end = Math.min(total, start + MAX_FAN_ITEMS - 1);
    return `${start}–${end} / ${total}`;
  });

  cards = computed(() => {
    const t = this.sel();
    const r = this.timeRange();
    return t ? KINDS.map((k, i) => ({ k, n: count(t, i, r), y: 150 + i * 95 })) : [];
  });

  items = computed(() => {
    const t = this.sel();
    if (!t) return [];
    const r = this.timeRange();
    const k = this.pi();
    const n = Math.max(0, count(t, k, r));
    if (!n) return [];

    const all = listFor(t, k, n, r);

    // Rotary scrolling window applies ONLY to Techniques when > 15
    if (k === 0 && all.length > MAX_FAN_ITEMS) {
      const offset = Math.max(0, Math.min(all.length - MAX_FAN_ITEMS, this.scrollOffset()));
      const base = Math.floor(offset);
      const frac = offset - base;
      const step = 42;
      const startY = 69;
      const out: Array<(typeof all)[number] & { id: number; y: number; x: number; s: number; o: string; edgeO: number; isOther: boolean }> = [];

      for (let slot = -1; slot <= MAX_FAN_ITEMS + 1; slot++) {
        const idx = base + slot;
        if (idx < 0 || idx >= all.length) continue;
        const v = slot - frac;
        if (v < -1.25 || v > MAX_FAN_ITEMS + 0.25) continue;

        const y = startY + v * step;
        const d = (y + 11 - 380) / 340;

        let edgeO = 1;
        if (v < 0) {
          edgeO = v >= -1
            ? 0.16 + 0.84 * (1 + v) * (1 + v)
            : Math.max(0, 0.16 * (1 - (-1 - v) / 0.25));
        } else if (v > MAX_FAN_ITEMS - 1) {
          const over = v - (MAX_FAN_ITEMS - 1);
          edgeO = over <= 1
            ? 0.16 + 0.84 * (1 - over) * (1 - over)
            : Math.max(0, 0.16 * (1 - (over - 1) / 0.25));
        }

        const baseO = Math.max(0.92, 1 - 0.08 * Math.abs(d));
        const rowO = v < 0 || v > MAX_FAN_ITEMS - 1
          ? Math.max(0, edgeO * 0.72)
          : baseO;

        out.push({
          ...all[idx],
          id: idx,
          y,
          x: 665 + 145 * (1 - d * d),
          s: 1 - 0.06 * Math.min(1.15, Math.abs(d)),
          o: rowO.toFixed(2),
          edgeO: +edgeO.toFixed(2),
          isOther: false,
        });
      }
      return out;
    }

    const otherUrl = categoryQueueUrl(t, k, r);
    const displayList = all.length <= MAX_FAN_ITEMS
      ? all.map(it => ({ ...it, isOther: false }))
      : [
          ...all.slice(0, MAX_FAN_ITEMS - 1).map(it => ({ ...it, isOther: false })),
          {
            rank: MAX_FAN_ITEMS,
            label: 'Others',
            url: otherUrl,
            primary: `+${all.length - (MAX_FAN_ITEMS - 1)} MORE`,
            tone: 'info' as const,
            secondary: `ALL ${all.length}`,
            secondaryTone: 'ok' as const,
            urgent: false,
            priority: 0,
            isOther: true,
          },
        ];

    const step = 45;
    const startY = 363 - ((displayList.length - 1) * step) / 2;
    return displayList.map((it, j) => {
      const y = startY + j * step;
      const d = (y + 11 - 380) / 340;
      return {
        ...it,
        id: j,
        y,
        x: 665 + 145 * (1 - d * d),
        s: 1 - 0.06 * Math.abs(d),
        o: Math.max(0.92, 1 - 0.08 * Math.abs(d)).toFixed(2),
        edgeO: 1,
      };
    });
  });

  links = computed(() =>
    this.cards().map(c => cubicTaper(230, 380, 288, 380, 288, c.y + 33, 345, c.y + 33, 0.5, 1.8, 0.35, 20))
  );

  fans = computed(() => {
    const cy = 150 + this.pi() * 95 + 33;
    return this.items().map(it => {
      const ty = it.y + 16;
      const endX = it.x - 4;
      const mx = (530 + endX) / 2;
      return {
        ...cubicTaper(530, cy, mx, cy, mx, ty, endX, ty, 0.5, 2.1, 0.3, 24),
        id: it.id,
        edgeO: it.edgeO
      };
    });
  });

  bars = computed(() => {
    const t = this.sel();
    const shift = this.timeRanges.indexOf(this.timeRange()) * 7;
    return t ? Array.from({ length: 16 }, (_, i) => 12 + ((t.seed * 31 + i * 17 + shift * 5) % 38)) : [];
  });

  kinds = KINDS;
  n = (t: Tactic, k: number) => count(t, k, this.timeRange());
  tacticCov = (t: Tactic) => tacticCoverage(t, this.timeRange());

  ngAfterViewInit() {
    this.fit();
    const T = LINE_TIMING.overview;
    this.prepMaskLine('.beam, .glow');
    this.prepComet('.burst', 85);

    gsap.timeline()
      .from('.hub-inner', { scale: 0, transformOrigin: '50% 50%', duration: 0.65, ease: 'back.out(1.5)', clearProps: 'transform' })
      .to(['.beam.lv0', '.glow.lv0'], { strokeDashoffset: 0, duration: 0.55, stagger: { each: 0.08, from: 'random' }, ease: 'power1.inOut' }, 0.2)
      .to(['.beam.lv1', '.glow.lv1'], { strokeDashoffset: 0, duration: 0.75, stagger: { each: 0.07, from: 'random' }, ease: T.ease }, 0.65)
      .to(['.beam.lv2', '.glow.lv2'], { strokeDashoffset: 0, duration: 0.55, stagger: 0.08, ease: 'power2.out' }, 1.1)
      .fromTo('.burst.lv0', { opacity: 0.85 }, { strokeDashoffset: (_i: number, el: SVGPathElement) => -el.getTotalLength(), opacity: 0, duration: 0.55, stagger: { each: 0.08, from: 'random' }, ease: 'power1.inOut' }, 0.2)
      .fromTo('.burst.lv1', { opacity: 0.85 }, { strokeDashoffset: (_i: number, el: SVGPathElement) => -el.getTotalLength(), opacity: 0, duration: 0.75, stagger: { each: 0.07, from: 'random' }, ease: T.ease }, 0.65)
      .fromTo('.burst.lv2', { opacity: 0.85 }, { strokeDashoffset: (_i: number, el: SVGPathElement) => -el.getTotalLength(), opacity: 0, duration: 0.55, stagger: 0.08, ease: 'power2.out' }, 1.1)
      .from('.tn', { opacity: 0, duration: 0.55, stagger: { each: 0.03, from: 'random' }, clearProps: 'opacity' }, 0.95)
      .from('.tn-orb', { scale: 0.35, transformOrigin: '50% 50%', duration: 0.65, ease: 'back.out(1.4)', stagger: { each: 0.03, from: 'random' }, clearProps: 'transform' }, 0.95);

    const waveTiming = [
      { dur: 5, delay: 1.5, repeatDelay: 1.0 },
      { dur: 5, delay: 3.2, repeatDelay: 1.5 },
      { dur: 5, delay: 2.0, repeatDelay: 0.9 },
      { dur: 5, delay: 4.0, repeatDelay: 1.4 },
      { dur: 5, delay: 2.6, repeatDelay: 1.7 },
      { dur: 5, delay: 1.8, repeatDelay: 1.2 },
      { dur: 5, delay: 3.7, repeatDelay: 1.5 },
    ];
    const stopDeltas = [-0.15, -0.07, 0, 0.07, 0.15];

    this.zone.runOutsideAngular(() => {
      this.waveTweens = waveTiming.map((cfg, w) => {
        const stops = Array.from(document.querySelectorAll<SVGStopElement>(`#shineWave${w} stop`));
        const state = { p: -0.1 };
        return gsap.to(state, {
          p: 0.78,
          duration: cfg.dur,
          delay: cfg.delay,
          repeat: -1,
          repeatDelay: cfg.repeatDelay,
          ease: 'power1.inOut',
          onUpdate: () => {
            for (let i = 0; i < stops.length; i++) {
              const v = Math.max(0, Math.min(1, state.p + stopDeltas[i]));
              stops[i].setAttribute('offset', v.toFixed(3));
            }
          }
        });
      });

      gsap.to('.halo', { scale: 1.14, transformOrigin: '50% 50%', duration: 'random(2.4,3.8)', repeat: -1, yoyo: true, ease: 'sine.inOut', stagger: { each: 0.15, from: 'random' } });
    });
  }

  @HostListener('window:resize')
  fit() {
    const s = Math.min(innerWidth / 1360, innerHeight / 760);
    this.scale.set(s);
    this.stageW.set(Math.max(1360, Math.ceil(innerWidth / s)));
  }

  @HostListener('window:keydown.escape')
  esc() {
    this.back();
  }

  @HostListener('window:wheel', ['$event'])
  onWheel(e: WheelEvent) {
    if (!this.sel() || this.busy || !this.isTechScroll()) return;
    const delta = Math.abs(e.deltaY) >= 50 ? Math.sign(e.deltaY) * 1.45 : e.deltaY * 0.025;
    this.nudgeScroll(delta);
  }

  private nudgeScroll(delta: number) {
    if (!this.sel() || this.busy || !this.isTechScroll()) return;
    if (!this.hasScrolled()) {
      this.fanTl?.progress(1);
      this.fanTl?.kill();
      this.fanTl = undefined;
      gsap.killTweensOf('.fn, .fn-spark, .fn-ribbon, .li');
      gsap.set('.fn-spark', { opacity: 0 });
      gsap.set('.li', { clearProps: 'opacity,transform' });
      document.querySelectorAll<SVGPathElement>('.fn').forEach(p => {
        p.style.strokeDasharray = 'none';
        p.style.strokeDashoffset = '0';
      });
      this.hasScrolled.set(true);
    }
    const maxOffset = this.maxScrollOffset();
    const nextTarget = Math.max(0, Math.min(maxOffset, this.targetOffset + delta));
    if (nextTarget === this.targetOffset && Math.abs(nextTarget - this.scrollOffset()) < 0.002) return;
    this.targetOffset = nextTarget;
    if (!this.scrollRaf) this.tickScroll();
  }

  private tickScroll = () => {
    const cur = this.scrollOffset();
    const diff = this.targetOffset - cur;
    if (Math.abs(diff) < 0.002) {
      this.scrollOffset.set(this.targetOffset);
      this.scrollRaf = 0;
      return;
    }
    this.scrollOffset.set(cur + diff * 0.16);
    this.scrollRaf = requestAnimationFrame(this.tickScroll);
  };

  private stopScroll() {
    if (this.scrollRaf) {
      cancelAnimationFrame(this.scrollRaf);
      this.scrollRaf = 0;
    }
    this.targetOffset = 0;
    this.scrollOffset.set(0);
    this.hasScrolled.set(false);
  }

  setRange(r: TimeRange) {
    if (this.busy || r === this.timeRange()) return;
    this.timeRange.set(r);
    if (this.sel()) {
      this.stopScroll();
      this.app.tick();
      this.replayFan();
    }
  }

  ngOnDestroy() {
    this.stopScroll();
    this.waveTweens.forEach(tw => tw.kill());
    this.tl?.kill();
    this.fanTl?.kill();
  }

  private prepMaskLine(sel: string) {
    document.querySelectorAll<SVGPathElement>(sel).forEach(p => {
      const L = Math.ceil(p.getTotalLength()) + 10;
      p.style.strokeDasharray = `${L} ${L}`;
      p.style.strokeDashoffset = `${L}`;
    });
  }

private prepComet(sel: string, sparkLen = 14) {
    document.querySelectorAll<SVGPathElement>(sel).forEach(p => {
      const L = Math.ceil(p.getTotalLength()) + 50;
      p.style.strokeDasharray = `${sparkLen} ${L * 2}`;
      p.style.strokeDashoffset = `0`;
      p.style.opacity = '0'; // Hide by default to prevent stacking glows!
    });
  }

  open(t: Tactic) {
    if (this.busy || this.sel()) return;
    this.busy = true;
    this.stopScroll();
    this.sel.set(t);
    this.pi.set(2); // Sets the default active card
    this.app.tick();

    const LC = LINE_TIMING.leftCurves;
    this.prepMaskLine('.cv');
    this.prepComet('.cv-spark', 14);
    this.prepMaskLine('.fn');
    this.prepComet('.fn-spark', 14);
    gsap.set('.li', { opacity: 0, x: -12 });

    // The detail orb center is at left: 125px, top: 380px in .stage.
    // Screen dead center in svg.ov is at (stageW() / 2, 380).
    // Therefore, offsetting .detail by (stageW() / 2 - 125) puts the detail orb EXACTLY at center.
    const ORB_OFFSET_X = this.stageW() / 2 - 125;

    // Bring clicked tactic to top of SVG stacking order so it glides above other nodes
    const clEl = document.querySelector<SVGGElement>(`.cl[data-id="${t.id}"]`);
    clEl?.parentElement?.appendChild(clEl);

    const meOrb = `.cl[data-id="${t.id}"] .tn-orb`;
    const meText = `.cl[data-id="${t.id}"] .tn text`;

    // Initialize detail elements at center position
    gsap.set('.detail', { autoAlpha: 1, x: ORB_OFFSET_X });
    gsap.set('.orb', { opacity: 0, scale: 1 });
    gsap.set('.olabel', { opacity: 0, y: 10 });
    gsap.set('.back', { autoAlpha: 0 });
    gsap.set('.card', { autoAlpha: 0, x: -20 });
    gsap.set('.panel', { clipPath: 'inset(0 0 100% 0)' });
    gsap.set('.scroll-hint', { opacity: 0 });

    const tl = (this.tl = gsap.timeline({
      onComplete: () => { this.busy = false; }
    }));

    // Phase 1: Fade out other nodes; clicked node flies smoothly to exact center (680, 380) and scales to 4
    tl.to(['.edges', '.hub', `.cl:not([data-id="${t.id}"]) .tn`], { opacity: 0.04, duration: 0.4 }, 0)
      .to(meText, { opacity: 0, duration: 0.2 }, 0)
      .to(meOrb, {
        x: 680 - t.x,
        y: 380 - t.y,
        scale: 1.85,
        transformOrigin: '50% 50%',
        duration: 0.75,
        ease: 'power2.inOut'
      }, 0.05)

      // At dead center (680, 380): seamless crossfade from overview node into detail orb
      .to(meOrb, { opacity: 0, duration: 0.2, ease: 'power1.out' }, 0.68)
      .to('.orb', { opacity: 1, duration: 0.22, ease: 'power1.in' }, 0.68)
      .to('.ov', { autoAlpha: 0, duration: 0.15 }, 0.8)
      .to('.olabel', { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.78)

      // Phase 2: Left side animation (camera pan, ribbons from orb to cards, cards appear)
      .addLabel('panLeft', '> 0.15')
      .to('.detail', { x: 0, duration: 1.1, ease: 'power2.inOut' }, 'panLeft')
      .to('.back', { autoAlpha: 1, duration: 0.35, ease: 'power2.out' }, 'panLeft+=0.15')

      // Draw connecting ribbons and comets from the orb to the 5 cards
      .to('.cv', { strokeDashoffset: 0, duration: LC.duration, stagger: LC.stagger, ease: LC.ease }, 'panLeft+=0.1')
      .to('.cv-spark', { opacity: 1, duration: 0.01, stagger: LC.stagger }, 'panLeft+=0.1')
      .to('.cv-spark', { strokeDashoffset: (_i: number, el: SVGPathElement) => -(el.getTotalLength() + 25), duration: LC.duration, stagger: LC.stagger, ease: LC.ease }, 'panLeft+=0.1')
      .to('.cv-spark', { opacity: 0, duration: 0.15, stagger: LC.stagger }, `panLeft+=${0.1 + LC.duration * 0.8}`)

      // Animate category cards in
      .to('.card', {
        autoAlpha: 1,
        x: 0,
        duration: 0.6,
        stagger: LC.stagger,
        ease: 'power2.out'
      }, `panLeft+=${0.1 + LC.duration * 0.55}`)

      // Left side is now 100% finished and resting in place!
      .addLabel('leftSideDone', '>')

      // Phase 3: Start the right side animation ONLY AFTER the left side is completely done
      .call(() => {
        if (!tl.reversed() && this.sel()) {
          this.fanTl?.kill();
          gsap.killTweensOf('.fn, .fn-spark, .fn-ribbon, .li');
          gsap.set('.fn-ribbon', { clearProps: 'opacity' });
          this.fanTl = this.buildFanTimeline();
        }
      }, undefined, 'leftSideDone+=0.1')
      .add(this.panel(), 'leftSideDone+=0.1');
  }

  back() {
    if (!this.tl || this.busy || !this.sel()) return;
    this.busy = true;

    if (this.scrollRaf) {
      cancelAnimationFrame(this.scrollRaf);
      this.scrollRaf = 0;
    }

    // Kill only the sparks so they don't replay backwards during retraction
    this.tl.getTweensOf('.cv-spark').forEach(tw => tw.kill());
    gsap.set('.cv-spark, .fn-spark', { opacity: 0 });
    gsap.to('.scroll-hint', { opacity: 0, duration: 0.2 });

    this.tl.eventCallback('onComplete', null).eventCallback('onReverseComplete', () => {
      this.tl?.kill();
      this.tl = undefined;
      this.fanTl?.kill();
      this.fanTl = undefined;
      this.stopScroll();

      // Clean up inline properties cleanly without wiping SVG translate(680 380) on .hub
      const clEl = document.querySelector<SVGGElement>(`.cl[data-id="${this.sel()?.id}"]`);
      if (clEl) document.querySelector('.hub')?.before(clEl);

      gsap.set('.detail', { autoAlpha: 0, clearProps: 'transform' });
      gsap.set('.orb, .olabel, .back, .card, .panel, .cv, .cv-spark, .fn, .fn-ribbon, .fn-spark, .li, .scroll-hint', { clearProps: 'all' });
      gsap.set('.cl .tn-orb', { clearProps: 'transform,opacity' });
      gsap.set('.cl .tn text', { clearProps: 'opacity' });
      gsap.set(['.edges', '.hub', '.cl .tn', '.ov'], { clearProps: 'opacity,visibility' });

      this.sel.set(null);
      this.busy = false;
    });

    if (this.hasScrolled()) {
      this.prepMaskLine('.fn');
      gsap.set('.fn', { strokeDashoffset: 0 });
      gsap.to('.li', { opacity: 0, x: -10, duration: 0.25, ease: 'power1.out' });
      gsap.to('.fn', {
        strokeDashoffset: (_i: number, el: SVGPathElement) => Math.ceil(el.getTotalLength()) + 10,
        duration: 0.55,
        stagger: 0.02,
        ease: 'power2.in'
      });
      gsap.delayedCall(0.12, () => {
        if (this.tl && this.sel()) this.tl.timeScale(1.6).reverse();
      });
    } else if (this.fanTl) {
      // Reverse the active card's fan lines smoothly back into the card (without backward sparks)
      this.fanTl.getTweensOf(['.spark-halo', '.spark-core']).forEach(tw => tw.kill());
      this.fanTl.eventCallback('onComplete', null);
      this.fanTl.timeScale(2.5).reverse();

      // Overlap panel close (~0.53s) so fan lines finish retracting right before cards retract
      const wait = Math.max(0, this.fanTl.time() / 2.5 - 0.5);
      gsap.delayedCall(wait, () => {
        if (this.tl && this.sel()) this.tl.timeScale(1.6).reverse();
      });
    } else {
      this.tl.timeScale(1.6).reverse();
    }
  }

  pick(i: number) {
    if (this.busy || i === this.pi()) return;
    this.stopScroll();
    this.pi.set(i);
    this.app.tick();
    this.replayFan();
  }

  private replayFan() {
    this.fanTl?.kill();
    gsap.killTweensOf('.fn, .fn-spark, .fn-ribbon, .li, .scroll-hint');
    gsap.set('.fn-ribbon', { clearProps: 'opacity' });
    gsap.set('.scroll-hint', { opacity: 0 });
    this.fanTl = this.buildFanTimeline();
  }

private buildFanTimeline() {
    if (!this.items().length) return gsap.timeline();
    this.prepMaskLine('.fn');
    this.prepComet('.fn-spark', 8);

    const T = LINE_TIMING.fanCurves;
    const ftl = gsap.timeline();

    ftl.to('.fn', {
      strokeDashoffset: 0,
      duration: T.duration,
      stagger: T.stagger,
      ease: T.ease
    }, 0);

    // FIX: Animate Halo and Core in parallel so they stay perfectly aligned
    ['.spark-halo', '.spark-core'].forEach(layerClass => {
      // 1. Flash visible EXACTLY as each comet starts moving
      ftl.to(layerClass, {
        opacity: 1,
        duration: 0.01,
        stagger: T.stagger
      }, 0);

      // 2. Travel along the curve
      ftl.to(layerClass, {
        strokeDashoffset: (_i: number, el: SVGPathElement) => -(el.getTotalLength() + 30),
        duration: T.duration,
        stagger: T.stagger,
        ease: T.ease
      }, 0);
      
      // 3. Fade out before they get stuck at the end
      ftl.to(layerClass, {
        opacity: 0,
        duration: 0.15,
        stagger: T.stagger
      }, T.duration - 0.15);
    });

    ftl.fromTo(
      '.li',
      { opacity: 0, x: -10 },
      {
        opacity: (_i: number, el: HTMLElement) => +el.dataset['o']!,
        x: 0,
        duration: 0.4,
        stagger: T.stagger,
        ease: 'power2.out'
      },
      T.listDelay
    );

    if (this.isTechScroll()) {
      ftl.fromTo('.scroll-hint', { opacity: 0 }, { opacity: 0.85, duration: 0.4, ease: 'power2.out' }, T.listDelay);
    }

    return ftl;
  }

  private panel() {
    return gsap.timeline()
      .fromTo('.panel', { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.85, ease: 'power2.inOut' })
      .from('.panel .p', { y: -16, autoAlpha: 0, duration: 0.45, stagger: 0.09 }, 0.15)
      .from('.bar', { scaleY: 0, transformOrigin: '50% 100%', duration: 0.45, stagger: 0.03 }, 0.45);
  }

}