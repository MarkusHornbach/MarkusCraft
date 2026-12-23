// The hearts and the breath bar (Phase 9 part B1): part of the HUD, drawn by code.
import { HEALTH_MAX } from '../game/config';
import {
  HEARTS,
  QUARTERS_PER_HEART,
  HEART_BOX,
  HEART_CURVES,
  HEART_START,
  fillEdge,
  heartQuarters,
} from '../health/heartFill';
import { setText } from './activate';
import { type Shown, raw } from '../text/text';

/** CSS size of one heart; the canvas has twice the pixels for sharp edges. */
const HEART_CSS = 16;
const SCALE = 2;
/** Health at or below this pulses and shows its number in the warning colour. */
const LOW_HEALTH = 4;
/** Breath is drawn in steps of this fraction, so the bar is written at most this often. */
const BREATH_STEP = 0.05;

/** The game's own palette for the hearts. */
const COLORS = {
  rim: '#3b0d12',
  empty: '#2b2f3a',
  emptyRim: '#151821',
  fill: '#e0384a',
  shade: '#a8222f',
  spot: '#ffd2d6',
};

/** The heart outline (`HEART_CURVES`), in a box of `s` pixels. */
function heartPath(ctx: CanvasRenderingContext2D, s: number): void {
  const m = s / HEART_BOX;
  ctx.beginPath();
  ctx.moveTo(HEART_START.x * m, HEART_START.y * m);
  for (const c of HEART_CURVES) {
    ctx.bezierCurveTo(c.c1x * m, c.c1y * m, c.c2x * m, c.c2y * m, c.x * m, c.y * m);
  }
  ctx.closePath();
}

/**
 * Draws a heart with `quarters` (0–4) filled from its left edge, in four vertical strips of
 * equal area (Polish 3): the row drains right to left, inside a heart as well.
 */
export function drawHeart(canvas: HTMLCanvasElement, quarters: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width;
  ctx.clearRect(0, 0, s, s);
  heartPath(ctx, s);
  ctx.fillStyle = COLORS.empty;
  ctx.fill();
  if (quarters > 0) {
    ctx.save();
    heartPath(ctx, s);
    ctx.clip();
    const gradient = ctx.createLinearGradient(0, 0, 0, s);
    gradient.addColorStop(0.35, COLORS.fill);
    gradient.addColorStop(1, COLORS.shade);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, (fillEdge(quarters) / HEART_BOX) * s, s);
    ctx.restore();
    // The light spot sits on the left lobe, inside the first strip.
    ctx.fillStyle = COLORS.spot;
    ctx.beginPath();
    ctx.ellipse(s * 0.24, s * 0.27, s * 0.08, s * 0.06, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  heartPath(ctx, s);
  ctx.lineWidth = s / 14;
  ctx.strokeStyle = quarters > 0 ? COLORS.rim : COLORS.emptyRim;
  ctx.stroke();
}

/** What the change label above the hearts says: a loss (red) or a food heal (green). */
export type HealthChangeKind = 'loss' | 'heal';

export class HealthBar {
  readonly element: HTMLElement;
  private readonly row: HTMLElement;
  private readonly hearts: HTMLCanvasElement[] = [];
  /** Quarters each heart shows now, so only changed hearts are drawn. */
  private readonly quarters: number[] = [];
  private readonly count: HTMLElement;
  private readonly change: HTMLElement;
  private readonly breath: HTMLElement;
  private readonly breathFill: HTMLElement;
  private shownHealth = -1;
  private shownMax = 0;
  /** The change label shown now (text and kind), or null while hidden. */
  private shownChange: { text: Shown; kind: HealthChangeKind } | null = null;
  /** The breath step shown (0–20), or -1 while hidden. */
  private shownBreath = -2;
  private shownVisible: boolean | null = null;

  constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'health';
    this.row = document.createElement('div');
    this.row.className = 'health-hearts';
    this.row.setAttribute('aria-hidden', 'true');
    // Polish 3: "14 / 20" beside the hearts, inside their panel; a fixed width.
    this.count = document.createElement('span');
    this.count.className = 'health-count';
    this.row.appendChild(this.count);
    this.setMax(HEALTH_MAX);
    this.change = document.createElement('div');
    this.change.className = 'health-change';
    this.change.setAttribute('aria-hidden', 'true');
    this.breath = document.createElement('div');
    this.breath.className = 'health-breath';
    this.breathFill = document.createElement('div');
    this.breathFill.className = 'health-breath-fill';
    this.breath.appendChild(this.breathFill);
    this.element.append(this.row, this.breath, this.change);
    this.row.addEventListener('animationend', () => this.row.classList.remove('shake'));
    parent.appendChild(this.element);
  }

  /** Shows the row (Adventure with health on, playing) or hides it. */
  setVisible(visible: boolean): void {
    if (visible === this.shownVisible) return;
    this.shownVisible = visible;
    this.element.classList.toggle('visible', visible);
  }

  /**
   * As many hearts as full health needs (Trial 1c: a story may count it by level): four points
   * each, the last one for the rest. More than five need more room (the class `wide`).
   */
  private setMax(max: number): void {
    this.shownMax = max;
    this.shownHealth = -1;
    const count = Math.ceil(max / QUARTERS_PER_HEART);
    while (this.hearts.length > count) {
      this.hearts.pop()?.remove();
      this.quarters.pop();
    }
    while (this.hearts.length < count) {
      const canvas = document.createElement('canvas');
      canvas.width = HEART_CSS * SCALE;
      canvas.height = HEART_CSS * SCALE;
      canvas.className = 'health-heart';
      this.row.insertBefore(canvas, this.count);
      this.hearts.push(canvas);
      this.quarters.push(-1);
    }
    this.element.classList.toggle('wide', count > HEARTS);
  }

  /** Points 0 to `max` (full health); only hearts whose quarters change are drawn again. */
  setHealth(points: number, max: number = HEALTH_MAX): void {
    if (max !== this.shownMax) this.setMax(max);
    if (points === this.shownHealth) return;
    this.shownHealth = points;
    for (let i = 0; i < this.hearts.length; i++) {
      const q = heartQuarters(points, i);
      if (q === this.quarters[i]) continue;
      this.quarters[i] = q;
      drawHeart(this.hearts[i], q);
    }
    this.row.dataset.health = String(points);
    setText(this.count, raw(`${points} / ${max}`));
    this.row.classList.toggle('low', points <= LOW_HEALTH);
  }

  /** The change label: "-5" (red) or "+6" (green); a new one restarts its rise and fade. */
  showChange(text: Shown, kind: HealthChangeKind): void {
    this.shownChange = { text, kind };
    setText(this.change, text);
    this.change.className = `health-change visible ${kind}`;
    // Reading the layout restarts the animation when a change follows a change.
    void this.change.offsetWidth;
    this.change.classList.add('rise');
  }

  /** Hides the change label (its time is over, or the hearts hide). */
  hideChange(): void {
    if (!this.shownChange) return;
    this.shownChange = null;
    this.change.className = 'health-change';
  }

  /** The change label shown now (test API). */
  get changeShown(): { text: string; kind: HealthChangeKind } | null {
    return this.shownChange ? { ...this.shownChange } : null;
  }

  /** Breath 0–1, or null to hide the bar (head dry and breath full). */
  setBreath(fraction: number | null): void {
    const step = fraction === null ? -1 : Math.round(fraction / BREATH_STEP);
    if (step === this.shownBreath) return;
    this.shownBreath = step;
    this.breath.classList.toggle('visible', step >= 0);
    if (step < 0) return;
    this.breathFill.style.width = `${step * BREATH_STEP * 100}%`;
    this.breath.classList.toggle('warning', step * BREATH_STEP <= 0.25);
  }

  /** The row shakes once (a hit). */
  shake(): void {
    this.row.classList.remove('shake');
    // Reading the layout restarts the animation when a hit follows a hit.
    void this.row.offsetWidth;
    this.row.classList.add('shake');
  }
}
