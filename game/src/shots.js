// The screenshot scenes behind ?shot=title|play|land|dock|chart. Each stages the
// real world and ship — planets scanned, a log full of finds, gauges mid-flight —
// so the frame is what a real survey looks like, and the same seed always gives
// the same frame.

import { CHART } from './config.js';
import { SCREEN_CHART, SCREEN_DOCK, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function discoverAround(world, x, y, radius) {
  for (const system of world.systems) {
    const d = (system.x - x) ** 2 + (system.y - y) ** 2;
    if (d < radius * radius) system.discovered = true;
  }
}

function scanPlanet(world, ship, planet, addLog) {
  planet.scanned = true;
  const system = world.systems.find((s) => s.id === planet.systemId);
  if (system) system.discovered = true;
  world.counters.surveyed += 1;
  ship.dataCores += planet.data;
  addLog(`Scanned ${planet.name} (${planet.label}) — ${planet.flavor}.`, 'find');
  if (planet.anomaly) addLog(`Anomaly signal on ${planet.name}: rich data below the surface.`, 'find');
  if (planet.relic) addLog(`RELIC SIGNATURE on ${planet.name}: ${planet.relic}!`, 'mission');
}

export function stageShot(name, worldCtl, shipCtl) {
  const world = worldCtl.state;
  const ship = shipCtl.ship;
  const addLog = worldCtl.addLog;
  // A fixed world clock puts moons, beacons and the shooting star in the
  // same place for every screenshot of the same seed.
  world.time = 12.5;

  if (name === 'title') {
    return { screen: SCREEN_TITLE, best: 0, hint: '', dockStation: null, endReason: '' };
  }

  // Cover planets must sit clear of the chart edges: the camera clamps at
  // the border, and a giant rolled near it drags the whole composition
  // (ship hard against the left edge, wreck under the log panel).
  const inFrame = (p) => p.x > 1100 && p.x < CHART.width - 1100 && p.y > 800 && p.y < CHART.height - 800;
  // The cover planet: a ringed gas giant if the seed rolled one, else any
  // ringed world, else the first verdant — rings and moons sell the shot.
  const ringed = world.planets.find((p) => p.type === 'gasgiant' && p.ringed && inFrame(p))
    ?? world.planets.find((p) => p.type === 'gasgiant' && p.ringed)
    ?? world.planets.find((p) => p.ringed && inFrame(p))
    ?? world.planets.find((p) => p.ringed)
    ?? world.planets.find((p) => p.type === 'verdant')
    ?? world.planets[0];
  const volcanic = world.planets.find((p) => p.type === 'volcanic') ?? world.planets[1];
  // The largest crystal world the seed rolled, away from the edges.
  const crystal = world.planets.filter((p) => p.type === 'crystal' && inFrame(p)).sort((a, b) => b.radius - a.radius)[0]
    ?? world.planets.find((p) => p.type === 'crystal')
    ?? volcanic;

  if (name === 'play') {
    // Cover staging: the Lantern boosting in from the left toward a ringed
    // giant centre-right — moons overhead, a derelict drifting in frame,
    // scan ring mid-expansion, shield bubble up, log mid-story. 270u out
    // puts the giant at screen x≈910, clear of the charter panel (x≥1036)
    // so its name label survives whole.
    ship.x = ringed.x - 270;
    ship.y = ringed.y + 30;
    ship.vx = 230;
    ship.vy = -20;
    ship.speed = Math.hypot(ship.vx, ship.vy);
    ship.angle = -0.1;
    ship.thrusting = true;
    ship.boosting = true;
    ship.fuel = 68;
    ship.hull = 84;
    ship.cargo = 74;
    ship.dataCores = 38;
    ship.credits = 512;
    ship.upgrades.add('shield');
    discoverAround(world, ship.x, ship.y, 1800);
    const near = [...world.planets]
      .sort((a, b) => ((a.x - ship.x) ** 2 + (a.y - ship.y) ** 2) - ((b.x - ship.x) ** 2 + (b.y - ship.y) ** 2))
      .slice(0, 3);
    for (const planet of near) scanPlanet(world, ship, planet, addLog);
    if (!ringed.scanned) scanPlanet(world, ship, ringed, addLog);
    // Park a derelict inside the frame, lower-right of the ship — open
    // space, clear of the log panel (left) and the charter panel (right).
    const wreck = world.wrecks[0];
    if (wreck) {
      wreck.x = ship.x + 175;
      wreck.y = ship.y + 180;
      wreck.salvaged = false;
    }
    addLog('Salvaged derelict: +164 cr, +19 data cores. (2 wrecks)', 'find');
    addLog(`Skimming ${ringed.name} — scooping hydrogen from the upper atmosphere.`, 'find');
    world.counters.salvaged = 2;
    world.counters.skimmed = 1;
    world.counters.farthest = 2350;
    world.scanPulse = { x: ship.x, y: ship.y, r: 165, max: 340 };
    return { screen: SCREEN_PLAY, best: 12, hint: 'E — salvage the derelict · skim the giant · Shift — boost', dockStation: null, endReason: '' };
  }

  if (name === 'land') {
    // Close approach on a big crystal world filling the right of frame,
    // ship slow on final, landing hint live.
    const target = crystal;
    ship.x = target.x - 175;
    ship.y = target.y + 62;
    ship.vx = 14;
    ship.vy = -5;
    ship.speed = Math.hypot(ship.vx, ship.vy);
    ship.angle = 0.35;
    ship.thrusting = true;
    ship.boosting = false;
    ship.fuel = 54;
    ship.hull = 71;
    ship.cargo = 96;
    ship.dataCores = 57;
    ship.credits = 768;
    ship.upgrades.add('scanner');
    world.scanPulse = { x: ship.x, y: ship.y, r: 90, max: 340 };
    discoverAround(world, ship.x, ship.y, 2000);
    scanPlanet(world, ship, target, addLog);
    const others = world.planets.filter((p) => p !== target).slice(0, 5);
    for (const planet of others) scanPlanet(world, ship, planet, addLog);
    target.landed = false;
    // The log's earlier landing must be on a world with a surface.
    const landedOther = others.find((p) => p.landable) ?? others[0];
    addLog(`Landed on ${landedOther.name}: +${landedOther.minerals} minerals in the hold.`, 'find');
    addLog('Radiation storm brushed the hull — shielding held. Hull 71%.', 'danger');
    world.counters.landed = 5;
    world.counters.farthest = 3100;
    return { screen: SCREEN_PLAY, best: 12, hint: `F — land on ${target.name} · ${target.minerals} minerals below`, dockStation: null, endReason: '' };
  }

  if (name === 'dock') {
    // Docked at the best-paying outlying station: its own prices on the
    // board, two upgrades already fitted, hold full of cargo to sell.
    const station = [...world.stations].slice(1).sort((a, b) => (b.mineralMult + b.dataMult) - (a.mineralMult + a.dataMult))[0] ?? world.stations[0];
    ship.x = station.x;
    ship.y = station.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.speed = 0;
    ship.angle = -0.6;
    ship.thrusting = false;
    ship.boosting = false;
    ship.fuel = 42;
    ship.hull = 76;
    ship.cargo = 88;
    ship.dataCores = 64;
    ship.credits = 940;
    ship.upgrades.add('engine');
    ship.upgrades.add('shield');
    discoverAround(world, ship.x, ship.y, 1600);
    const near = world.planets.slice(0, 5);
    for (const planet of near) scanPlanet(world, ship, planet, addLog);
    addLog(`Docked at ${station.name}. Market board updated.`, 'info');
    addLog(`Installed Ion Engine Mk II at ${station.name}.`, 'mission');
    world.counters.farthest = 2800;
    world.counters.salvaged = 1;
    return { screen: SCREEN_DOCK, best: 12, hint: '', dockStation: station, endReason: '' };
  }

  if (name === 'chart') {
    ship.x = world.home.x + 1800;
    ship.y = world.home.y - 900;
    ship.fuel = 47;
    ship.hull = 88;
    ship.cargo = 110;
    ship.dataCores = 84;
    ship.credits = 1040;
    discoverAround(world, world.home.x, world.home.y, 4200);
    const scanned = world.planets.slice(0, 18);
    for (const planet of scanned) scanPlanet(world, ship, planet, addLog);
    // A live distress beacon on the chart proves the event layer at a glance.
    world.activeEvent = {
      kind: 'distress',
      x: world.home.x + 2600,
      y: world.home.y - 1500,
      until: world.time + 9999,
      reward: 210,
    };
    if (world.wrecks[1]) world.wrecks[1].salvaged = true;
    world.counters.salvaged = 2;
    world.counters.skimmed = 1;
    world.counters.farthest = 4200;
    return { screen: SCREEN_CHART, best: 12, hint: '', dockStation: null, endReason: '' };
  }

  return { screen: SCREEN_TITLE, best: 0, hint: '', dockStation: null, endReason: '' };
}
