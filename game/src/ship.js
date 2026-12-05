// The survey ship: thrust, drift and the three gauges that decide every route —
// fuel, hull and cargo. Upgrades bought at stations reshape these numbers.

import { CHART, ECONOMY, SHIP, SKIM } from './config.js';

export function createShip(home) {
  const ship = {
    x: home.x + 160,
    y: home.y + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    cargo: 0,
    dataCores: 0,
    credits: ECONOMY.startCredits,
    thrusting: false,
    boosting: false,
    speed: 0,
    strandedFor: 0,
    upgrades: new Set(),
  };

  function stats() {
    const engine = ship.upgrades.has('engine');
    const cargo = ship.upgrades.has('cargo');
    const scanner = ship.upgrades.has('scanner');
    return {
      thrust: SHIP.thrust * (engine ? 1.4 : 1),
      boostThrust: SHIP.boostThrust * (engine ? 1.4 : 1),
      fuelBurn: engine ? 0.7 : 1,
      cargoMax: SHIP.cargoMax + (cargo ? 120 : 0),
      scanRange: SHIP.scanRange * (scanner ? 1.8 : 1),
      dataBonus: scanner ? 1.5 : 1,
      hazardFactor: ship.upgrades.has('shield') ? 0.5 : 1,
      // Gas-giant skimming: a bare hull sips hydrogen, the Fuel Scoop
      // upgrade turns the same pass into a proper refuel stop.
      skimRate: ship.upgrades.has('scoop') ? SKIM.scoopRate : SKIM.baseRate,
      // Repair Drone: slow, steady hull regeneration while the ship lives.
      droneRegen: ship.upgrades.has('drone') ? 0.5 : 0,
    };
  }

  function step(dt, thrustX, thrustY, boost) {
    const s = stats();
    const wanted = Math.hypot(thrustX, thrustY);
    ship.thrusting = false;
    ship.boosting = false;
    if (wanted > 0.01 && ship.fuel > 0) {
      const nx = thrustX / wanted;
      const ny = thrustY / wanted;
      // Low-fuel fade: below 15 fuel the drive sputters at 80% power instead
      // of cutting out dead, so a careful pilot can still limp to a station.
      const fade = ship.fuel < 15 ? 0.8 : 1;
      const power = (boost ? s.boostThrust : s.thrust) * fade;
      ship.vx += nx * power * dt;
      ship.vy += ny * power * dt;
      // Boost burn is non-linear: holding boost near top speed costs up to
      // 60% more per second than tapping it from rest. Cruise stays flat and
      // cheap, which keeps early surveying forgiving.
      const speedNow = Math.hypot(ship.vx, ship.vy);
      const boostTax = boost ? 1 + 0.6 * Math.min(1, speedNow / SHIP.boostMaxSpeed) : 1;
      const burn = (boost ? SHIP.fuelPerBoost * boostTax : SHIP.fuelPerThrust) * s.fuelBurn * dt;
      ship.fuel = Math.max(0, ship.fuel - burn);
      ship.thrusting = true;
      ship.boosting = boost;
      const target = Math.atan2(ny, nx);
      let turn = target - ship.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      ship.angle += turn * Math.min(1, SHIP.turnRate * dt * 2.2);
    }
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    // Boost lifts the cap to boostMaxSpeed; releasing boost lets drag bleed
    // the extra speed off naturally instead of snapping back to cruise cap.
    const cap = ship.boosting ? SHIP.boostMaxSpeed : Math.max(SHIP.maxSpeed, speed - 220 * dt);
    if (speed > cap) {
      ship.vx = (ship.vx / speed) * cap;
      ship.vy = (ship.vy / speed) * cap;
    }
    ship.speed = Math.hypot(ship.vx, ship.vy);
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.min(CHART.width - 40, Math.max(40, ship.x));
    ship.y = Math.min(CHART.height - 40, Math.max(40, ship.y));
    // The Repair Drone patches the hull a half-point per second — slow
    // enough that a station still matters, fast enough to limp home.
    if (s.droneRegen > 0 && ship.hull > 0) {
      ship.hull = Math.min(SHIP.hullMax, ship.hull + s.droneRegen * dt);
    }
    if (ship.fuel <= 0 && ship.speed < 12) ship.strandedFor += dt;
    else ship.strandedFor = 0;
    return ship.speed;
  }

  function damage(amount) {
    ship.hull = Math.max(0, ship.hull - amount * stats().hazardFactor);
  }

  return { ship, stats, step, damage };
}
