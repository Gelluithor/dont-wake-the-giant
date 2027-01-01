// Who the six giants are. Bodies are built in src/body.ts, rules for the quirks live in rules.ts.
export type Quirk = "snore" | "sneeze" | "roll" | "walk" | "dog" | "peek";
export interface GiantInfo {
  name: string;
  quirk: Quirk;
  /** Shown once when a round with him starts. */
  tip: string;
}
export const GIANTS: GiantInfo[] = [
  { name: "Old Bumble", quirk: "snore", tip: "He only snores. Get used to it." },
  { name: "Sniffles", quirk: "sneeze", tip: "He sneezes. Stand still and hold on!" },
  { name: "Rolling Ron", quirk: "roll", tip: "He rolls over. Get off the steep side." },
  { name: "Strider", quirk: "walk", tip: "He sleepwalks lying down. Stay off his legs." },
  { name: "Lord Barkley", quirk: "dog", tip: "His dog hears footsteps. Sneak past or climb." },
  { name: "King Squint", quirk: "peek", tip: "One eye stays half open. Don't move in its light." },
];
