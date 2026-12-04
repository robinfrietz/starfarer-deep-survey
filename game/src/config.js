// STARFARER: Deep Survey — every tunable number in one place, so the rest of the
// code reads as rules, not arithmetic. The view is a fixed 1280x720 stage scaled
// to the window; the chart the ship flies is far larger than the stage.

export const VIEW = { width: 1280, height: 720 };
export const CHART = { width: 9200, height: 6200 };
export const STEP = 1 / 60;
export const BEST_KEY = 'starfarer-deep-survey-best-surveys';

export const SYSTEM_COUNT = 46;
export const STATION_COUNT = 5;
export const HAZARD_COUNT = 9;

export const SHIP = {
  radius: 14,
  thrust: 150,
  boostThrust: 260,
  turnRate: 3.4,
  drag: 0.35,
  maxSpeed: 340,
  fuelMax: 100,
  hullMax: 100,
  cargoMax: 120,
  fuelPerThrust: 2.6,
  fuelPerBoost: 6.5,
  scanRange: 300,
  landRange: 120,
  landSpeed: 90,
  dockRange: 150,
};

export const ECONOMY = {
  startCredits: 240,
  mineralPrice: 3,
  dataPrice: 9,
  fuelPrice: 2,
  repairPrice: 4,
  scanData: 6,
  anomalyData: 26,
  relicData: 60,
};

export const UPGRADES = [
  { id: 'engine', name: 'Ion Engine Mk II', cost: 260, blurb: '+40% thrust, thriftier burn' },
  { id: 'cargo', name: 'Cargo Bay Extension', cost: 220, blurb: '+120 cargo hold' },
  { id: 'shield', name: 'Radiation Shielding', cost: 300, blurb: 'Half hazard damage' },
  { id: 'scanner', name: 'Deep Scanner Array', cost: 340, blurb: '+80% scan range, richer data' },
];

export const PLANET_TYPES = [
  { id: 'verdant', label: 'Verdant', hue: 130, minerals: [18, 46], data: [4, 12], flavor: 'Oxygen-rich jungles under twin moons' },
  { id: 'desert', label: 'Desert', hue: 38, minerals: [26, 60], data: [2, 8], flavor: 'Glass dunes and buried riverbeds' },
  { id: 'frozen', label: 'Frozen', hue: 200, minerals: [14, 38], data: [6, 16], flavor: 'Methane seas locked in blue ice' },
  { id: 'volcanic', label: 'Volcanic', hue: 12, minerals: [34, 74], data: [2, 7], flavor: 'Lava plains rich in heavy ores' },
  { id: 'ocean', label: 'Ocean', hue: 218, minerals: [10, 30], data: [8, 20], flavor: 'A world-spanning sea, no land in sight' },
  { id: 'barren', label: 'Barren', hue: 270, minerals: [8, 26], data: [3, 10], flavor: 'Cratered rock, silent and airless' },
];

export const CHARTER = [
  { id: 'survey10', label: 'Survey 10 planets', goal: 10, reward: 150 },
  { id: 'survey30', label: 'Survey 30 planets', goal: 30, reward: 450 },
  { id: 'haul300', label: 'Sell 300 minerals', goal: 300, reward: 300 },
  { id: 'data200', label: 'Sell 200 data cores', goal: 200, reward: 400 },
  { id: 'relics', label: 'Recover the 3 Star Relics', goal: 3, reward: 900 },
  { id: 'far', label: 'Chart 4,000u from home', goal: 4000, reward: 350 },
];
