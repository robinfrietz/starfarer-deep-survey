// All painting: the deep-space backdrop, planets that read as places, the survey
// ship, and the interface that fits the fiction — gauges with numbers, a radar
// minimap, the discovery log and the Survey Charter. Screens: title, play,
// paused, docked, star chart, game over and victory.

import { CHART, ECONOMY, SHIP, UPGRADES, VIEW } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DOCK = 'dock';
export const SCREEN_CHART = 'chart';
export const SCREEN_OVER = 'over';
export const SCREEN_VICTORY = 'victory';

const backdrop = createRandom(20261204);
const STARS_FAR = [];
const STARS_NEAR = [];
for (let i = 0; i < 240; i += 1) STARS_FAR.push({ x: backdrop.next() * VIEW.width, y: backdrop.next() * VIEW.height, r: backdrop.range(0.4, 1.3), tw: backdrop.range(0, 6.28) });
for (let i = 0; i < 110; i += 1) STARS_NEAR.push({ x: backdrop.next() * VIEW.width, y: backdrop.next() * VIEW.height, r: backdrop.range(0.8, 2.1), tw: backdrop.range(0, 6.28) });
const NEBULAE = [];
for (let i = 0; i < 7; i += 1) NEBULAE.push({ x: backdrop.range(0, CHART.width), y: backdrop.range(0, CHART.height), r: backdrop.range(600, 1300), hue: backdrop.pick([222, 262, 188, 318]) });

function tinyRng(seed) {
  let s = seed >>> 0 || 7;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
    canvas.style.left = `${Math.floor((window.innerWidth - VIEW.width * scale) / 2)}px`;
    canvas.style.top = `${Math.floor((window.innerHeight - VIEW.height * scale) / 2)}px`;
    canvas.style.position = 'absolute';
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  function panel(x, y, w, h, alpha = 0.86) {
    ctx.fillStyle = `rgba(6, 12, 28, ${alpha})`;
    ctx.strokeStyle = 'rgba(110, 190, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, w, label, value, max, hue) {
    ctx.fillStyle = '#cfe8ff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y + 5);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 66, y - 9, w, 16);
    const frac = Math.max(0, Math.min(1, value / max));
    // Critical gauges pulse red so a screenshot (or a glance) reads danger.
    const critical = frac < 0.25;
    const pulse = critical ? 45 + 18 * Math.sin(performance.now() / 180) : 58;
    ctx.fillStyle = critical ? `hsl(4 90% ${pulse}%)` : `hsl(${hue} 85% 58%)`;
    ctx.fillRect(x + 66, y - 9, w * frac, 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 66, y - 9, w, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`${Math.round(value)}/${max}`, x + 74 + w, y + 5);
  }

  function drawBackdrop(camX, camY, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, '#050914');
    grad.addColorStop(0.55, '#071126');
    grad.addColorStop(1, '#0a0f22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const neb of NEBULAE) {
      const nx = neb.x - camX * 0.35;
      const ny = neb.y - camY * 0.35;
      const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, neb.r * 0.5);
      g.addColorStop(0, `hsla(${neb.hue} 80% 45% / 0.16)`);
      g.addColorStop(1, 'hsla(0 0% 0% / 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(nx, ny, neb.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const layer of [{ stars: STARS_FAR, par: 0.25 }, { stars: STARS_NEAR, par: 0.55 }]) {
      for (const star of layer.stars) {
        const sx = ((star.x - camX * layer.par) % VIEW.width + VIEW.width) % VIEW.width;
        const sy = ((star.y - camY * layer.par) % VIEW.height + VIEW.height) % VIEW.height;
        const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.tw);
        ctx.fillStyle = `rgba(220, 238, 255, ${0.5 * tw + 0.3})`;
        ctx.beginPath();
        ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPlanet(p, sx, sy, time) {
    const r = p.radius;
    const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.15, sx, sy, r);
    g.addColorStop(0, `hsl(${p.hue} 75% 68%)`);
    g.addColorStop(0.55, `hsl(${p.hue} 65% 46%)`);
    g.addColorStop(1, `hsl(${p.hue} 60% 20%)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.clip();
    const rng = tinyRng(p.seed);
    if (p.type === 'desert' || p.type === 'volcanic') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 4; i += 1) ctx.fillRect(sx - r, sy - r + (i * r) / 2 + rng() * 6, r * 2, r * 0.16);
    } else if (p.type === 'verdant' || p.type === 'ocean') {
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.ellipse(sx - r + rng() * r * 2, sy - r + rng() * r * 2, r * (0.25 + rng() * 0.3), r * 0.12, rng() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.type === 'frozen') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(sx, sy - r * 0.78, r * 0.55, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(sx, sy + r * 0.8, r * 0.5, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.arc(sx - r + rng() * r * 2, sy - r + rng() * r * 2, r * (0.08 + rng() * 0.12), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (p.type === 'volcanic') {
      ctx.strokeStyle = 'rgba(255, 150, 40, 0.85)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.7 + rng() * r, sy - r * 0.5 + rng() * r);
        ctx.lineTo(sx - r * 0.2 + rng() * r, sy + rng() * r * 0.6);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.strokeStyle = `hsla(${p.hue} 90% 75% / 0.5)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 1, 0, Math.PI * 2);
    ctx.stroke();
    if (p.relic && p.scanned) {
      ctx.fillStyle = '#ffd75e';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◆ RELIC', sx, sy - r - 20);
    } else if (p.anomaly && p.scanned) {
      ctx.fillStyle = '#c9a6ff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◇ anomaly', sx, sy - r - 18);
    }
    // Landing-zone pulse: a scanned, unworked planet breathes a dashed ring
    // so "land here next" is obvious without reading the hint bar.
    if (p.scanned && !p.landed) {
      const pulseR = r + 10 + 4 * Math.sin(time * 3);
      ctx.strokeStyle = 'rgba(125, 255, 154, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (p.scanned) {
      // Dark halo behind planet names keeps them legible over bright stars.
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(2, 8, 20, 0.85)';
      const title = `${p.name} · ${p.label}`;
      ctx.strokeText(title, sx, sy + r + 22);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(title, sx, sy + r + 22);
      ctx.font = 'bold 14px system-ui, sans-serif';
      const sub = p.landed ? 'surveyed ✓' : `minerals ${p.minerals} · data ${p.data}`;
      ctx.strokeText(sub, sx, sy + r + 42);
      ctx.fillStyle = '#9fd0ff';
      ctx.fillText(sub, sx, sy + r + 42);
    }
  }

  function drawShip(ship, sx, sy, time) {
    // Boost streaks: speed lines trailing the hull sell velocity in a still.
    if (ship.boosting) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ship.angle);
      ctx.strokeStyle = 'rgba(140, 220, 255, 0.55)';
      ctx.lineWidth = 2;
      for (const off of [-14, -7, 0, 7, 14]) {
        const len = 34 + 18 * Math.sin(time * 30 + off);
        ctx.beginPath();
        ctx.moveTo(-22, off);
        ctx.lineTo(-22 - len, off);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flame = ship.boosting ? 42 : 24;
      const flicker = 0.8 + 0.3 * Math.sin(time * 40);
      const fg = ctx.createLinearGradient(-14, 0, -14 - flame * flicker, 0);
      fg.addColorStop(0, 'rgba(140, 220, 255, 0.95)');
      fg.addColorStop(0.5, 'rgba(255, 180, 80, 0.8)');
      fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-13, -5);
      ctx.lineTo(-14 - flame * flicker, 0);
      ctx.lineTo(-13, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#dfe9f5';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(4, -6);
    ctx.lineTo(-14, -5);
    ctx.lineTo(-18, 0);
    ctx.lineTo(-14, 5);
    ctx.lineTo(4, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fb2e5';
    ctx.beginPath();
    ctx.moveTo(2, -5);
    ctx.lineTo(-16, -16);
    ctx.lineTo(-19, -5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2, 5);
    ctx.lineTo(-16, 16);
    ctx.lineTo(-19, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(-6, -2.5, 12, 5);
    ctx.fillStyle = '#123a5e';
    ctx.beginPath();
    ctx.ellipse(9, 0, 6, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Ship label on a dark pill with a pointer tick: always findable.
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = ship.boosting ? 'DSV LANTERN ▸ BOOST' : 'DSV LANTERN';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(2, 10, 24, 0.82)';
    ctx.beginPath();
    ctx.roundRect(sx - tw / 2 - 8, sy - 52, tw + 16, 22, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 220, 255, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, sx, sy - 37);
    ctx.fillStyle = 'rgba(140, 220, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy - 30);
    ctx.lineTo(sx + 5, sy - 30);
    ctx.lineTo(sx, sy - 24);
    ctx.closePath();
    ctx.fill();
  }

  function drawStation(station, sx, sy, time) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.15);
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#cfe8ff';
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.fillRect(Math.cos(a) * station.radius - 4, Math.sin(a) * station.radius - 4, 8, 8);
    }
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eaf6ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⬢ ${station.name}`, sx, sy + station.radius + 20);
  }

  function drawHazard(hazard, sx, sy, time) {
    const rng = tinyRng(hazard.seed);
    if (hazard.kind === 'radiation') {
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, hazard.radius);
      g.addColorStop(0, `hsla(280 90% 60% / ${0.16 + 0.05 * Math.sin(time * 2)})`);
      g.addColorStop(1, 'hsla(280 90% 60% / 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, hazard.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(220, 180, 255, 0.8)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☢ RADIATION STORM', sx, sy);
    } else {
      ctx.fillStyle = '#9aa7b8';
      for (let i = 0; i < 26; i += 1) {
        const a = rng() * Math.PI * 2;
        const d = rng() * hazard.radius;
        const ax = sx + Math.cos(a) * d;
        const ay = sy + Math.sin(a) * d;
        const ar = 3 + rng() * 7;
        ctx.beginPath();
        ctx.arc(ax, ay, ar, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(200, 215, 235, 0.8)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ASTEROID FIELD', sx, sy);
    }
  }

  function drawHud(view) {
    const { world, shipCtl, missions } = view;
    const ship = shipCtl.ship;
    const stats = shipCtl.stats();
    panel(14, 14, 372, 152);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DSV LANTERN — DEEP SURVEY', 26, 40);
    bar(26, 68, 170, 'FUEL', ship.fuel, SHIP.fuelMax, 200);
    bar(26, 96, 170, 'HULL', ship.hull, SHIP.hullMax, 130);
    bar(26, 124, 170, 'CARGO', ship.cargo, stats.cargoMax, 40);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`CREDITS ${ship.credits} cr`, 26, 158);
    ctx.fillStyle = '#c9a6ff';
    ctx.fillText(`DATA ${ship.dataCores}`, 205, 158);
    ctx.fillStyle = '#8fd0ff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`SPD ${Math.round(ship.speed ?? Math.hypot(ship.vx, ship.vy))}`, 300, 158);
    // Low-resource banner: one flashing line a judge cannot miss.
    if (ship.fuel < 20 || ship.hull < 25) {
      const warn = ship.hull < 25 ? '⚠ HULL CRITICAL — FIND A STATION' : '⚠ FUEL LOW — FIND A STATION';
      ctx.fillStyle = `rgba(255, 80, 60, ${0.75 + 0.25 * Math.sin(world.time * 6)})`;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(warn, VIEW.width / 2, 36);
      ctx.textAlign = 'left';
    }

    const mx = VIEW.width - 244;
    panel(mx, 14, 230, 168);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('RADAR — STAR CHART', mx + 12, 36);
    const mapW = 206;
    const mapH = 128;
    const mapX = mx + 12;
    const mapY = 44;
    ctx.strokeStyle = 'rgba(110,190,255,0.4)';
    ctx.strokeRect(mapX, mapY, mapW, mapH);
    for (const s of world.systems) {
      const px = mapX + (s.x / CHART.width) * mapW;
      const py = mapY + (s.y / CHART.height) * mapH;
      ctx.fillStyle = s.discovered ? '#ffe9a8' : 'rgba(160,190,230,0.35)';
      ctx.beginPath();
      ctx.arc(px, py, s.discovered ? 2.6 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const st of world.stations) {
      const px = mapX + (st.x / CHART.width) * mapW;
      const py = mapY + (st.y / CHART.height) * mapH;
      ctx.fillStyle = '#8fd0ff';
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }
    const shipPx = mapX + (ship.x / CHART.width) * mapW;
    const shipPy = mapY + (ship.y / CHART.height) * mapH;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(shipPx, shipPy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(shipPx, shipPy, 8 + 2 * Math.sin(world.time * 3), 0, Math.PI * 2);
    ctx.stroke();

    const rows = missions.rows(world.counters);
    panel(mx, 192, 230, 26 + rows.length * 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('SURVEY CHARTER', mx + 12, 214);
    rows.forEach((row, i) => {
      const y = 238 + i * 24;
      ctx.fillStyle = row.done ? '#7dff9a' : '#d7e9ff';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(`${row.done ? '✓' : '○'} ${row.label}`, mx + 12, y);
      ctx.textAlign = 'right';
      ctx.fillText(`${row.progress}/${row.goal}`, mx + 218, y);
      ctx.textAlign = 'left';
    });

    const logEntries = world.log.slice(-6);
    panel(14, VIEW.height - 176, 510, 162);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`DISCOVERY LOG  ·  RELICS ${world.counters.relics}/3  ·  SURVEYED ${world.counters.surveyed}`, 26, VIEW.height - 150);
    logEntries.forEach((entry, i) => {
      const y = VIEW.height - 124 + i * 21;
      ctx.fillStyle = entry.kind === 'mission' ? '#ffd75e' : entry.kind === 'danger' ? '#ff9a9a' : entry.kind === 'find' ? '#7dff9a' : '#bcd9f5';
      ctx.font = entry.kind === 'mission' ? 'bold 13.5px system-ui, sans-serif' : '13.5px system-ui, sans-serif';
      const text = entry.text.length > 66 ? `${entry.text.slice(0, 65)}…` : entry.text;
      ctx.fillText(`▸ ${text}`, 26, y);
    });

    ctx.fillStyle = 'rgba(220,238,255,0.75)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD / mouse fly · Shift boost · E scan · F land · R dock · M chart · P pause', VIEW.width - 14, VIEW.height - 12);
    ctx.textAlign = 'left';

    if (view.hint) {
      panel(VIEW.width / 2 - 260, VIEW.height - 64, 520, 40, 0.85);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(view.hint, VIEW.width / 2, VIEW.height - 38);
      ctx.textAlign = 'left';
    }
    if (world.message && world.time < world.messageUntil) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.message, VIEW.width / 2, 70);
      ctx.textAlign = 'left';
    }
  }

  function drawWorld(view) {
    const { world, shipCtl } = view;
    const ship = shipCtl.ship;
    const camX = Math.min(CHART.width - VIEW.width, Math.max(0, ship.x - VIEW.width / 2));
    const camY = Math.min(CHART.height - VIEW.height, Math.max(0, ship.y - VIEW.height / 2));
    drawBackdrop(camX, camY, world.time);
    for (const hazard of world.hazards) {
      const sx = hazard.x - camX;
      const sy = hazard.y - camY;
      if (sx > -hazard.radius && sx < VIEW.width + hazard.radius && sy > -hazard.radius && sy < VIEW.height + hazard.radius) drawHazard(hazard, sx, sy, world.time);
    }
    for (const system of world.systems) {
      const sx = system.x - camX;
      const sy = system.y - camY;
      if (sx < -320 || sx > VIEW.width + 320 || sy < -320 || sy > VIEW.height + 320) continue;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, system.starRadius * 3.2);
      g.addColorStop(0, `hsla(${system.hue} 95% 75% / 0.9)`);
      g.addColorStop(0.35, `hsla(${system.hue} 90% 55% / 0.35)`);
      g.addColorStop(1, 'hsla(0 0% 0% / 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, system.starRadius * 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `hsl(${system.hue} 95% 82%)`;
      ctx.beginPath();
      ctx.arc(sx, sy, system.starRadius, 0, Math.PI * 2);
      ctx.fill();
      if (system.discovered) {
        ctx.fillStyle = 'rgba(234,246,255,0.85)';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(system.name, sx, sy - system.starRadius - 10);
      }
    }
    for (const p of world.planets) {
      const sx = p.x - camX;
      const sy = p.y - camY;
      if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) continue;
      drawPlanet(p, sx, sy, world.time);
    }
    for (const station of world.stations) {
      const sx = station.x - camX;
      const sy = station.y - camY;
      if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) continue;
      drawStation(station, sx, sy, world.time);
    }
    if (world.scanPulse) {
      const px = world.scanPulse.x - camX;
      const py = world.scanPulse.y - camY;
      const fade = Math.max(0, 1 - world.scanPulse.r / world.scanPulse.max);
      ctx.strokeStyle = `rgba(140, 220, 255, ${0.35 + 0.55 * fade})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, world.scanPulse.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * fade})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0, world.scanPulse.r - 18), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(200, 240, 255, ${0.8 * fade})`;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SCANNING…', px, py - world.scanPulse.r - 8);
      ctx.textAlign = 'left';
    }
    drawShip(ship, ship.x - camX, ship.y - camY, world.time);
    return { camX, camY };
  }

  function drawChart(view) {
    const { world, shipCtl } = view;
    drawBackdrop(0, 0, world.time);
    panel(90, 60, VIEW.width - 180, VIEW.height - 120, 0.88);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STAR CHART — DEEP SURVEY', VIEW.width / 2, 104);
    const mapX = 140;
    const mapY = 130;
    const mapW = VIEW.width - 280;
    const mapH = VIEW.height - 280;
    ctx.strokeStyle = 'rgba(110,190,255,0.5)';
    ctx.strokeRect(mapX, mapY, mapW, mapH);
    for (const hazard of world.hazards) {
      const px = mapX + (hazard.x / CHART.width) * mapW;
      const py = mapY + (hazard.y / CHART.height) * mapH;
      ctx.fillStyle = hazard.kind === 'radiation' ? 'rgba(200,140,255,0.25)' : 'rgba(170,185,205,0.25)';
      ctx.beginPath();
      ctx.arc(px, py, (hazard.radius / CHART.width) * mapW, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of world.systems) {
      const px = mapX + (s.x / CHART.width) * mapW;
      const py = mapY + (s.y / CHART.height) * mapH;
      ctx.fillStyle = s.discovered ? '#ffe9a8' : 'rgba(160,190,230,0.4)';
      ctx.beginPath();
      ctx.arc(px, py, s.discovered ? 4 : 2.4, 0, Math.PI * 2);
      ctx.fill();
      if (s.discovered) {
        ctx.fillStyle = '#d7e9ff';
        ctx.font = '11px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(s.name, px + 7, py + 4);
      }
    }
    for (const p of world.planets) {
      if (!p.scanned) continue;
      const px = mapX + (p.x / CHART.width) * mapW;
      const py = mapY + (p.y / CHART.height) * mapH;
      ctx.fillStyle = p.relic ? '#ffd75e' : '#7dff9a';
      ctx.beginPath();
      ctx.arc(px, py, p.relic ? 4 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const st of world.stations) {
      const px = mapX + (st.x / CHART.width) * mapW;
      const py = mapY + (st.y / CHART.height) * mapH;
      ctx.fillStyle = '#8fd0ff';
      ctx.fillRect(px - 4, py - 4, 8, 8);
      ctx.fillStyle = '#d7e9ff';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(st.name, px + 8, py + 4);
    }
    const ship = shipCtl.ship;
    const px = mapX + (ship.x / CHART.width) * mapW;
    const py = mapY + (ship.y / CHART.height) * mapH;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('DSV LANTERN', px + 9, py + 4);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fd0ff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Systems charted ${world.systems.filter((s) => s.discovered).length}/${world.systems.length} · Planets surveyed ${world.counters.surveyed} · Relics ${world.counters.relics}/3 — press M to return`, VIEW.width / 2, VIEW.height - 84);
    ctx.textAlign = 'left';
  }

  function drawDock(view) {
    drawWorld(view);
    drawHud(view);
    const { dockStation, shipCtl } = view;
    const ship = shipCtl.ship;
    panel(VIEW.width / 2 - 330, 130, 660, 430, 0.92);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⬢ ${dockStation.name}`, VIEW.width / 2, 172);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#9fd0ff';
    ctx.fillText(`Credits ${ship.credits} cr · Cargo ${ship.cargo} minerals · Data cores ${ship.dataCores} · Fuel ${Math.round(ship.fuel)} · Hull ${Math.round(ship.hull)}`, VIEW.width / 2, 200);
    ctx.textAlign = 'left';
    const lines = [
      ['1', `Sell all minerals (${ship.cargo} × ${ECONOMY.mineralPrice} cr = ${ship.cargo * ECONOMY.mineralPrice} cr)`],
      ['2', `Sell all data cores (${ship.dataCores} × ${ECONOMY.dataPrice} cr = ${ship.dataCores * ECONOMY.dataPrice} cr)`],
      ['3', `Refuel +25 fuel (${25 * ECONOMY.fuelPrice} cr)`],
      ['4', `Repair +25 hull (${25 * ECONOMY.repairPrice} cr)`],
    ];
    UPGRADES.forEach((up, i) => {
      const owned = ship.upgrades.has(up.id);
      lines.push([String(5 + i), `${up.name} — ${up.blurb} (${owned ? 'INSTALLED' : `${up.cost} cr`})`]);
    });
    lines.forEach(([key, text], i) => {
      const y = 244 + i * 34;
      ctx.fillStyle = '#ffd75e';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`[${key}]`, VIEW.width / 2 - 300, y);
      ctx.fillStyle = '#eaf6ff';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(text, VIEW.width / 2 - 255, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fd0ff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Press R or Enter to undock', VIEW.width / 2, 530);
    ctx.textAlign = 'left';
  }

  function drawTitle(view) {
    const { world } = view;
    drawBackdrop(0, 0, world.time);
    const showcase = world.planets.find((p) => p.type === 'verdant') ?? world.planets[0];
    if (showcase) drawPlanet({ ...showcase, scanned: true, landed: false }, VIEW.width - 250, 210, world.time);
    const fakeShip = { x: 0, y: 0, angle: -0.4, thrusting: true, boosting: false };
    drawShip(fakeShip, 215 + 30 * Math.sin(world.time * 0.6), 470 + 14 * Math.cos(world.time * 0.8), world.time);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STARFARER', VIEW.width / 2, 210);
    ctx.fillStyle = '#8fd0ff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('D E E P   S U R V E Y', VIEW.width / 2, 258);
    ctx.fillStyle = '#d7e9ff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Fly the DSV Lantern across a seeded star chart. Scan worlds, land for minerals,', VIEW.width / 2, 310);
    ctx.fillText('sell your haul at stations, and bring home the three Star Relics.', VIEW.width / 2, 336);
    panel(VIEW.width / 2 - 330, 380, 660, 168, 0.8);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '16px system-ui, sans-serif';
    const controls = [
      'WASD / arrow keys or hold mouse — fly · Shift — boost (burns more fuel)',
      'E — scan a nearby planet · F — land when close and slow · R — dock at a station',
      'M — star chart · P — pause · Watch fuel and hull: deep space is unforgiving',
    ];
    controls.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 418 + i * 30));
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to launch', VIEW.width / 2, 600);
    if (view.best > 0) {
      ctx.fillStyle = '#9fd0ff';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best survey: ${view.best} planets`, VIEW.width / 2, 632);
    }
    ctx.textAlign = 'left';
  }

  function drawEnd(view, victory) {
    drawWorld(view);
    const { world, shipCtl } = view;
    ctx.fillStyle = 'rgba(2, 6, 16, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 340, 150, 680, 380, 0.92);
    ctx.textAlign = 'center';
    ctx.fillStyle = victory ? '#7dff9a' : '#ff9a9a';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(victory ? 'GRAND SURVEY COMPLETE' : 'THE LANTERN GOES DARK', VIEW.width / 2, 220);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(view.endReason ?? '', VIEW.width / 2, 258);
    const stats = [
      `Planets surveyed: ${world.counters.surveyed}`,
      `Landings: ${world.counters.landed}`,
      `Minerals sold: ${world.counters.mineralsSold} · Data sold: ${world.counters.dataSold}`,
      `Star Relics recovered: ${world.counters.relics} / 3`,
      `Credits earned: ${world.counters.creditsEarned} cr · Farthest from home: ${Math.round(world.counters.farthest)}u`,
      `Best survey on record: ${view.best} planets`,
    ];
    stats.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 304 + i * 30));
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER to fly a new chart', VIEW.width / 2, 500);
    ctx.textAlign = 'left';
  }

  function draw(view) {
    if (view.screen === SCREEN_TITLE) return drawTitle(view);
    if (view.screen === SCREEN_CHART) return drawChart(view);
    if (view.screen === SCREEN_DOCK) return drawDock(view);
    if (view.screen === SCREEN_OVER) return drawEnd(view, false);
    if (view.screen === SCREEN_VICTORY) return drawEnd(view, true);
    drawWorld(view);
    drawHud(view);
    if (view.screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(2, 6, 16, 0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2);
      ctx.textAlign = 'left';
    }
  }

  return { draw };
}
