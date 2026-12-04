// Every tuning number and colour of HELIOWAKE in one place.

export const VIEW = { w: 1280, h: 720 };
// The world canvas: everything left of the sidebar and between the top bar and the dock.
export const WORLD = { x: 0, y: 56, w: 1012, h: 570 };
export const STAR = { x: -170, y: WORLD.y + WORLD.h / 2, r: 120 };

export const EPOCH_CYCLES = 36;

export const RULES = {
  fuelMax: 60,
  pwrMax: 40,
  hullMax: 10,
  startFuel: 60,
  startPwr: 18,
  fuelPerPx: 1 / 16,          // raw jump cost before wind and slingshot
  tailwind: 0.5,              // sunlit, moving away from the star
  headwind: 1.25,             // sunlit, moving toward the star
  slingMax: 0.45,             // slingshot discount cap
  pxPerCycle: 320,
  sunCharge: 6,               // PWR per cycle parked sun-side
  transitCharge: 2,           // PWR per sunlit transit cycle
  scanCost: 4,
  sporeCost: 3,
  roveCost: 5,
  beaconCost: 10,
  skimFuel: 16,
  bandMult: [1, 2.5, 5],
  scanData: 4,
  sporeData: 6,
  roveData: 3,
  monolithData: 40,
  flareHull: 2,
  superHull: 4,
  flarePwrLoss: 0.35,
  flareScramble: 0.5,
  warnCycles: 2,
};

export const BANDS = [
  { name: 'Ember Reach', rMin: 300, rMax: 540, mult: 1 },
  { name: 'Glass Shoals', rMin: 560, rMax: 820, mult: 2.5 },
  { name: 'Outer Maw', rMin: 840, rMax: 1150, mult: 5 },
];

export const PAL = {
  sunCore: '#FFF3C4',
  sunHot: '#FFB84D',
  sunDeep: '#E86F2C',
  dust: '#4A2B36',
  sea1: '#163847',
  sea2: '#1E4D5C',
  shoal: '#C88A4B',
  rim: '#0E1A2B',
  umbra: 'rgba(10,14,38,0.80)',
  umbraEdge: '#F7B955',
  spore: '#4EF2D2',
  vellum: '#F3E9D2',
  vellumDim: '#E6D8B8',
  brass: '#B87A2B',
  ink: '#1D222B',
  inkSoft: '#5A5246',
  flare: '#C93B2B',
  teal: '#1F7A6E',
  tether: '#F2C14E',
  cyan: '#59E3F0',
};

export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
export const MONO = '"Consolas", "DejaVu Sans Mono", monospace';
