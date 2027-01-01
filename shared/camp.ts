// What the crew builds on a giant, by levels of his gear. It stays there every night.
export interface Build { at: number; name: string; text: string; from: [number, number]; to: [number, number]; secs: number }
export const CAMP: Build[] = [
  { at: 5, name: "Bouncy mushroom", text: "Jump on it: straight up to his belly.", from: [19.4, 14], to: [3.5, 1], secs: 1.5 },
  { at: 15, name: "Kite", text: "Hang on: from his belly to the burrow.", from: [-1, 8.6], to: [17.6, 26.4], secs: 1.9 },
  { at: 30, name: "Burrow cannon", text: "Climb in: out in front of his beard.", from: [14.6, 30.4], to: [1.5, -10.5], secs: 2.2 },
  { at: 45, name: "Feather balloon", text: "From his shoulder all the way home.", from: [11.5, -15], to: [17.8, 27], secs: 2.8 },
];
export const builtBy = (giantGear: number) => CAMP.filter((b) => giantGear >= b.at).length;
