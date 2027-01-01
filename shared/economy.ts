// Coins, upgrades and milestones. Prices and pay follow one formula for all six giants.
export type Tier = "A" | "B" | "C" | "D" | "E";
export type Levels = Record<string, number>;

export const ECONOMY = {
  basePrice: 15,
  pricePerGiant: 60,
  tier: { A: 1, B: 1.6, C: 2.5, D: 4, E: 6 } as Record<Tier, number>,
  growth: 1.2,
  maxLevel: 20,
  milestones: [5, 10, 15, 20],
  /** An ordinary three-minute round with no upgrades. */
  firstRound: 40,
  lootPerGiant: 5,
  /** A and B: added to the pay per level, from the upgrade's own base. */
  payPerLevel: 0.1,
  /** What a night brings with the gear a player has by then, against the very first one: at the start, middle and crown of each giant. Measured with tools/progress.ts, careful and careless thief averaged. */
  measured: [[1, 1.25, 1.7], [1.3, 1.8, 1.85], [2.2, 2.3, 2.3], [2.1, 2.15, 2.15], [2.3, 2.5, 2.55], [2.4, 2.45, 2.5]],
  /** Bodies and hands have their limits, prices do not: what the later giants pay on top, so that progress keeps its pace. */
  richer: [1, 1.32, 1.41, 2.31, 2.96, 7.23],
  /** Levels (of 100) a giant takes before his crown can be lifted. */
  crownLevels: 60,
  /** The short first round always affords the first upgrade. */
  firstRoundMinimum: 15,
  /** Rats at work while you are away: this share of a round each hour, for at most so many hours. */
  offlinePerHour: 0.08,
  offlineHours: 8,
};

export interface Upgrade {
  id: string;
  giant: number;
  tier: Tier;
  name: string;
  /** What one level does, in the shop. */
  each: string;
  milestones: [string, string, string, string];
}
const u = (giant: number, tier: Tier, id: string, name: string, each: string, ...m: [string, string, string, string]): Upgrade =>
  ({ id, giant, tier, name, each, milestones: m });

export const UPGRADES: Upgrade[] = [
  u(1, "A", "fence", "Better Fence", "+10% coins", "A string of lanterns", "A market stall", "A treasure heap", "A golden front door"),
  u(1, "B", "bag", "Bigger Bag", "+10% coins", "Loot weighs 15% less", "Crumbs hop into your bag", "Loot weighs 30% less", "Buttons and coins hop in too"),
  u(1, "C", "boots", "Soft Boots", "Quieter steps", "Soft landings", "Silent jumps", "Bunny slippers", "Falls make no noise at all"),
  u(1, "D", "feet", "Quick Feet", "Faster on foot", "A burst when you set off", "Red racing socks", "Dust behind your heels", "Winged heels: higher jumps"),
  u(1, "E", "gloves", "Climbing Gloves", "Faster climbing", "Leap further off walls", "Spiked gloves: quieter climbing", "Longer reach", "Glowing gloves: quieter still"),

  u(2, "A", "cloth", "Shiny Cloth", "+10% coins", "Loot sparkles brighter", "Golden loot shines through anything", "A polished bag", "A golden scarf"),
  u(2, "B", "pocket", "Lucky Pocket", "+10% coins", "A golden crumb every night", "A clover on your hood", "Make that a golden button", "Make that a golden coin"),
  u(2, "C", "padding", "Loot Padding", "Loot rattles less", "Silent pickups", "Heavy loot is quieter", "A quilted vest", "Keep your best piece when blown away"),
  u(2, "D", "arms", "Strong Arms", "Loot slows you less", "Striped sleeves", "Heavy loot slows you less", "Impressive biceps", "Carry two heavy things at once"),
  u(2, "E", "double", "Double Jump", "Jump again in the air, higher each level", "Puffs of cloud", "Silent air jumps", "Better steering in the air", "Triple jump"),

  u(3, "A", "rats", "Rat Helpers", "+10% coins, and a little while you are away", "A second rat", "A third rat", "A fourth rat", "A fifth rat, in gold"),
  u(3, "B", "nerves", "Steady Nerves", "+10% coins", "0.1 s longer to freeze", "A calm blue glow", "0.2 s longer to freeze", "Noise fades faster when nobody moves"),
  u(3, "C", "lullaby", "Lullaby", "Noise fades faster", "He settles deeper after waking", "A music box on your belt", "He settles deeper still", "His eye shuts half a second sooner"),
  u(3, "D", "hook", "Grappling Hook", "Longer rope, shorter wait", "Silent hook", "A golden hook", "Two shots in a row", "A very long rope"),
  u(3, "E", "crowbar", "Crowbar", "Faster prying", "Quieter prying", "A red crowbar on your back", "Much quieter prying", "The last bit pops off by itself"),

  u(4, "A", "appraiser", "Appraiser", "+10% coins", "See what loot is worth", "The best loot is marked", "A monocle", "Heavy loot counts as two for the multiplier"),
  u(4, "B", "cart", "Rat Cart", "+10% coins, and a cart by his hand that buys loot", "The cart pays 80%", "The cart pays 90%", "The cart pays in full", "A second cart on his other side"),
  u(4, "C", "glider", "Napkin Glider", "Hold jump to glide, slower each level", "Better steering", "A patterned napkin", "Feather-light landings", "An updraft when you open it"),
  u(4, "D", "sheep", "Decoy Sheep", "He looks at the sheep first. Ready sooner each level", "A bell: the sheep stays longer", "A bow tie", "Two sheep a go", "A golden sheep: safe the whole time"),
  u(4, "E", "return", "Quick Return", "Back sooner after being blown away", "A hay bale at home", "Come back running", "A spring in the doorstep", "Back in a second"),

  u(5, "A", "collector", "Collector", "+10% coins", "Curios glow", "Curios are marked", "Two curios a night", "Golden shelves"),
  u(5, "B", "market", "Black Market", "+10% coins", "A wanted piece each night pays double", "A shady awning", "A neon sign", "Two wanted pieces"),
  u(5, "C", "throw", "Loot Throw", "Throw loot further", "Throw the whole bag", "Silent landings", "Friends catch it", "Good throws home in on the burrow"),
  u(5, "D", "lift", "Team Lift", "Heavy loot is easier, alone or together", "A rat lends a hand", "Help from further away", "A second rat under the load", "Alone is as good as two"),
  u(5, "E", "warning", "Early Warning", "He takes longer to open his eye", "A bell on the burrow", "See when he is about to stir", "See how long the eye stays open", "Warnings never get very short"),

  u(6, "A", "touch", "Golden Touch", "+10% coins", "Golden gloves", "A trail of gold dust", "A golden hood", "A golden thief"),
  u(6, "B", "king", "Rat King", "+10% coins", "The Rat King moves in", "Rats in capes", "A throne", "Every rat wears a crown"),
  u(6, "C", "powder", "Sleep Powder", "Hushes the noise, ready sooner each level", "Stops his tricks for a while", "Purple clouds", "Two pinches a go", "Works even while he is waking"),
  u(6, "D", "chance", "Second Chance", "One mistake a night is forgiven, and you stay safe longer", "A lucky feather", "Two mistakes", "A golden feather", "Three mistakes"),
  u(6, "E", "cloak", "Shadow Cloak", "Creep a little under the open eye", "A dark cape", "Sneak freely in the half-open eye's light", "Stars on the cape", "Sneak faster"),
];
export const UPGRADE = Object.fromEntries(UPGRADES.map((x) => [x.id, x])) as Record<string, Upgrade>;

export const levelOf = (l: Levels, id: string) => Math.max(0, Math.min(ECONOMY.maxLevel, Math.floor(l[id] ?? 0) || 0));
export const has = (l: Levels, id: string, milestone: number) => levelOf(l, id) >= milestone;
export const price = (x: Upgrade, level: number) =>
  Math.round(ECONOMY.basePrice * ECONOMY.pricePerGiant ** (x.giant - 1) * ECONOMY.tier[x.tier] * ECONOMY.growth ** level);

/** What the next `want` levels cost together; "max" is as many as the coins allow (at least one is quoted). */
export function quote(x: Upgrade, level: number, coins: number, want: number | "max") {
  const room = ECONOMY.maxLevel - level;
  let count = 0, cost = 0;
  const limit = want === "max" ? room : Math.min(want, room);
  while (count < limit) {
    const next = price(x, level + count);
    if (want === "max" && count > 0 && cost + next > coins) break;
    cost += next; count++;
  }
  return { count, cost, ok: count > 0 && cost <= coins };
}

/** What a sale is multiplied by. */
export const payFactor = (l: Levels) =>
  UPGRADES.reduce((m, x) => x.tier === "A" || x.tier === "B" ? m * (1 + ECONOMY.payPerLevel * levelOf(l, x.id)) : m, 1);
/** From loot value to a player's own coins: their upgrades and their furthest giant (1-6). */
export const coinsFor = (l: Levels, giant: number) => payFactor(l) * ECONOMY.richer[giant - 1] * ECONOMY.lootPerGiant ** (giant - 1);
export const giantLevels = (l: Levels, giant: number) =>
  UPGRADES.reduce((s, x) => s + (x.giant === giant ? levelOf(l, x.id) : 0), 0);

export function short(n: number): string {
  if (n < 1000) return String(Math.floor(n));
  const units = ["K", "M", "B", "T", "Qa", "Qi"];
  let i = -1;
  while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  const s = n < 100 ? (Math.floor(n * 10 + 1e-6) / 10).toFixed(1).replace(/\.0$/, "") : String(Math.floor(n));
  return s + units[i];
}
