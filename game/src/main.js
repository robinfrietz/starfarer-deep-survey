// Boot and the one loop. The ship flies in fixed 1/60 s steps; scanning,
// landing, docking and the charter are checked every step. Screens: title,
// play, paused, docked, star chart, game over and victory.
//
// ?seed=N fixes the chart. ?shot=title|play|land|dock|chart (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, CHART, ECONOMY, EVENTS, HAZARD, SHIP, SKIM, STEP, TOXIC, UPGRADES } from './config.js';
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
  let lastSkimCueAt = -10;
  // Frames left in which the game-over/victory screen still drains
  // CONFIRM instead of restarting (see endRun and the frame loop).
  let endGraceFrames = 0;

  // Every screen change drops one-shot input queued on the old screen, so
  // a click meant for flying (or a dock digit pressed mid-flight) can never
  // fire on whichever screen happens to come next.
  function setScreen(next) {
    screen = next;
    input.flush();
  }

  // Nearest planet matching a rule (unscanned, landable, gas giant…), so a
  // worked-out neighbour never blocks the scan/land/skim the player means.
  function nearestOf(predicate, maxDist) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (const p of world.planets) {
      if (!predicate(p)) continue;
      const d = (p.x - ship.x) ** 2 + (p.y - ship.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function hintFor() {
    const stats = shipCtl.stats();
    const station = worldCtl.nearestStation(ship.x, ship.y, SHIP.dockRange);
    if (station) return `R — dock at ${station.name}`;
    const ev = world.activeEvent;
    if (ev && ev.kind === 'comet' && !ev.scanned) {
      const d = Math.hypot(ev.x - ship.x, ev.y - ship.y);
      if (d < stats.scanRange) return 'E — scan the comet for a data haul';
    }
    const wreck = worldCtl.nearestWreck(ship.x, ship.y, SHIP.salvageRange);
    if (wreck) return 'E — salvage the derelict';
    const speed = Math.hypot(ship.vx, ship.vy);
    // A scanned world in landing reach outranks everything else nearby.
    const landTarget = nearestOf((p) => p.landable && p.scanned && !p.landed, SHIP.landRange + 64);
    if (landTarget) {
      const dist = Math.hypot(landTarget.x - ship.x, landTarget.y - ship.y);
      if (dist < SHIP.landRange + landTarget.radius) {
        if (speed >= SHIP.landSpeed) return `Slow down to land on ${landTarget.name}`;
        return landTarget.type === 'toxic'
          ? `F — land on ${landTarget.name} (toxic air — hull damage)`
          : `F — land on ${landTarget.name}`;
      }
      return `${landTarget.name}: ${landTarget.minerals} minerals — fly close and slow, then F`;
    }
    const giant = nearestOf((p) => p.type === 'gasgiant', stats.scanRange);
    if (giant) {
      const dist = Math.hypot(giant.x - ship.x, giant.y - ship.y);
      if (dist < giant.radius + SKIM.pad) {
        if (ship.fuel >= SHIP.fuelMax) return `${giant.name}: tank full — no need to skim`;
        return speed < SKIM.maxSpeed ? `Skimming ${giant.name} — scooping fuel` : `Slow down to skim ${giant.name}`;
      }
    }
    const fresh = nearestOf((p) => !p.scanned, stats.scanRange);
    if (fresh) return `E — scan ${fresh.name}`;
    if (giant) return `${giant.name}: gas giant — fly close and slow to skim fuel`;
    // The distress beacon only owns the hint bar when nothing nearer calls.
    if (ev && ev.kind === 'distress') {
      const d = Math.round(Math.hypot(ev.x - ship.x, ev.y - ship.y));
      if (d > EVENTS.distressRange) return `Distress beacon ${d}u away — fly to the marker`;
    }
    if (ship.fuel < 20) return 'Fuel low — find a station (blue squares on radar)';
    return '';
  }

  function doScan() {
    const stats = shipCtl.stats();
    world.scanPulse = { x: ship.x, y: ship.y, r: 10, max: stats.scanRange };
    audio.scan();
    // A comet in scan range outranks everything: one scan, one big data haul.
    const ev = world.activeEvent;
    if (ev && ev.kind === 'comet' && !ev.scanned) {
      const d = Math.hypot(ev.x - ship.x, ev.y - ship.y);
      if (d < stats.scanRange) {
        ev.scanned = true;
        const data = Math.round(EVENTS.cometData * stats.dataBonus);
        ship.dataCores += data;
        worldCtl.addLog(`Comet scanned mid-flight — pristine ice data. +${data} data cores.`, 'find');
        worldCtl.announce('Comet data secured', 3);
        audio.relic();
        return;
      }
    }
    // Derelict salvage: one scan strips the wreck for credits and data.
    // Same reach the hint bar promises (SHIP.salvageRange), scanner or not.
    const wreck = worldCtl.nearestWreck(ship.x, ship.y, SHIP.salvageRange);
    if (wreck) {
      wreck.salvaged = true;
      world.counters.salvaged += 1;
      ship.credits += wreck.credits;
      world.counters.creditsEarned += wreck.credits;
      ship.dataCores += wreck.data;
      worldCtl.addLog(`Salvaged derelict: +${wreck.credits} cr, +${wreck.data} data cores. (${world.counters.salvaged} wrecks)`, 'find');
      worldCtl.announce('Derelict salvaged', 3);
      audio.salvage();
      missions.check(world.counters, ship, worldCtl.addLog, worldCtl.announce);
      return;
    }
    // Scan the nearest *unscanned* world: a surveyed neighbour in range
    // must not eat the pulse meant for the fresh planet beside it.
    const planet = nearestOf((p) => !p.scanned, stats.scanRange);
    if (!planet) {
      const any = worldCtl.nearestPlanet(ship.x, ship.y, stats.scanRange);
      worldCtl.announce(any ? `${any.name} already surveyed` : 'Scan complete: nothing in range', 2.5);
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
    // Land on the nearest world that has a surface; a gas giant drifting
    // closer must not veto the landing next door.
    const planet = nearestOf((p) => p.landable, SHIP.landRange + 64);
    if (!planet) {
      const giant = nearestOf((p) => !p.landable, SHIP.landRange + 64);
      if (giant) worldCtl.announce('Gas giant — no surface. Skim the atmosphere for fuel.', 3);
      return;
    }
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
    if (planet.type === 'toxic') {
      // Corrosive air: the richest ore in the chart, paid for in hull.
      shipCtl.damage(TOXIC.damage);
      worldCtl.addLog(`Toxic atmosphere scorched the hull on ${planet.name} (-${TOXIC.damage} hull).`, 'danger');
      audio.alarm();
    }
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

  function stationPrices(station) {
    return {
      mineral: Math.max(1, Math.round(ECONOMY.mineralPrice * station.mineralMult)),
      data: Math.max(1, Math.round(ECONOMY.dataPrice * station.dataMult)),
    };
  }

  function doDockAction(key) {
    const prices = stationPrices(dockStation);
    if (key === '1') {
      if (ship.cargo <= 0) {
        worldCtl.announce('Cargo hold empty — nothing to sell', 2.5);
      } else {
        const gain = ship.cargo * prices.mineral;
        world.counters.mineralsSold += ship.cargo;
        ship.credits += gain;
        world.counters.creditsEarned += gain;
        worldCtl.addLog(`Sold minerals at ${dockStation.name} (${prices.mineral} cr/unit): +${gain} cr.`, 'info');
        ship.cargo = 0;
        audio.pickup();
      }
    } else if (key === '2') {
      if (ship.dataCores <= 0) {
        worldCtl.announce('No data cores aboard', 2.5);
      } else {
        const gain = ship.dataCores * prices.data;
        world.counters.dataSold += ship.dataCores;
        ship.credits += gain;
        world.counters.creditsEarned += gain;
        worldCtl.addLog(`Sold data cores at ${dockStation.name} (${prices.data} cr/unit): +${gain} cr.`, 'info');
        ship.dataCores = 0;
        audio.pickup();
      }
    } else if (key === '3') {
      const cost = 25 * ECONOMY.fuelPrice;
      if (ship.fuel >= SHIP.fuelMax) {
        worldCtl.announce('Fuel tank already full', 2.5);
      } else if (ship.credits < cost) {
        worldCtl.announce(`Refuel costs ${cost} cr — not enough credits`, 2.5);
      } else {
        ship.credits -= cost;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 25);
        audio.dock();
      }
    } else if (key === '4') {
      const cost = 25 * ECONOMY.repairPrice;
      if (ship.hull >= SHIP.hullMax) {
        worldCtl.announce('Hull already at full strength', 2.5);
      } else if (ship.credits < cost) {
        worldCtl.announce(`Repair costs ${cost} cr — not enough credits`, 2.5);
      } else {
        ship.credits -= cost;
        ship.hull = Math.min(SHIP.hullMax, ship.hull + 25);
        audio.dock();
      }
    } else {
      // Upgrade keys run 5-9, then 0 for the sixth berth.
      const index = key === '0' ? 5 : Number.parseInt(key, 10) - 5;
      const upgrade = UPGRADES[index];
      if (!upgrade) return;
      if (ship.upgrades.has(upgrade.id)) {
        worldCtl.announce(`${upgrade.name} already installed`, 2.5);
      } else if (ship.credits < upgrade.cost) {
        worldCtl.announce(`${upgrade.name} costs ${upgrade.cost} cr — not enough credits`, 2.5);
      } else {
        ship.credits -= upgrade.cost;
        ship.upgrades.add(upgrade.id);
        worldCtl.addLog(`Installed ${upgrade.name} at ${dockStation.name}.`, 'mission');
        audio.upgrade();
      }
    }
    missions.check(world.counters, ship, worldCtl.addLog, worldCtl.announce);
  }

  function scheduleNextEvent() {
    world.nextEventAt = world.time + EVENTS.minInterval + Math.random() * (EVENTS.maxInterval - EVENTS.minInterval);
  }

  function spawnEvent() {
    const kinds = ['flare', 'distress', 'comet'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    if (kind === 'flare') {
      world.activeEvent = { kind, until: world.time + EVENTS.flareDuration };
      worldCtl.addLog('Solar flare! Radiation is rising across the whole chart.', 'danger');
      worldCtl.announce('SOLAR FLARE — radiation rising', 5);
    } else if (kind === 'distress') {
      const ang = Math.random() * Math.PI * 2;
      const dist = 1400 + Math.random() * 1600;
      const x = Math.min(CHART.width - 300, Math.max(300, ship.x + Math.cos(ang) * dist));
      const y = Math.min(CHART.height - 300, Math.max(300, ship.y + Math.sin(ang) * dist));
      const reward = Math.round(EVENTS.distressReward[0] + Math.random() * (EVENTS.distressReward[1] - EVENTS.distressReward[0]));
      world.activeEvent = { kind, x, y, until: world.time + EVENTS.distressDuration, reward };
      worldCtl.addLog(`Distress beacon picked up, ${Math.round(Math.hypot(x - ship.x, y - ship.y))}u away. Rescue pays ${reward} cr.`, 'mission');
      worldCtl.announce('DISTRESS BEACON — fly to the marker', 5);
    } else {
      const ang = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 80;
      const x = Math.min(CHART.width - 300, Math.max(300, ship.x + Math.cos(ang) * 900));
      const y = Math.min(CHART.height - 300, Math.max(300, ship.y + Math.sin(ang) * 900));
      world.activeEvent = {
        kind,
        x,
        y,
        vx: Math.cos(ang + Math.PI / 2) * speed,
        vy: Math.sin(ang + Math.PI / 2) * speed,
        until: world.time + EVENTS.cometDuration,
        scanned: false,
      };
      worldCtl.addLog('Comet crossing the chart — scan it (E) for a pristine data haul.', 'mission');
      worldCtl.announce('COMET INBOUND — scan it for data', 5);
    }
    audio.event();
  }

  function stepEvent(dt) {
    if (!world.activeEvent) {
      if (world.time >= world.nextEventAt) spawnEvent();
      return;
    }
    const ev = world.activeEvent;
    if (ev.kind === 'flare') {
      // The whole chart glows: light radiation everywhere until it passes.
      shipCtl.damage(EVENTS.flareDps * dt);
    } else if (ev.kind === 'distress') {
      const d = Math.hypot(ev.x - ship.x, ev.y - ship.y);
      if (d < EVENTS.distressRange) {
        ship.credits += ev.reward;
        world.counters.creditsEarned += ev.reward;
        worldCtl.addLog(`Rescued the stranded crew — salvage rights paid ${ev.reward} cr.`, 'mission');
        worldCtl.announce(`Rescue complete: +${ev.reward} cr`, 4);
        audio.pickup();
        world.activeEvent = null;
        scheduleNextEvent();
        return;
      }
    }
    if (world.time >= ev.until) {
      if (ev.kind === 'flare') worldCtl.addLog('The solar flare has passed. Radiation back to normal.', 'info');
      if (ev.kind === 'distress') worldCtl.addLog('The distress beacon went silent — too late.', 'danger');
      if (ev.kind === 'comet') worldCtl.addLog(ev.scanned ? 'The comet sails on, its data already aboard.' : 'The comet slipped past unscanned.', 'info');
      world.activeEvent = null;
      scheduleNextEvent();
    }
  }

  function stepSkim(dt) {
    const stats = shipCtl.stats();
    // The nearest gas giant, not the nearest planet: a rocky neighbour
    // sharing the skim zone must not switch the scoop off.
    const planet = nearestOf((p) => p.type === 'gasgiant', SHIP.landRange + 80);
    if (!planet) return;
    const dist = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist > planet.radius + SKIM.pad || speed >= SKIM.maxSpeed) return;
    if (ship.fuel >= SHIP.fuelMax) return;
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + stats.skimRate * dt);
    if (!planet.skimmed) {
      planet.skimmed = true;
      world.counters.skimmed += 1;
      worldCtl.addLog(`Skimming ${planet.name} — scooping hydrogen from the upper atmosphere. (${world.counters.skimmed} giants skimmed)`, 'find');
      missions.check(world.counters, ship, worldCtl.addLog, worldCtl.announce);
    }
    if (world.time - lastSkimCueAt > 2.5) {
      lastSkimCueAt = world.time;
      audio.skim();
    }
  }

  function endRun(victory, reason) {
    endReason = reason;
    setScreen(victory ? SCREEN_VICTORY : SCREEN_OVER);
    // This transition is game-initiated, not player-initiated: a
    // burn-click already in flight can land in the gap after this frame
    // renders — too late for the flush above to see it. Hold a short
    // grace (45 frames, ~0.75 s) in which the end screen drains CONFIRM
    // instead of reloading, so that click cannot skip the screen before
    // the player has read it.
    endGraceFrames = 45;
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

    stepSkim(dt);
    stepEvent(dt);

    if (input.take(ACTION_SCAN)) doScan();
    if (input.take(ACTION_LAND)) doLand();
    if (input.take(ACTION_DOCK)) {
      const station = worldCtl.nearestStation(ship.x, ship.y, SHIP.dockRange);
      if (station) {
        dockStation = station;
        setScreen(SCREEN_DOCK);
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
    if (input.take(ACTION_CHART)) setScreen(SCREEN_CHART);
    if (input.take(ACTION_PAUSE)) setScreen(SCREEN_PAUSED);

    // Second layer under setScreen's flush: CONFIRM and the dock digits
    // mean nothing while flying, so drop them every step instead of
    // letting a burn-click (or a digit pressed mid-flight) sit in the
    // queue for the whole flight, one missed flush away from firing on
    // a later screen. Clicks meant for pause/chart/dock are queued on
    // those screens, where stepPlay never runs, so click-resume and
    // click-undock are unaffected.
    input.take(ACTION_CONFIRM);
    for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) input.takeKey(key);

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
        setScreen(SCREEN_PLAY);
      }
    } else if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepPlay(STEP);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.take(ACTION_PAUSE) || input.take(ACTION_CONFIRM)) setScreen(SCREEN_PLAY);
    } else if (screen === SCREEN_CHART) {
      if (input.take(ACTION_CHART) || input.take(ACTION_CONFIRM)) setScreen(SCREEN_PLAY);
    } else if (screen === SCREEN_DOCK) {
      for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) {
        if (input.takeKey(key)) doDockAction(key);
      }
      if (input.take(ACTION_DOCK) || input.take(ACTION_CONFIRM)) {
        setScreen(SCREEN_PLAY);
        dockStation = null;
      }
    } else if (screen === SCREEN_OVER || screen === SCREEN_VICTORY) {
      if (endGraceFrames > 0) {
        endGraceFrames -= 1;
        input.take(ACTION_CONFIRM);
      } else if (input.take(ACTION_CONFIRM)) {
        window.location.reload();
      }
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
