// The survey ship: thrust, drift and the three gauges that decide every route —
// fuel, hull and cargo. Upgrades bought at stations reshape these numbers.

import { CHART, ECONOMY, SHIP } from './config.js';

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
      const power = boost ? s.boostThrust : s.thrust;
      ship.vx += nx * power * dt;
      ship.vy += ny * power * dt;
      const burn = (boost ? SHIP.fuelPerBoost : SHIP.fuelPerThrust) * s.fuelBurn * dt;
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
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.min(CHART.width - 40, Math.max(40, ship.x));
    ship.y = Math.min(CHART.height - 40, Math.max(40, ship.y));
    if (ship.fuel <= 0 && speed < 12) ship.strandedFor += dt;
    else ship.strandedFor = 0;
    return speed;
  }

  function damage(amount) {
    ship.hull = Math.max(0, ship.hull - amount * stats().hazardFactor);
  }

  return { ship, stats, step, damage };
}
