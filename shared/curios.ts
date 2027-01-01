// The collection: 40 pieces, by the giant who sleeps on them. The last one of each row is rarer.
export interface Curio { name: string; text: string; giant: number; shape: string; color: number }
const g = (giant: number, l: [string, string, string, number][]) => l.map(([name, text, shape, color]): Curio => ({ name, text, shape, color, giant }));
export const CURIOS: Curio[] = [
  ...g(1, [
    ["Lost Toothbrush", "Has clearly never been used.", "brush", 0x4fc3e8], ["Beard Comb", "Three teeth left. So has he.", "comb", 0xe0a35a],
    ["Snail Friend", "It has been up there for years.", "snail", 0xc98a5a], ["Tiny Ladder", "Somebody tried this before you.", "ladder", 0xa97142],
    ["Half a Biscuit", "The other half is in the beard.", "biscuit", 0xd99a4e], ["Dream Journal", "Every page says 'cheese'.", "book", 0x8a5fb0], ["Ship in a Bottle", "The ship is real.", "bottle", 0x6fc0a8]]),
  ...g(2, [
    ["Used Tissue", "You could sail a boat with it.", "cloth", 0xf3ecdf], ["Pepper Mill", "So that is why.", "mill", 0x8a4a32], ["Cough Drop", "The size of your head.", "gem", 0xe0435a],
    ["Scarecrow's Hat", "The scarecrow is still looking.", "hat", 0xc9a04a], ["Acorn", "From a very big oak.", "acorn", 0xa9703a], ["Tin Whistle", "He breathes through it in winter.", "flute", 0xb8c0c8], ["Golden Turnip", "First prize, Turnip Fair.", "turnip", 0xffc53d]]),
  ...g(3, [
    ["Marble", "There is a storm in it.", "ball", 0x4f8fe0], ["Squashed Trumpet", "He rolled over it. Twice.", "horn", 0xe0b04a], ["Juggling Pin", "One of eleven. Where are the rest?", "pin", 0xe0637f],
    ["Rubber Duck", "Flat on one side.", "duck", 0xffd23d], ["Red Nose", "It still honks.", "ball", 0xe0382c], ["Wind-up Mouse", "The rats are in love.", "mouse", 0x9aa0b0], ["Lion's Yawn", "Caught in a jar.", "bottle", 0xf0a03c]]),
  ...g(4, [
    ["Left Mitten", "The right one is on a mountain.", "mitten", 0xd24a55], ["Snow Globe", "You are in it. Wave!", "globe", 0x9fd4f0], ["Sleepwalker's Map", "All roads lead to the pantry.", "scroll", 0xe8d8ac],
    ["Frozen Yawn", "Do not thaw indoors.", "gem", 0xa8e4ff], ["Night Candle", "Burns only when nobody looks.", "candle", 0xf7f0e0], ["Counting Sheep No. 7", "The others are still jumping.", "sheep", 0xf4f4f8], ["Piece of the Moon", "He says he tripped on it.", "moon", 0xfff0c0]]),
  ...g(5, [
    ["Chewed Slipper", "Evidence.", "shoe", 0x8f5a3a], ["Dog Medal", "'Best Boy', eleven years running.", "medal", 0xffc53d], ["Squeaky Bone", "For emergencies.", "bone", 0xf3ead6],
    ["Silver Spoon", "He was born with it.", "spoon", 0xd0d6de], ["Portrait of a Ham", "Oil on canvas. And on ham.", "picture", 0xc05a5a], ["Ball of Regret", "Thrown once, never returned.", "ball", 0x7fbf4a]]),
  ...g(6, [
    ["Glass Eye", "It follows you around the room.", "eye", 0xe0402c], ["Royal Seal", "It balances a ball.", "medal", 0x8c1f3b], ["Chess Queen", "She is winning.", "pin", 0x3a2a4a],
    ["Key to Nothing", "Fits perfectly.", "key", 0xe0b04a], ["Jester's Bell", "Rings when you lie.", "bell", 0xf0c04a], ["A Very Small Giant", "He is asleep. Shhh.", "giant", 0xe0a080]]),
];
if (CURIOS.length !== 40) throw new Error(`curios: ${CURIOS.length}`);
