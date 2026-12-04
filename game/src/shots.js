// The screenshot scenes behind ?shot=title|play|land|chart. Each stages the real
// world and ship — planets scanned, a log full of finds, gauges mid-flight — so
// the frame is what a real survey looks like, and the same seed always gives the
// same frame.

import { SCREEN_CHART, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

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

  if (name === 'title') {
    return { screen: SCREEN_TITLE, best: 0, hint: '', dockStation: null, endReason: '' };
  }

  const verdant = world.planets.find((p) => p.type === 'verdant') ?? world.planets[0];
  const volcanic = world.planets.find((p) => p.type === 'volcanic') ?? world.planets[1];

  if (name === 'play') {
    // Cover staging: ship boosting in from the left toward a big named
    // verdant world centre-right, star clear of the ship label, scan ring
    // mid-expansion, log and charter already showing real progress.
    ship.x = verdant.x - 300;
    ship.y = verdant.y + 40;
    ship.vx = 210;
    ship.vy = -25;
    ship.speed = Math.hypot(ship.vx, ship.vy);
    ship.angle = -0.12;
    ship.thrusting = true;
    ship.boosting = true;
    ship.fuel = 68;
    ship.hull = 84;
    ship.cargo = 74;
    ship.dataCores = 38;
    ship.credits = 512;
    discoverAround(world, ship.x, ship.y, 1600);
    const near = [...world.planets]
      .sort((a, b) => ((a.x - ship.x) ** 2 + (a.y - ship.y) ** 2) - ((b.x - ship.x) ** 2 + (b.y - ship.y) ** 2))
      .slice(0, 4);
    for (const planet of near) scanPlanet(world, ship, planet, addLog);
    addLog('Docked at Haven Dock: sold 74 minerals, refueled, hull patched.', 'info');
    world.counters.farthest = 2350;
    world.scanPulse = { x: ship.x, y: ship.y, r: 165, max: 340 };
    return { screen: SCREEN_PLAY, best: 12, hint: 'E — scan planet · F — land (slow down) · Shift — boost', dockStation: null, endReason: '' };
  }

  if (name === 'land') {
    ship.x = volcanic.x - 190;
    ship.y = volcanic.y + 95;
    ship.vx = 12;
    ship.vy = -6;
    ship.speed = Math.hypot(ship.vx, ship.vy);
    ship.angle = 0.4;
    ship.thrusting = true;
    ship.fuel = 54;
    ship.hull = 71;
    ship.cargo = 96;
    ship.dataCores = 57;
    ship.credits = 768;
    world.scanPulse = { x: ship.x, y: ship.y, r: 90, max: 340 };
    discoverAround(world, ship.x, ship.y, 2000);
    scanPlanet(world, ship, volcanic, addLog);
    const others = world.planets.filter((p) => p !== volcanic).slice(0, 5);
    for (const planet of others) scanPlanet(world, ship, planet, addLog);
    volcanic.landed = false;
    addLog(`Landed on ${others[0].name}: +${others[0].minerals} minerals in the hold.`, 'find');
    addLog('Radiation storm brushed the hull — shielding held. Hull 71%.', 'danger');
    world.counters.landed = 5;
    world.counters.farthest = 3100;
    return { screen: SCREEN_PLAY, best: 12, hint: `F — land on ${volcanic.name} · ${volcanic.minerals} minerals below`, dockStation: null, endReason: '' };
  }

  if (name === 'chart') {
    ship.x = world.home.x + 1800;
    ship.y = world.home.y - 900;
    ship.fuel = 47;
    ship.hull = 88;
    ship.cargo = 110;
    ship.dataCores = 84;
    ship.credits = 1040;
    discoverAround(world, world.home.x, world.home.y, 3400);
    const scanned = world.planets.slice(0, 14);
    for (const planet of scanned) scanPlanet(world, ship, planet, addLog);
    world.counters.farthest = 4200;
    return { screen: SCREEN_CHART, best: 12, hint: '', dockStation: null, endReason: '' };
  }

  return { screen: SCREEN_TITLE, best: 0, hint: '', dockStation: null, endReason: '' };
}
