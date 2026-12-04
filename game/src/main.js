// Boot and the one loop. The ship flies in fixed 1/60 s steps; scanning,
// landing, docking and the charter are checked every step. Screens: title,
// play, paused, docked, star chart, game over and victory.
//
// ?seed=N fixes the chart. ?shot=title|play|land|chart (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, ECONOMY, HAZARD, SHIP, STEP, UPGRADES } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createShip } from './ship.js';
import { createMissions } from './missions.js';
import { ACTION_CHART, ACTION_CONFIRM, ACTION_DOCK, ACTION_LAND, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_CHART, SCREEN_DOCK, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const worldCtl = createWorld(rng);
const world = worldCtl.state;
const shipCtl = createShip(world.home);
const ship = shipCtl.ship;
const missions = createMissions();
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best survey then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, worldCtl, shipCtl);
  let painted = 0;
  function paint() {
    renderer.draw({
      world,
      shipCtl,
      missions,
      screen: scene.screen,
      best: scene.best,
      hint: scene.hint,
      dockStation: scene.dockStation,
      endReason: scene.endReason,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let dockStation = null;
  let endReason = '';
  let accumulator = 0;
  let last = performance.now();
  let hazardWarnedAt = -10;
  let wasBoosting = false;
  let lowFuelWarned = false;
  let lowHullWarned = false;

  function hintFor() {
    const stats = shipCtl.stats();
    const station = worldCtl.nearestStation(ship.x, ship.y, SHIP.dockRange);
    if (station) return `R — dock at ${station.name}`;
    const planet = worldCtl.nearestPlanet(ship.x, ship.y, stats.scanRange);
    if (planet && !planet.scanned) return `E — scan ${planet.name}`;
    if (planet && planet.scanned && !planet.landed) {
      const speed = Math.hypot(ship.vx, ship.vy);
      const dist = Math.hypot(planet.x - ship.x, planet.y - ship.y);
      if (dist < SHIP.landRange + planet.radius) {
        return speed < SHIP.landSpeed ? `F — land on ${planet.name}` : `Slow down to land on ${planet.name}`;
      }
      return `${planet.name}: ${planet.minerals} minerals — fly close and slow, then F`;
    }
    if (ship.fuel < 20) return 'Fuel low — find a station (blue squares on radar)';
    return '';
  }

  function doScan() {
    const stats = shipCtl.stats();
    const planet = worldCtl.nearestPlanet(ship.x, ship.y, stats.scanRange);
    world.scanPulse = { x: ship.x, y: ship.y, r: 10, max: stats.scanRange };
    audio.scan();
    if (!planet) {
      worldCtl.announce('Scan complete: nothing in range', 2.5);
      return;
    }
    if (planet.scanned) {
      worldCtl.announce(`${planet.name} already surveyed`, 2.5);
      return;
    }
    planet.scanned = true;
    const system = world.systems.find((s) => s.id === planet.systemId);
    if (system) system.discovered = true;
    world.counters.surveyed += 1;
    const data = Math.round((ECONOMY.scanData + planet.data) * stats.dataBonus);
    ship.dataCores += data;
    worldCtl.addLog(`Scanned ${planet.name} (${planet.label}) — ${planet.flavor}. +${data} data.`, 'find');
    if (planet.anomaly) worldCtl.addLog(`Anomaly signal on ${planet.name}: land for rich data.`, 'find');
    if (planet.relic) {
      worldCtl.addLog(`RELIC SIGNATURE on ${planet.name}: ${planet.relic}! Land to recover it.`, 'mission');
      worldCtl.announce(`Relic signature: ${planet.relic}`, 5);
      audio.relic();
    } else {
      worldCtl.announce(`Surveyed ${planet.name}`, 3);
    }
    if (status) status.textContent = `Surveyed ${planet.name}`;
  }

  function doLand() {
    const planet = worldCtl.nearestPlanet(ship.x, ship.y, SHIP.landRange + 40);
    if (!planet) return;
    const dist = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (!planet.scanned) {
      worldCtl.announce('Scan the planet first (E)', 3);
      return;
    }
    if (dist > SHIP.landRange + planet.radius) {
      worldCtl.announce('Too far to land — fly closer', 3);
      return;
    }
    if (speed >= SHIP.landSpeed) {
      worldCtl.announce('Too fast to land — shed speed first', 3);
      return;
    }
    if (planet.landed) {
      worldCtl.announce(`${planet.name} already worked out`, 3);
      return;
    }
    planet.landed = true;
    world.counters.landed += 1;
    const stats = shipCtl.stats();
    const room = Math.max(0, stats.cargoMax - ship.cargo);
    const hauled = Math.min(room, planet.minerals);
    ship.cargo += hauled;
    let data = planet.anomaly ? ECONOMY.anomalyData : Math.round(planet.data / 2);
    data = Math.round(data * stats.dataBonus);
    ship.dataCores += data;
    ship.vx = 0;
    ship.vy = 0;
    audio.land();
    worldCtl.addLog(`Landed on ${planet.name}: +${hauled} minerals, +${data} data cores.`, 'find');
    if (hauled < planet.minerals) worldCtl.addLog('Cargo hold full — sell at a station to haul more.', 'danger');
    if (planet.relic) {
      world.counters.relics += 1;
      ship.dataCores += ECONOMY.relicData;
      worldCtl.addLog(`${planet.relic} recovered! (${world.counters.relics}/3) Return it to any station.`, 'mission');
      worldCtl.announce(`${planet.relic} aboard!`, 5);
      audio.relic();
    } else {
      worldCtl.announce(`Landed on ${planet.name}`, 3);
      audio.pickup();
    }
  }

  function doDockAction(key) {
    if (key === '1') {
      const gain = ship.cargo * ECONOMY.mineralPrice;
      world.counters.mineralsSold += ship.cargo;
      ship.credits += gain;
      world.counters.creditsEarned += gain;
      worldCtl.addLog(`Sold minerals at ${dockStation.name}: +${gain} cr.`, 'info');
      ship.cargo = 0;
      audio.pickup();
    } else if (key === '2') {
      const gain = ship.dataCores * ECONOMY.dataPrice;
      world.counters.dataSold += ship.dataCores;
      ship.credits += gain;
      world.counters.creditsEarned += gain;
      worldCtl.addLog(`Sold data cores at ${dockStation.name}: +${gain} cr.`, 'info');
      ship.dataCores = 0;
      audio.pickup();
    } else if (key === '3') {
      const cost = 25 * ECONOMY.fuelPrice;
      if (ship.credits >= cost && ship.fuel < SHIP.fuelMax) {
        ship.credits -= cost;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 25);
        audio.dock();
      }
    } else if (key === '4') {
      const cost = 25 * ECONOMY.repairPrice;
      if (ship.credits >= cost && ship.hull < SHIP.hullMax) {
        ship.credits -= cost;
        ship.hull = Math.min(SHIP.hullMax, ship.hull + 25);
        audio.dock();
      }
    } else {
      const index = Number.parseInt(key, 10) - 5;
      const upgrade = UPGRADES[index];
      if (upgrade && !ship.upgrades.has(upgrade.id) && ship.credits >= upgrade.cost) {
        ship.credits -= upgrade.cost;
        ship.upgrades.add(upgrade.id);
        worldCtl.addLog(`Installed ${upgrade.name} at ${dockStation.name}.`, 'mission');
        audio.upgrade();
      }
    }
    missions.check(world.counters, ship, worldCtl.addLog, worldCtl.announce);
  }

  function endRun(victory, reason) {
    endReason = reason;
    screen = victory ? SCREEN_VICTORY : SCREEN_OVER;
    if (world.counters.surveyed > best) {
      best = world.counters.surveyed;
      saveBest(best);
    }
    if (victory) audio.fanfare();
    else audio.alarm();
  }

  function stepPlay(dt) {
    worldCtl.step(dt);
    const shipScreenX = 640;
    const shipScreenY = 360;
    const thrust = input.thrustVector(shipScreenX, shipScreenY);
    const speed = shipCtl.step(dt, thrust.x, thrust.y, input.boosting());
    void speed;

    for (const system of world.systems) {
      if (system.discovered) continue;
      const d = (system.x - ship.x) ** 2 + (system.y - ship.y) ** 2;
      if (d < 700 * 700) {
        system.discovered = true;
        worldCtl.addLog(`New system charted: ${system.name}.`, 'find');
      }
    }

    const fromHome = Math.hypot(ship.x - world.home.x, ship.y - world.home.y);
    if (fromHome > world.counters.farthest) world.counters.farthest = fromHome;

    // Boost ignition cue, once per press (not per step).
    if (ship.boosting && !wasBoosting) audio.boost();
    wasBoosting = ship.boosting;
    // One warning beep per gauge per crossing; re-arms after refuel/repair.
    if (ship.fuel < 20 && !lowFuelWarned) { lowFuelWarned = true; audio.warning(); worldCtl.addLog('Fuel below 20 — plot a course to a station.', 'danger'); }
    if (ship.fuel >= 35) lowFuelWarned = false;
    if (ship.hull < 25 && !lowHullWarned) { lowHullWarned = true; audio.warning(); worldCtl.addLog('Hull below 25% — find a station and repair.', 'danger'); }
    if (ship.hull >= 40) lowHullWarned = false;

    const hazard = worldCtl.hazardAt(ship.x, ship.y);
    if (hazard) {
      // Far-chart hazards bite harder: +22% damage per 1,000u from home,
      // capped at 2.2x, so the relic run needs shielding or a careful route.
      const farScale = Math.min(HAZARD.maxFarScale, 1 + (fromHome / 1000) * HAZARD.farScalePer1000u);
      shipCtl.damage(dt * (hazard.kind === 'radiation' ? HAZARD.radiationDps : HAZARD.asteroidDps) * farScale);
      if (world.time - hazardWarnedAt > 4) {
        hazardWarnedAt = world.time;
        worldCtl.addLog(hazard.kind === 'radiation' ? 'Radiation storm is eating the hull!' : 'Asteroid impacts on the hull!', 'danger');
        audio.alarm();
      }
    }

    if (input.take(ACTION_SCAN)) doScan();
    if (input.take(ACTION_LAND)) doLand();
    if (input.take(ACTION_DOCK)) {
      const station = worldCtl.nearestStation(ship.x, ship.y, SHIP.dockRange);
      if (station) {
        dockStation = station;
        screen = SCREEN_DOCK;
        ship.vx = 0;
        ship.vy = 0;
        audio.dock();
        worldCtl.addLog(`Docked at ${station.name}.`, 'info');
        if (missions.grandSurveyComplete(world.counters)) {
          endRun(true, 'All three Star Relics delivered. The deep chart is yours, Starfarer.');
          return;
        }
      }
    }
    if (input.take(ACTION_CHART)) screen = SCREEN_CHART;
    if (input.take(ACTION_PAUSE)) screen = SCREEN_PAUSED;

    missions.check(world.counters, ship, worldCtl.addLog, worldCtl.announce);

    if (ship.hull <= 0) {
      endRun(false, 'Hull failure in deep space. The Lantern breaks apart among the stars.');
      return;
    }
    if (ship.strandedFor > 6) {
      endRun(false, 'Out of fuel and adrift. The Lantern becomes one more silent wreck on the chart.');
    }
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    if (screen === SCREEN_TITLE) {
      worldCtl.step(STEP);
      if (input.take(ACTION_CONFIRM)) {
        audio.wake();
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepPlay(STEP);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.take(ACTION_PAUSE) || input.take(ACTION_CONFIRM)) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_CHART) {
      if (input.take(ACTION_CHART) || input.take(ACTION_CONFIRM)) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_DOCK) {
      for (const key of ['1', '2', '3', '4', '5', '6', '7', '8']) {
        if (input.takeKey(key)) doDockAction(key);
      }
      if (input.take(ACTION_DOCK) || input.take(ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        dockStation = null;
      }
    } else if (screen === SCREEN_OVER || screen === SCREEN_VICTORY) {
      if (input.take(ACTION_CONFIRM)) window.location.reload();
    }

    renderer.draw({
      world,
      shipCtl,
      missions,
      screen,
      best,
      hint: screen === SCREEN_PLAY ? hintFor() : '',
      dockStation,
      endReason,
    });
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
