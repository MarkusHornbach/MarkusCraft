// The hearts and the breath bar (Phase 9 part B1): part of the HUD, drawn by code.
import { HEALTH_MAX } from '../game/config';

const HEARTS = 5;
const POINTS_PER_HEART = HEALTH_MAX / HEARTS;
/** CSS size of one heart; the canvas has twice the pixels for sharp edges. */
const HEART_CSS = 16;
const SCALE = 2;
/** Health at or below this pulses (a warning). */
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

/** The heart outline, in a box of `s` pixels. */
function heartPath(ctx: CanvasRenderingContext2D, s: number): void {
  const m = s / 16;
  ctx.beginPath();
  ctx.moveTo(8 * m, 14.5 * m);
  ctx.bezierCurveTo(2 * m, 10.5 * m, 0.8 * m, 7.5 * m, 1.2 * m, 4.8 * m);
  ctx.bezierCurveTo(1.6 * m, 2 * m, 5.6 * m, 0.8 * m, 8 * m, 4 * m);
  ctx.bezierCurveTo(10.4 * m, 0.8 * m, 14.4 * m, 2 * m, 14.8 * m, 4.8 * m);
  ctx.bezierCurveTo(15.2 * m, 7.5 * m, 14 * m, 10.5 * m, 8 * m, 14.5 * m);
  ctx.closePath();
}

/** Draws a heart with `quarters` (0–4) filled clockwise from the top. */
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
    // A pie wedge from the top, clockwise; four quarters fill the whole heart.
    const c = s / 2;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, s, -Math.PI / 2, -Math.PI / 2 + (quarters / 4) * Math.PI * 2);
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, 0, 0, s);
    gradient.addColorStop(0.35, COLORS.fill);
    gradient.addColorStop(1, COLORS.shade);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.restore();
    if (quarters >= 1) {
      // The light spot sits in the first quarter (top right of the left lobe's edge).
      ctx.fillStyle = COLORS.spot;
      ctx.beginPath();
      ctx.ellipse(s * 0.66, s * 0.3, s * 0.08, s * 0.06, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  heartPath(ctx, s);
  ctx.lineWidth = s / 14;
  ctx.strokeStyle = quarters > 0 ? COLORS.rim : COLORS.emptyRim;
  ctx.stroke();
}

export class HealthBar {
  readonly element: HTMLElement;
  private readonly row: HTMLElement;
  private readonly hearts: HTMLCanvasElement[] = [];
  /** Quarters each heart shows now, so only changed hearts are drawn. */
  private readonly quarters: number[] = [];
  private readonly breath: HTMLElement;
  private readonly breathFill: HTMLElement;
  private shownHealth = -1;
  /** The breath step shown (0–20), or -1 while hidden. */
  private shownBreath = -2;
  private shownVisible: boolean | null = null;

  constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'health';
    this.row = document.createElement('div');
    this.row.className = 'health-hearts';
    this.row.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < HEARTS; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = HEART_CSS * SCALE;
      canvas.height = HEART_CSS * SCALE;
      canvas.className = 'health-heart';
      this.row.appendChild(canvas);
      this.hearts.push(canvas);
      this.quarters.push(-1);
    }
    this.breath = document.createElement('div');
    this.breath.className = 'health-breath';
    this.breathFill = document.createElement('div');
    this.breathFill.className = 'health-breath-fill';
    this.breath.appendChild(this.breathFill);
    this.element.append(this.row, this.breath);
    this.row.addEventListener('animationend', () => this.row.classList.remove('shake'));
    parent.appendChild(this.element);
  }

  /** Shows the row (Adventure with health on, playing) or hides it. */
  setVisible(visible: boolean): void {
    if (visible === this.shownVisible) return;
    this.shownVisible = visible;
    this.element.classList.toggle('visible', visible);
  }

  /** Points 0–`HEALTH_MAX`; only hearts whose quarters change are drawn again. */
  setHealth(points: number): void {
    if (points === this.shownHealth) return;
    this.shownHealth = points;
    for (let i = 0; i < HEARTS; i++) {
      const q = Math.max(0, Math.min(POINTS_PER_HEART, points - i * POINTS_PER_HEART));
      if (q === this.quarters[i]) continue;
      this.quarters[i] = q;
      drawHeart(this.hearts[i], q);
    }
    this.row.dataset.health = String(points);
    this.row.classList.toggle('low', points <= LOW_HEALTH);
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
