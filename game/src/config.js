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
  thrust: 160,
  boostThrust: 285,
  turnRate: 3.6,
  drag: 0.32,
  maxSpeed: 340,
  // Boost is now a real gear, not just harder thrust: it lifts the speed cap
  // but its burn grows with speed (see ship.js), so early hops stay cheap
  // while long boosted crossings deep in the chart get expensive.
  boostMaxSpeed: 470,
  fuelMax: 100,
  hullMax: 100,
  cargoMax: 120,
  fuelPerThrust: 2.0,
  fuelPerBoost: 7.8,
  scanRange: 340,
  landRange: 130,
  landSpeed: 105,
  dockRange: 150,
  salvageRange: 280,
};

// Hazard pressure scales with distance from home (main.js): the first systems
// brush the hull, the far chart — where the relics sit — bites much harder.
export const HAZARD = {
  radiationDps: 3.0,
  asteroidDps: 2.1,
  farScalePer1000u: 0.22,
  maxFarScale: 2.2,
};

export const ECONOMY = {
  // 120 cr at launch: enough for a refuel or a patch-up, never enough to
  // buy an upgrade before the first haul comes home.
  startCredits: 120,
  mineralPrice: 4,
  dataPrice: 10,
  fuelPrice: 2,
  repairPrice: 3,
  scanData: 7,
  anomalyData: 28,
  relicData: 65,
};

// Each station pays its own price: multipliers are rolled per station in
// world.js (home port stays at 1.0), so hauling minerals across the chart to
// the best-paying dock is a real route decision, not just a nearest-stop.
export const STATION_PRICES = { minMult: 0.7, maxMult: 1.7 };

// Derelict wrecks drift between systems: one scan (E) strips the hull for
// salvage credits and whatever data cores the crew left behind.
export const WRECKS = { count: 10, credits: [90, 230], data: [8, 26] };

// Gas giants have no surface to land on. Fly slow through the upper
// atmosphere and the ship scoops hydrogen: a trickle bare-hulled, a flood
// with the Fuel Scoop fitted.
export const SKIM = { baseRate: 2.6, scoopRate: 10.4, maxSpeed: 90, pad: 70 };

// Toxic worlds pay rich minerals but the corrosive air eats the hull on
// touchdown (shielding halves it, like every other hazard).
export const TOXIC = { damage: 12 };

// Deep-space events interrupt the survey every minute or so: a solar flare
// that irradiates the whole chart, a distress beacon worth racing to, or a
// comet worth scanning as it crosses.
export const EVENTS = {
  minInterval: 50,
  maxInterval: 80,
  flareDuration: 20,
  flareDps: 0.7,
  distressDuration: 90,
  distressRange: 120,
  distressReward: [150, 290],
  cometDuration: 75,
  cometData: 42,
};

// Priced against a typical first haul (~350-450 cr of minerals + data at
// charter rates): the Cargo Bay lands after one good haul, the Deep Scanner
// — a flat +50% on the main income — is the long-term prize.
export const UPGRADES = [
  { id: 'engine', name: 'Ion Engine Mk II', cost: 340, blurb: '+40% thrust, thriftier burn' },
  { id: 'cargo', name: 'Cargo Bay Extension', cost: 260, blurb: '+120 cargo hold' },
  { id: 'shield', name: 'Radiation Shielding', cost: 400, blurb: 'Half hazard damage' },
  { id: 'scanner', name: 'Deep Scanner Array', cost: 460, blurb: '+80% scan range, richer data' },
  { id: 'scoop', name: 'Fuel Scoop', cost: 340, blurb: 'Skim gas giants 4x faster' },
  { id: 'drone', name: 'Repair Drone', cost: 360, blurb: 'Hull slowly self-repairs' },
];

// Yields reward the trip out: common early worlds pay a fair first haul, while
// volcanic/ocean worlds — rarer far out — carry the cargo that funds upgrades.
// Nine world types in all: crystal worlds are data-rich, toxic worlds pay
// minerals at a hull price, and gas giants (noLand) are fuel stops, not mines.
export const PLANET_TYPES = [
  { id: 'verdant', label: 'Verdant', hue: 130, minerals: [22, 52], data: [5, 14], flavor: 'Oxygen-rich jungles under twin moons' },
  { id: 'desert', label: 'Desert', hue: 38, minerals: [28, 64], data: [2, 9], flavor: 'Glass dunes and buried riverbeds' },
  { id: 'frozen', label: 'Frozen', hue: 200, minerals: [16, 42], data: [7, 18], flavor: 'Methane seas locked in blue ice' },
  { id: 'volcanic', label: 'Volcanic', hue: 12, minerals: [38, 82], data: [2, 8], flavor: 'Lava plains rich in heavy ores' },
  { id: 'ocean', label: 'Ocean', hue: 218, minerals: [12, 34], data: [10, 24], flavor: 'A world-spanning sea, no land in sight' },
  { id: 'barren', label: 'Barren', hue: 270, minerals: [10, 30], data: [3, 11], flavor: 'Cratered rock, silent and airless' },
  { id: 'crystal', label: 'Crystal', hue: 190, minerals: [14, 36], data: [16, 34], flavor: 'Resonant crystal spires that sing to the scanner' },
  { id: 'toxic', label: 'Toxic', hue: 85, minerals: [46, 90], data: [4, 12], flavor: 'Acid seas over rich ore — landing scorches the hull' },
  { id: 'gasgiant', label: 'Gas Giant', hue: 32, minerals: [0, 0], data: [8, 20], flavor: 'No surface at all — skim the atmosphere for fuel', noLand: true },
];

export const CHARTER = [
  { id: 'survey10', label: 'Survey 10 planets', goal: 10, reward: 200 },
  { id: 'survey30', label: 'Survey 30 planets', goal: 30, reward: 450 },
  { id: 'haul300', label: 'Sell 300 minerals', goal: 300, reward: 300 },
  { id: 'data200', label: 'Sell 200 data cores', goal: 200, reward: 400 },
  { id: 'relics', label: 'Recover the 3 Star Relics', goal: 3, reward: 900 },
  { id: 'far', label: 'Chart 4,000u from home', goal: 4000, reward: 350 },
  { id: 'salvage5', label: 'Salvage 5 derelicts', goal: 5, reward: 350 },
  { id: 'skim3', label: 'Skim 3 gas giants', goal: 3, reward: 300 },
];
