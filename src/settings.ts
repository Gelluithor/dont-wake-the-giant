export interface Settings { volume: number; sensitivity: number; shake: boolean }
const KEY = "dwtg.settings";
const defaults: Settings = { volume: 0.7, sensitivity: 1, shake: true };
export function loadSettings(): Settings {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { ...defaults }; }
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: settings last until reload */ }
}
