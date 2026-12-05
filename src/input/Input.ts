// Input: one abstraction over keyboard, mouse and pointer lock. Exposes state ("is
// move-forward held", "look delta since last frame") and reports discrete presses.
// Touch controls and the controller feed the same state through `setHeld`, `setMove` and
// `press`; the controller's look comes in as a rotation through `addTurn`.
import { HOTBAR_SLOTS } from '../game/config';

export type HeldAction =
  'forward' | 'back' | 'left' | 'right' | 'jump' | 'sprint' | 'descend' | 'break' | 'place';

export type PressAction =
  | { type: 'toggleFly' }
  | { type: 'toggleDebug' }
  | { type: 'menu' }
  | { type: 'inventory' }
  /** Map 1a: the Map tab (pad Select) and the circle's zoom (pad D-pad up). */
  | { type: 'map' }
  | { type: 'radarZoom' }
  | { type: 'break' }
  | { type: 'place' }
  | { type: 'selectSlot'; slot: number }
  | { type: 'cycleSlot'; direction: 1 | -1 };

export const KEY_HELD: Readonly<Record<string, HeldAction>> = {
  KeyW: 'forward',
  KeyS: 'back',
  KeyA: 'left',
  KeyD: 'right',
  Space: 'jump',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  KeyC: 'descend',
};

const MOUSE_HELD: Record<number, 'break' | 'place'> = { 0: 'break', 2: 'place' };

/** Input that a script holds instead of the player (the performance test). */
export interface ScriptedInput {
  forward: number;
  strafe: number;
  jump: boolean;
  sprint: boolean;
  descend: boolean;
}

export interface InputOptions {
  /** Element that receives mouse buttons and owns the pointer lock. */
  element: HTMLElement;
  /** Input is ignored while this returns false (e.g. the pause screen is open). */
  isActive: () => boolean;
  onPress: (action: PressAction) => void;
}

export class Input {
  private readonly held = new Set<HeldAction>();
  private lookX = 0;
  private lookY = 0;
  /** Rotation in radians from the controller since the last frame. */
  private turnYaw = 0;
  private turnPitch = 0;
  private analogForward = 0;
  private analogStrafe = 0;
  private mouseEnabled = true;
  /** While a script is set, it alone is the input: keys, mouse and fingers are ignored. */
  private script: ScriptedInput | null = null;
  private readonly element: HTMLElement;
  private readonly sourceActive: () => boolean;
  private readonly onPress: (action: PressAction) => void;

  constructor(options: InputOptions) {
    this.element = options.element;
    this.sourceActive = options.isActive;
    this.onPress = options.onPress;

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => this.reset());
    this.element.addEventListener('mousedown', (e) => this.onMouseDown(e));
    window.addEventListener('mouseup', (e) => this.onMouseUp(e));
    // Right click places blocks; the browser menu would get in the way.
    this.element.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => this.onMouseMove(e));
    this.element.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
  }

  /** Whether keys, mouse and fingers count right now. */
  private isActive(): boolean {
    return this.script === null && this.sourceActive();
  }

  /**
   * Hands the input to a script, or back to the player with null. What was held before
   * is forgotten either way.
   */
  setScript(script: ScriptedInput | null): void {
    if (this.script === null || script === null) this.reset();
    this.script = script;
  }

  isHeld(action: HeldAction): boolean {
    const script = this.script;
    if (script) {
      if (action === 'jump') return script.jump;
      if (action === 'sprint') return script.sprint;
      return action === 'descend' && script.descend;
    }
    return this.held.has(action);
  }

  /** Sets or clears a held action from another source (touch buttons, the stick). */
  setHeld(action: HeldAction, held: boolean): void {
    if (!held) this.held.delete(action);
    else if (this.isActive()) this.held.add(action);
  }

  /** Analog movement from the touch stick, each axis in [-1, 1]. */
  setMove(forward: number, strafe: number): void {
    const active = this.isActive();
    this.analogForward = active ? forward : 0;
    this.analogStrafe = active ? strafe : 0;
  }

  /** Reports a discrete press from another source (touch buttons). */
  press(action: PressAction): void {
    if (this.isActive()) this.onPress(action);
  }

  /** Movement axes in [-1, 1]: keys and the analog stick combined. */
  moveAxes(): { forward: number; strafe: number } {
    if (this.script) return { forward: this.script.forward, strafe: this.script.strafe };
    const keysForward = (this.held.has('forward') ? 1 : 0) - (this.held.has('back') ? 1 : 0);
    const keysStrafe = (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0);
    return {
      forward: Math.max(-1, Math.min(1, keysForward + this.analogForward)),
      strafe: Math.max(-1, Math.min(1, keysStrafe + this.analogStrafe)),
    };
  }

  /** In touch mode the mouse buttons are ignored; fingers act through the touch source. */
  setMouseEnabled(enabled: boolean): void {
    this.mouseEnabled = enabled;
  }

  /** Forgets all held keys and pending look movement (used when the game pauses). */
  reset(): void {
    this.held.clear();
    this.analogForward = 0;
    this.analogStrafe = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.turnYaw = 0;
    this.turnPitch = 0;
  }

  /** Adds a rotation in radians (the controller's right stick), applied with the next frame. */
  addTurn(yaw: number, pitch: number): void {
    if (!this.isActive()) return;
    this.turnYaw += yaw;
    this.turnPitch += pitch;
  }

  /** Returns the rotation accumulated by `addTurn` since the last call and clears it. */
  consumeTurn(): { yaw: number; pitch: number } {
    const turn = { yaw: this.turnYaw, pitch: this.turnPitch };
    this.turnYaw = 0;
    this.turnPitch = 0;
    return turn;
  }

  /** Adds a look delta in pixels, as if the mouse had moved. */
  addLook(dx: number, dy: number): void {
    this.lookX += dx;
    this.lookY += dy;
  }

  /** Returns the look delta accumulated since the last call and clears it. */
  consumeLook(): { dx: number; dy: number } {
    const delta = { dx: this.lookX, dy: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return delta;
  }

  get pointerLocked(): boolean {
    return document.pointerLockElement === this.element;
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.isActive()) return;
    // F3 would open the browser's search bar, Space would scroll.
    if (e.code === 'F3' || e.code === 'Space') e.preventDefault();
    const heldAction = KEY_HELD[e.code];
    if (heldAction) {
      this.held.add(heldAction);
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyF') this.onPress({ type: 'toggleFly' });
    else if (e.code === 'F3') this.onPress({ type: 'toggleDebug' });
    else if (/^Digit[1-9]$/.test(e.code)) {
      const slot = Number(e.code.slice(5));
      if (slot <= HOTBAR_SLOTS) this.onPress({ type: 'selectSlot', slot });
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    const heldAction = KEY_HELD[e.code];
    if (heldAction) this.held.delete(heldAction);
  }

  private onMouseDown(e: MouseEvent): void {
    if (!this.isActive() || !this.mouseEnabled) return;
    const action = MOUSE_HELD[e.button];
    if (!action) return;
    e.preventDefault();
    this.held.add(action);
    this.onPress({ type: action });
  }

  private onMouseUp(e: MouseEvent): void {
    const action = MOUSE_HELD[e.button];
    if (action) this.held.delete(action);
  }

  private onMouseMove(e: MouseEvent): void {
    if (!this.isActive() || !this.pointerLocked) return;
    this.lookX += e.movementX;
    this.lookY += e.movementY;
  }

  private onWheel(e: WheelEvent): void {
    if (!this.isActive() || e.deltaY === 0) return;
    e.preventDefault();
    this.onPress({ type: 'cycleSlot', direction: e.deltaY > 0 ? 1 : -1 });
  }
}
