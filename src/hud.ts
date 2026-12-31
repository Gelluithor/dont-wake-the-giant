import { LOOT, NOISE } from "../shared/config.ts";
import { loadOf } from "../shared/rules.ts";
import type { World } from "../shared/rules.ts";

const $ = (id: string) => document.getElementById(id)!;
const put = (el: HTMLElement, html: string) => { if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };

export class Hud {
  private noteT = 0; private shoutT = 0; private lid = 0;

  update(w: World, me: string, dt: number, target: { id: number; ok: boolean } | null) {
    const s = Math.ceil(w.left);
    $("clock").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    $("clock").classList.toggle("late", s <= 20);
    $("coins").textContent = String(w.earned);
    const k = w.noise / NOISE.max;
    const fill = $("fill");
    fill.style.transform = `scaleX(${k})`;
    fill.style.background = k > 0.8 ? "#ff5a3c" : k > 0.5 ? "#ffb84d" : "#7fd07a";
    const want = w.eye === "open" ? 1 : w.eye === "warn" ? 0.35 : w.eye === "closing" ? 0 : Math.max(0, k - 0.6) * 0.5;
    this.lid += (want - this.lid) * Math.min(1, dt * 18);
    const h = this.lid * 17;
    $("lidShape").setAttribute("d", `M3 22 Q32 ${22 - h * 2} 61 22 Q32 ${26 + h * 1.5} 3 22Z`);
    for (const id of ["iris", "pupil"]) $(id).style.opacity = String(Math.min(1, this.lid * 2.5));
    $("vignette").className = w.eye === "warn" ? "warn" : w.eye === "open" ? "open" : "";

    const load = loadOf(w, me);
    put($("bag"), load.items.length
      ? `${load.items.length === 1 ? LOOT[load.items[0].type].name : `${load.items.length} items`} · worth ${Math.round(load.value * load.mult)}${load.mult > 1 ? `<b>x${+load.mult.toFixed(2)}</b>` : ""}`
      : "");
    if (target) {
      const l = w.loot[target.id], d = LOOT[l.type];
      const p = d.pry ? Math.round((l.pry / d.pry) * 100) : 0;
      put($("prompt"), target.ok
        ? `<kbd>E</kbd>${d.pry ? "Hold to pry off the" : "Steal the"} ${d.name}${d.pry ? `<div class="pry"><i style="width:${p}%"></i></div>` : ""}`
        : `Your hands are full`);
    } else put($("prompt"), "");

    if (this.noteT > 0 && (this.noteT -= dt) <= 0) $("note").classList.remove("on");
    if (this.shoutT > 0 && (this.shoutT -= dt) <= 0) $("shout").className = "";
  }
  shout(text: string, cls: string, secs: number) {
    const e = $("shout"); e.className = ""; void e.offsetWidth; e.textContent = text; e.className = `on ${cls}`; this.shoutT = secs;
  }
  note(text: string, secs = 2.6) { $("note").textContent = text; $("note").classList.add("on"); this.noteT = secs; }
  hideHelp() { $("help").style.display = "none"; }
  results(w: World | null, again: () => void) {
    const r = $("results"); r.hidden = !w;
    if (!w) return;
    r.innerHTML = `<div class="card"><h2>${w.earned ? "Not a bad night" : "Empty pockets"}</h2><div class="big">${w.earned}</div>
      <div>${w.sold} ${w.sold === 1 ? "thing" : "things"} stolen · he woke up ${w.wakes} ${w.wakes === 1 ? "time" : "times"}</div><button id="again">Go again (Enter)</button></div>`;
    $("again").onclick = again;
  }
}
