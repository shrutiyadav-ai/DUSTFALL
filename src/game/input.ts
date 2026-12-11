/**
 * Unified input: keyboard + mouse on desktop, virtual dual-stick on touch.
 * React's TouchControls write directly into `stickMove` / `stickAim`.
 */
export class Input {
  keys = new Set<string>();
  /** left stick (screen space, -1..1) */
  stickMove = { x: 0, y: 0 };
  /** right stick (screen space, -1..1) — magnitude > 0.25 means fire */
  stickAim = { x: 0, y: 0 };
  fireHeld = false;
  dashHeld = false;
  dashQueued = false;
  /** normalized device coords of the mouse */
  ndc = { x: 0, y: 0 };
  mouseAim = false;
  usingTouch = false;
  onPause: (() => void) | null = null;

  private el: HTMLElement | null = null;
  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.code;
    if (
      [
        "Space",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "Tab",
      ].includes(k)
    )
      e.preventDefault();
    if (k === "Escape" || k === "KeyP") {
      this.onPause?.();
      return;
    }
    this.keys.add(k);
    if (k === "ShiftLeft" || k === "ShiftRight") this.dashQueued = true;
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") this.dashHeld = false;
  };
  private onBlur = () => this.keys.clear();
  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const r = this.el?.getBoundingClientRect();
    if (!r) return;
    this.mouseAim = true;
    this.usingTouch = false;
    this.ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.ndc.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "touch") {
      this.usingTouch = true;
      return;
    }
    this.mouseAim = true;
    this.fireHeld = true;
  };
  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    this.fireHeld = false;
  };
  private onContext = (e: Event) => e.preventDefault();
  private onTouchStart = () => {
    this.usingTouch = true;
    this.mouseAim = false;
  };

  attach(el: HTMLElement) {
    this.el = el;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    el.addEventListener("pointermove", this.onPointerMove);
    el.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointerup", this.onPointerUp);
    el.addEventListener("contextmenu", this.onContext);
    el.addEventListener("touchstart", this.onTouchStart, { passive: true });
  }

  detach() {
    const el = this.el;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    el?.removeEventListener("pointermove", this.onPointerMove);
    el?.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointerup", this.onPointerUp);
    el?.removeEventListener("contextmenu", this.onContext);
    el?.removeEventListener("touchstart", this.onTouchStart);
    this.el = null;
    this.keys.clear();
    this.stickMove.x = this.stickMove.y = 0;
    this.stickAim.x = this.stickAim.y = 0;
    this.fireHeld = false;
    this.dashHeld = false;
    this.dashQueued = false;
  }

  consumeDash() {
    const v = this.dashQueued;
    this.dashQueued = false;
    return v;
  }

  /** movement axis in screen space, -1..1 */
  get moveAxis(): { x: number; y: number } {
    let x = this.stickMove.x;
    let y = this.stickMove.y;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y -= 1;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    return { x, y };
  }

  get firing(): boolean {
    if (this.stickAim.x || this.stickAim.y) {
      if (Math.hypot(this.stickAim.x, this.stickAim.y) > 0.28) return true;
    }
    return this.fireHeld || this.keys.has("Space");
  }
}
