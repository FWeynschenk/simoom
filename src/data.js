// Balance lives here.
// Bubble sizes: r radius, H bounce height (bottom of the bubble), v speed over the ground
export const SIZE = [null, { r: 0.44, H: 2.7, v: 3.7 }, { r: 0.82, H: 4.3, v: 3.2 }, { r: 1.35, H: 6.2, v: 2.7 }, { r: 2.05, H: 8.2, v: 2.2 }, { r: 3, H: 9.2, v: 1.6 }];
export const G = 10;

export const KINDS = {
  amber: { name: 'Spice bubble', text: 'Splits in two until nothing is left.' },
  glass: { name: 'Glass bubble', text: 'The first hit only cracks its shell.' },
  storm: { name: 'Storm bubble', text: 'Turns towards you every time it lands.' },
  drift: { name: 'Drifter', text: 'Weighs nothing. Floats in straight lines.' },
};

export const ITEMS = {
  water: 'Water', shield: 'Shield. It hums, the worm hears it', thumper: 'Thumper', twin: 'Two lines at once', stay: 'Lines stay where they stick', needle: 'Needles',
};

// Bubbles: [kind, size, x, z], x and z as a part of the arena radius. You start at z = 0.6 looking to -z.
// w: later waves. worm: seconds of silence until it comes (0: it does not). rocks: [x, z, radius, height if tall]
const a = 'amber', g = 'glass', s = 'storm', d = 'drift';
const plate = [[0.05, 0.05, 2.3]], two = [[-0.45, -0.15, 2.2], [0.45, 0.25, 2.1]], three = [[-0.5, 0.2, 2], [0.5, 0.15, 2], [0, -0.5, 2.2]];
const gate = [[-0.42, -0.1, 1.2, 7], [0.42, -0.1, 1.2, 8], [0, 0.3, 2.1]], hall = [[-0.45, -0.35, 1.1, 9], [0.45, -0.35, 1.1, 7.5], [-0.45, 0.3, 1.1, 7], [0.45, 0.3, 1.1, 9.5], [0, 0, 2.2]], tooth = [[0, -0.12, 1.6, 10], [-0.5, 0.3, 2], [0.5, 0.3, 2]];
export const REGIONS = [
  { id: 'gold', name: 'Gold Shallows', wind: 0, levels: [
    { name: 'First blow', R: 13, o: [[a, 2, 0, -0.25]], rocks: [], worm: 0, par: 15 },
    { name: 'Two of them', R: 13, o: [[a, 2, -0.4, -0.3], [a, 2, 0.4, -0.3]], w: [[[a, 2, 0, -0.4]]], rocks: [], worm: 0, par: 25 },
    { name: 'A bigger breath', R: 14, o: [[a, 3, 0, -0.35]], w: [[[a, 3, 0, -0.45]]], rocks: plate, worm: 0, par: 32 },
    { name: 'Wormsign', R: 15, o: [[a, 3, 0.2, -0.45], [a, 2, -0.5, -0.2]], w: [[[a, 3, 0, -0.4]]], rocks: two, worm: 22, par: 42 },
    { name: 'The thumper', R: 15, o: [[a, 3, -0.4, -0.35], [a, 3, 0.4, -0.35]], w: [[[a, 3, 0, -0.45], [a, 2, 0.5, 0]]], rocks: two, worm: 36, par: 55 },
    { name: 'The mother', R: 16, boss: 'Mother bubble', o: [[a, 5, 0, -0.3, 4]], rocks: three, worm: 40, par: 85 },
  ] },
  { id: 'wall', name: 'The Shelter Wall', wind: 0, levels: [
    { name: 'Glass', R: 14, o: [[g, 2, 0, -0.3], [a, 2, 0.5, 0]], w: [[[g, 2, 0.4, -0.4], [g, 2, -0.4, -0.4]]], rocks: gate, worm: 40, par: 42 },
    { name: 'Echoes', R: 15, o: [[a, 4, 0, -0.4]], w: [[[a, 3, 0, -0.45]]], rocks: gate, worm: 38, par: 52 },
    { name: 'The tooth', R: 15, o: [[g, 3, 0.35, -0.45], [a, 2, -0.5, -0.2]], w: [[[g, 3, -0.4, -0.45]]], rocks: tooth, worm: 38, par: 45 },
    { name: 'Four pillars', R: 16, o: [[a, 3, 0, -0.55], [g, 2, -0.7, 0], [g, 2, 0.7, 0]], w: [[[a, 4, 0, -0.6]]], rocks: hall, worm: 36, par: 75 },
    { name: 'Glass rain', R: 16, o: [[g, 2, -0.4, -0.5], [g, 2, 0, -0.6], [g, 2, 0.4, -0.5]], w: [[[g, 3, 0, -0.35], [g, 2, 0.5, 0]], [[g, 3, -0.3, -0.4]]], rocks: gate, worm: 36, par: 70 },
    { name: 'Mother of glass', R: 16, boss: 'Mother of glass', o: [[g, 5, 0, -0.4, 5]], rocks: hall, worm: 38, par: 95 },
  ] },
  { id: 'storm', name: 'Storm Edge', wind: 0.55, levels: [
    { name: 'It knows you', R: 15, o: [[s, 2, 0, -0.45], [a, 2, 0.5, -0.3]], w: [[[s, 2, 0.4, -0.45], [s, 2, -0.4, -0.45]]], rocks: two, worm: 38, par: 32 },
    { name: 'Charged air', R: 15, o: [[s, 3, 0, -0.45]], w: [[[s, 3, 0.3, -0.45]]], rocks: plate, worm: 36, par: 30 },
    { name: 'Three weathers', R: 16, o: [[a, 3, -0.4, -0.4], [s, 2, 0, -0.55], [g, 2, 0.45, -0.35]], w: [[[a, 3, 0.4, -0.4], [s, 3, -0.3, -0.5]]], rocks: tooth, worm: 34, par: 62 },
    { name: 'The long wind', R: 16, o: [[a, 4, 0, -0.45]], w: [[[s, 2, -0.5, 0], [s, 2, 0.5, 0]], [[g, 3, 0, -0.5]]], rocks: three, worm: 34, par: 60 },
    { name: 'Eye of the storm', R: 16, o: [[s, 3, -0.45, -0.35], [s, 3, 0.45, -0.35]], w: [[[a, 4, 0, -0.5]]], rocks: three, worm: 34, par: 60 },
    { name: 'Storm mother', R: 16, boss: 'Storm mother', o: [[s, 5, 0, -0.4, 5]], rocks: three, worm: 34, par: 95 },
  ] },
  { id: 'night', name: 'Two Moons', wind: 0, levels: [
    { name: 'Drifters', R: 15, o: [[d, 2, -0.4, -0.4], [d, 2, 0.4, -0.4]], w: [[[d, 3, 0, -0.45]]], rocks: plate, worm: 36, par: 26 },
    { name: 'Night swim', R: 15, o: [[d, 3, 0, -0.5], [a, 2, 0.5, -0.1]], w: [[[d, 3, 0.4, -0.4], [g, 2, -0.4, -0.4]]], rocks: gate, worm: 34, par: 46 },
    { name: 'High and low', R: 16, o: [[a, 4, 0, -0.45], [d, 2, -0.5, -0.1]], w: [[[d, 3, 0, -0.5]]], rocks: hall, worm: 34, par: 56 },
    { name: 'Moonfall', R: 16, o: [[s, 3, -0.4, -0.45], [d, 3, 0.4, -0.45]], w: [[[a, 4, 0, -0.5]]], rocks: three, worm: 32, par: 58 },
    { name: 'Everything at once', R: 17, o: [[a, 3, -0.5, -0.4], [g, 3, 0, -0.55], [s, 2, 0.5, -0.4]], w: [[[d, 3, 0, -0.3], [s, 2, 0.5, 0]], [[a, 4, 0, -0.5]]], rocks: three, worm: 32, par: 85 },
    { name: 'Grandfather', R: 17, boss: 'Grandfather', o: [], rocks: three, worm: 0, old: 8, par: 90 },
  ] },
];
export const LEVELS = REGIONS.flatMap((r, i) => r.levels.map((l, j) => ({ ...l, region: i, index: i * 6 + j, no: j + 1 })));

// Endless: waves that keep growing. Bubble points per wave: 2 ** (size - 1) for a plain one
export function endless(wave, R) {
  let left = 3 + wave * 1.5; const out = [], pool = [a, ...wave > 2 ? [g] : [], ...wave > 4 ? [d] : [], ...wave > 6 ? [s] : []];
  while (left >= 2 && out.length < 5) { const n = Math.min(4, 2 + Math.floor(Math.random() * Math.min(3, Math.log2(left))), Math.floor(Math.log2(left)) + 1), t = Math.random() * 6.28; out.push([pool[Math.floor(Math.random() * pool.length)], n, Math.cos(t) * 0.55, Math.sin(t) * 0.55]); left -= 2 ** (n - 1); }
  return out;
}

// Upgrades, paid with spice
export const GEAR = [
  { id: 'reel', name: 'Reel', text: 'The line flies faster, so the next one is ready sooner.', cost: [20, 45, 90, 160] },
  { id: 'boots', name: 'Sand boots', text: 'You walk faster.', cost: [20, 50, 100] },
  { id: 'water', name: 'Stillsuit', text: 'Carry one more water. You start with three.', cost: [40, 120] },
  { id: 'glove', name: 'Spice glove', text: 'Draws in spice from farther away.', cost: [15, 40, 90] },
  { id: 'eye', name: 'Deep sight', text: 'The Sight lasts longer.', cost: [35, 80, 150] },
  { id: 'drum', name: 'Thumper belt', text: 'Bring one more thumper.', cost: [60, 150] },
];
// What opens when: number of the level (0 is the first)
export const OPEN = { sight: 2, thumper: 4 };
