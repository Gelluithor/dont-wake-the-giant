export interface Settings { volume: number; music: boolean; sensitivity: number; shake: boolean; calm: boolean }
const KEY = "dwtg.settings";
const defaults: Settings = { volume: 0.7, music: true, sensitivity: 1, shake: !matchMedia("(prefers-reduced-motion: reduce)").matches, calm: matchMedia("(prefers-reduced-motion: reduce)").matches };
export function loadSettings(): Settings {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { ...defaults }; }
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: settings last until reload */ }
}
