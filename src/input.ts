export class Input {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  dx = 0;
  dy = 0;
  /** Set once the player has done anything, so sound may start. */
  touched = false;
  onTouch: () => void = () => {};

  private el: HTMLElement;

  constructor(el: HTMLElement) {
    this.el = el;
    addEventListener("keydown", (e) => {
      if (["Space", "ControlLeft", "Tab"].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
      this.touch();
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => this.release());
    addEventListener("mousemove", (e) => {
      if (this.locked) { this.dx += e.movementX; this.dy += e.movementY; }
    });
  }
  private touch() { this.touched = true; this.onTouch(); }
  get locked() { return document.pointerLockElement === this.el; }
  async lock() {
    this.touch();
    try { await this.el.requestPointerLock(); } catch { /* the browser said no; the keys still work */ }
  }
  release() { this.keys.clear(); }
  down(...codes: string[]) { return codes.some((c) => this.keys.has(c)); }
  hit(...codes: string[]) { return codes.some((c) => this.pressed.has(c)); }
  endFrame() { this.pressed.clear(); this.dx = this.dy = 0; }

  get x() { return +this.down("KeyD", "ArrowRight") - +this.down("KeyA", "ArrowLeft"); }
  get y() { return +this.down("KeyW", "ArrowUp") - +this.down("KeyS", "ArrowDown"); }
  get run() { return this.down("ShiftLeft", "ShiftRight"); }
  get sneak() { return this.down("KeyC", "ControlLeft", "ControlRight"); }
}
