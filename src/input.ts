// Keys, mouse and touch end up as the same few wishes.
const typing = (e: Event) => e.target instanceof HTMLInputElement && e.target.type !== "range" && e.target.type !== "checkbox";
const PADS: Record<string, string> = { jump: "Space", grab: "KeyE", hook: "KeyQ", throw: "KeyR", sheep: "KeyF", powder: "KeyG" };
export class Input {
  private keys = new Set<string>(); private pressed = new Set<string>();
  dx = 0; dy = 0;
  /** Keys drive the game only while it is on; in menus the page keeps them. */
  active = false;
  onTouch: () => void = () => {};
  private sx = 0; private sy = 0; private tSneak = false; private tRun = false;
  private el: HTMLElement;

  constructor(el: HTMLElement) {
    this.el = el;
    addEventListener("keydown", (e) => {
      this.onTouch();
      if (typing(e)) return;
      if (this.active && ["Space", "ControlLeft", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter"].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => this.release());
    addEventListener("pointerdown", () => this.onTouch());
    // Looking around works with a locked mouse, or by dragging when the browser refuses the lock.
    addEventListener("mousemove", (e) => { if (this.locked || (this.active && e.buttons & 1 && e.target === el && !document.body.classList.contains("touch"))) { this.dx += e.movementX; this.dy += e.movementY; } });
    addEventListener("contextmenu", (e) => e.preventDefault());
    this.touch();
  }
  private touch() {
    const stick = document.getElementById("stick")!, knob = stick.firstElementChild as HTMLElement, pads = document.getElementById("pads")!;
    let move = -1, look = -1, ox = 0, oy = 0, lx = 0, ly = 0;
    const hint = () => { if (!document.body.classList.contains("touch")) { document.body.classList.add("touch"); document.getElementById("touch")!.hidden = !this.active; } };
    if (matchMedia("(pointer: coarse)").matches) hint();
    this.el.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch") return;
      hint(); if (!this.active) return;
      this.el.setPointerCapture(e.pointerId);
      if (e.clientX < innerWidth * 0.45 && move < 0) { move = e.pointerId; ox = e.clientX; oy = e.clientY; const r = stick.offsetWidth / 2; stick.style.left = `${ox - r}px`; stick.style.top = `${oy - r}px`; stick.style.bottom = "auto"; }
      else if (look < 0) { look = e.pointerId; lx = e.clientX; ly = e.clientY; }
    });
    this.el.addEventListener("pointermove", (e) => {
      if (e.pointerId === move) {
        const r = 52, x = (e.clientX - ox) / r, y = (e.clientY - oy) / r, l = Math.max(1, Math.hypot(x, y));
        this.sx = x / l; this.sy = -y / l; if (Math.hypot(this.sx, this.sy) < 0.18) this.sx = this.sy = 0;
        knob.style.transform = `translate(${(x / l) * 40}px, ${(y / l) * 40}px)`;
      } else if (e.pointerId === look) { this.dx += (e.clientX - lx) * 2.4; this.dy += (e.clientY - ly) * 2; lx = e.clientX; ly = e.clientY; }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === move) { move = -1; this.sx = this.sy = 0; knob.style.transform = ""; stick.style.cssText = ""; }
      if (e.pointerId === look) look = -1;
    };
    this.el.addEventListener("pointerup", end); this.el.addEventListener("pointercancel", end);
    // Buttons: sneak and run stay on, the rest lasts as long as the finger.
    pads.addEventListener("pointerdown", (e) => {
      const b = (e.target as HTMLElement).closest("button"); if (!b) return;
      e.preventDefault(); this.onTouch(); const k = b.dataset.k!;
      if (k === "sneak" || k === "run") { const on = k === "sneak" ? (this.tSneak = !this.tSneak) : (this.tRun = !this.tRun); if (on && k === "sneak") this.tRun = false; if (on && k === "run") this.tSneak = false; this.paintToggles(); return; }
      const c = PADS[k]; if (!c) return;
      b.setPointerCapture(e.pointerId); b.classList.add("on"); this.pressed.add(c); this.keys.add(c);
      const up = () => { this.keys.delete(c); b.classList.remove("on"); b.removeEventListener("pointerup", up); b.removeEventListener("pointercancel", up); b.removeEventListener("lostpointercapture", up); };
      b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("lostpointercapture", up);
    });
  }
  private paintToggles() { for (const [k, on] of [["sneak", this.tSneak], ["run", this.tRun]] as const) document.querySelector(`#pads [data-k=${k}]`)?.classList.toggle("on", on); }
  get locked() { return document.pointerLockElement === this.el; }
  async lock() {
    if (document.body.classList.contains("touch") || this.locked) return;
    try { await this.el.requestPointerLock(); } catch { /* the browser said no; dragging and the keys still work */ }
  }
  release() { this.keys.clear(); this.sx = this.sy = 0; }
  calm() { this.tRun = this.tSneak = false; this.paintToggles(); this.pressed.clear(); }
  down(...codes: string[]) { return codes.some((c) => this.keys.has(c)); }
  hit(...codes: string[]) { return codes.some((c) => this.pressed.has(c)); }
  endFrame() { this.pressed.clear(); this.dx = this.dy = 0; }

  get x() { return this.sx || +this.down("KeyD", "ArrowRight") - +this.down("KeyA", "ArrowLeft"); }
  get y() { return this.sy || +this.down("KeyW", "ArrowUp") - +this.down("KeyS", "ArrowDown"); }
  get run() { return this.tRun || this.down("ShiftLeft", "ShiftRight"); }
  get sneak() { return this.tSneak || this.down("KeyC", "ControlLeft", "ControlRight"); }
}
