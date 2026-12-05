// The star chart: seeded systems, planets worth reaching, stations that keep the
// ship flying, and hazards that make the direct route a decision. The world also
// owns the discovery log and the survey counters the HUD and charter read.

import { CHART, EVENTS, HAZARD_COUNT, PLANET_TYPES, STATION_COUNT, STATION_PRICES, SYSTEM_COUNT, WRECKS } from './config.js';
import { planetName, relicName, starName, stationName } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_SCAN = 1;
export const EVENT_LAND = 2;
export const EVENT_DOCK = 4;
export const EVENT_HAZARD = 8;

function makePlanet(rng, star, index, system) {
  const type = rng.pick(PLANET_TYPES);
  const orbit = rng.range(90, 260);
  const angle = rng.range(0, Math.PI * 2);
  const isGiant = type.id === 'gasgiant';
  // Moons: 0-2 small companions whose render position comes from world time
  // (phase + time * speed), so screenshots stay deterministic per seed.
  const moons = [];
  const moonCount = rng.int(0, 2);
  for (let m = 0; m < moonCount; m += 1) {
    moons.push({
      orbit: rng.range(1.5, 2.1),
      radius: rng.range(3.5, 6.5),
      speed: rng.range(0.25, 0.6) * (rng.chance(0.5) ? 1 : -1),
      phase: rng.range(0, Math.PI * 2),
      hue: rng.pick([210, 40, 160, 280]),
    });
  }
  // Rings belong to the showpieces: every gas giant, most crystal worlds,
  // and the odd lucky rock elsewhere.
  const ringed = isGiant || (type.id === 'crystal' ? rng.chance(0.65) : rng.chance(0.12));
  // Anomalies pay out on landing, so they only roll on worlds with a
  // surface — a gas giant anomaly would promise data no landing can claim.
  const anomalyRoll = rng.chance(0.16);
  return {
    id: `${system.id}-p${index}`,
    name: planetName(star, index),
    systemId: system.id,
    type: type.id,
    label: type.label,
    hue: type.hue,
    flavor: type.flavor,
    x: system.x + Math.cos(angle) * orbit,
    y: system.y + Math.sin(angle) * orbit,
    orbit,
    angle,
    orbitSpeed: rng.range(0.004, 0.014) * (rng.chance(0.5) ? 1 : -1),
    radius: isGiant ? rng.range(40, 58) : rng.range(16, 34),
    minerals: rng.int(type.minerals[0], type.minerals[1]),
    data: rng.int(type.data[0], type.data[1]),
    scanned: false,
    landed: false,
    skimmed: false,
    landable: !type.noLand,
    moons,
    ringed,
    relic: null,
    anomaly: !type.noLand && anomalyRoll,
    seed: rng.int(1, 999999),
  };
}

export function createWorld(rng) {
  const usedNames = new Set();
  const systems = [];
  const planets = [];
  let guard = 0;
  while (systems.length < SYSTEM_COUNT && guard < 4000) {
    guard += 1;
    const x = rng.range(300, CHART.width - 300);
    const y = rng.range(300, CHART.height - 300);
    let clear = true;
    for (const other of systems) {
      const dx = other.x - x;
      const dy = other.y - y;
      if (dx * dx + dy * dy < 520 * 520) clear = false;
    }
    if (!clear) continue;
    const name = starName(rng, usedNames);
    const system = {
      id: `sys-${systems.length}`,
      name,
      x,
      y,
      starRadius: rng.range(10, 22),
      hue: rng.pick([42, 28, 205, 190, 350]),
      discovered: false,
    };
    const count = rng.int(1, 4);
    for (let i = 0; i < count; i += 1) planets.push(makePlanet(rng, name, i, system));
    systems.push(system);
  }

  const home = systems.reduce((best, s) => {
    const d = (s.x - CHART.width / 2) ** 2 + (s.y - CHART.height / 2) ** 2;
    return d < best.d ? { s, d } : best;
  }, { s: systems[0], d: Infinity }).s;
  home.discovered = true;

  const stations = [];
  const byDistance = [...systems].sort((a, b) => {
    const da = (a.x - home.x) ** 2 + (a.y - home.y) ** 2;
    const db = (b.x - home.x) ** 2 + (b.y - home.y) ** 2;
    return da - db;
  });
  for (let i = 0; i < STATION_COUNT; i += 1) {
    const host = byDistance[Math.floor((i * byDistance.length) / STATION_COUNT)];
    stations.push({
      id: `station-${i}`,
      name: stationName(i),
      x: host.x + 120,
      y: host.y - 90,
      systemId: host.id,
      radius: 26,
      // Station 0 hosts the home system and pays the charter rate; the
      // outlying docks roll their own mineral/data prices (0.7x-1.7x), so
      // where you sell matters as much as what you haul.
      mineralMult: i === 0 ? 1 : rng.range(STATION_PRICES.minMult, STATION_PRICES.maxMult),
      dataMult: i === 0 ? 1 : rng.range(STATION_PRICES.minMult, STATION_PRICES.maxMult),
    });
  }

  // Relics sit on far worlds — but only on worlds with a surface. A relic
  // rolled onto a gas giant could never be landed on, and the Grand Survey
  // would be unwinnable.
  const farPlanets = planets.filter((p) => p.landable).sort((a, b) => {
    const da = (a.x - home.x) ** 2 + (a.y - home.y) ** 2;
    const db = (b.x - home.x) ** 2 + (b.y - home.y) ** 2;
    return db - da;
  });
  for (let i = 0; i < 3 && i * 7 < farPlanets.length; i += 1) {
    farPlanets[i * 7].relic = relicName(i);
    farPlanets[i * 7].anomaly = true;
  }

  const hazards = [];
  for (let i = 0; i < HAZARD_COUNT; i += 1) {
    hazards.push({
      id: `hazard-${i}`,
      kind: rng.chance(0.5) ? 'radiation' : 'asteroids',
      x: rng.range(500, CHART.width - 500),
      y: rng.range(500, CHART.height - 500),
      radius: rng.range(220, 420),
      seed: rng.int(1, 999999),
    });
  }

  // Derelict wrecks: dead ships drifting between systems, half of them far
  // from home where the salvage is worth the detour. One scan strips each.
  const wrecks = [];
  for (let i = 0; i < WRECKS.count; i += 1) {
    let wx = rng.range(500, CHART.width - 500);
    let wy = rng.range(500, CHART.height - 500);
    if (i % 2 === 0) {
      // Push every other wreck out past 2,400u from home.
      const ang = rng.range(0, Math.PI * 2);
      const dist = rng.range(2400, 4200);
      wx = Math.min(CHART.width - 400, Math.max(400, home.x + Math.cos(ang) * dist));
      wy = Math.min(CHART.height - 400, Math.max(400, home.y + Math.sin(ang) * dist));
    }
    wrecks.push({
      id: `wreck-${i}`,
      x: wx,
      y: wy,
      angle: rng.range(0, Math.PI * 2),
      credits: rng.int(WRECKS.credits[0], WRECKS.credits[1]),
      data: rng.int(WRECKS.data[0], WRECKS.data[1]),
      salvaged: false,
      seed: rng.int(1, 999999),
    });
  }

  const state = {
    systems,
    planets,
    stations,
    hazards,
    wrecks,
    home,
    time: 0,
    log: [],
    counters: { surveyed: 0, landed: 0, mineralsSold: 0, dataSold: 0, relics: 0, farthest: 0, creditsEarned: 0, salvaged: 0, skimmed: 0 },
    scanPulse: null,
    message: '',
    messageUntil: 0,
    // Deep-space event slot (flare / distress / comet), driven by main.js.
    activeEvent: null,
    nextEventAt: rng.range(EVENTS.minInterval, EVENTS.maxInterval),
  };

  function addLog(text, kind = 'info') {
    state.log.push({ t: state.time, text, kind });
    if (state.log.length > 60) state.log.shift();
  }

  function announce(text, seconds = 4) {
    state.message = text;
    state.messageUntil = state.time + seconds;
  }

  function nearestPlanet(x, y, maxDist) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (const p of planets) {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function nearestStation(x, y, maxDist) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (const s of stations) {
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function nearestWreck(x, y, maxDist) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (const w of wrecks) {
      if (w.salvaged) continue;
      const d = (w.x - x) ** 2 + (w.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best;
  }

  function hazardAt(x, y) {
    for (const h of hazards) {
      const d = (h.x - x) ** 2 + (h.y - y) ** 2;
      if (d < h.radius * h.radius) return h;
    }
    return null;
  }

  function step(dt) {
    state.time += dt;
    for (const p of planets) {
      p.angle += p.orbitSpeed * dt * 10;
      const system = systems.find((s) => s.id === p.systemId);
      if (system) {
        p.x = system.x + Math.cos(p.angle) * p.orbit;
        p.y = system.y + Math.sin(p.angle) * p.orbit;
      }
    }
    if (state.scanPulse) {
      state.scanPulse.r += dt * 260;
      if (state.scanPulse.r > state.scanPulse.max) state.scanPulse = null;
    }
    // A comet event drifts in a straight line until it expires.
    const ev = state.activeEvent;
    if (ev && ev.kind === 'comet') {
      ev.x += ev.vx * dt;
      ev.y += ev.vy * dt;
    }
  }

  addLog(`Survey charter accepted. Home port: ${stations[0].name}.`, 'mission');
  addLog('Fly with WASD or arrows. Hold mouse to burn toward the cursor.', 'info');
  addLog('Press E near a planet to scan it. Press F, slow, to land.', 'info');

  return { state, addLog, announce, nearestPlanet, nearestStation, nearestWreck, hazardAt, step };
}
