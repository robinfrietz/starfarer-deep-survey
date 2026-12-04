// The star chart: seeded systems, planets worth reaching, stations that keep the
// ship flying, and hazards that make the direct route a decision. The world also
// owns the discovery log and the survey counters the HUD and charter read.

import { CHART, HAZARD_COUNT, PLANET_TYPES, STATION_COUNT, SYSTEM_COUNT } from './config.js';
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
    radius: rng.range(16, 34),
    minerals: rng.int(type.minerals[0], type.minerals[1]),
    data: rng.int(type.data[0], type.data[1]),
    scanned: false,
    landed: false,
    relic: null,
    anomaly: rng.chance(0.16),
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
    });
  }

  const farPlanets = [...planets].sort((a, b) => {
    const da = (a.x - home.x) ** 2 + (a.y - home.y) ** 2;
    const db = (b.x - home.x) ** 2 + (b.y - home.y) ** 2;
    return db - da;
  });
  for (let i = 0; i < 3 && i < farPlanets.length; i += 1) {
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

  const state = {
    systems,
    planets,
    stations,
    hazards,
    home,
    time: 0,
    log: [],
    counters: { surveyed: 0, landed: 0, mineralsSold: 0, dataSold: 0, relics: 0, farthest: 0, creditsEarned: 0 },
    scanPulse: null,
    message: '',
    messageUntil: 0,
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
  }

  addLog(`Survey charter accepted. Home port: ${stations[0].name}.`, 'mission');
  addLog('Fly with WASD or arrows. Hold mouse to burn toward the cursor.', 'info');
  addLog('Press E near a planet to scan it. Press F, slow, to land.', 'info');

  return { state, addLog, announce, nearestPlanet, nearestStation, hazardAt, step };
}
