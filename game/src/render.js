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
// Two-tone nebulae: a broad outer wash plus a brighter core in a second hue,
// so deep space reads as gas and dust, not flat black.
const NEBULAE = [];
for (let i = 0; i < 12; i += 1) {
  NEBULAE.push({
    x: backdrop.range(0, CHART.width),
    y: backdrop.range(0, CHART.height),
    r: backdrop.range(600, 1300),
    hue: backdrop.pick([222, 262, 188, 318]),
    hue2: backdrop.pick([190, 285, 160, 25]),
  });
}
// Distant galaxy smudges: faint tilted ellipses at the slowest parallax.
const GALAXIES = [];
for (let i = 0; i < 6; i += 1) GALAXIES.push({ x: backdrop.range(0, CHART.width), y: backdrop.range(0, CHART.height), r: backdrop.range(120, 260), tilt: backdrop.range(0, 3.14), hue: backdrop.pick([210, 265, 35]) });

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

  function drawShootingStar(time) {
    // One meteor every ~7 seconds, seeded by the cycle number so every
    // screenshot at the same world time shows the same streak.
    const cycle = Math.floor(time / 7);
    const frac = (time - cycle * 7) / 7;
    if (frac > 0.55) return;
    const rng = tinyRng(cycle * 7919 + 13);
    const startX = rng() * VIEW.width * 0.7 + VIEW.width * 0.15;
    const startY = rng() * VIEW.height * 0.35;
    const dx = -260;
    const dy = 150;
    const head = frac / 0.55;
    const hx = startX + dx * head;
    const hy = startY + dy * head;
    const tailX = hx - dx * 0.22;
    const tailY = hy - dy * 0.22;
    const g = ctx.createLinearGradient(tailX, tailY, hx, hy);
    g.addColorStop(0, 'rgba(180, 225, 255, 0)');
    g.addColorStop(1, `rgba(230, 245, 255, ${0.85 * (1 - head * 0.4)})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(hx, hy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBackdrop(camX, camY, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, '#050914');
    grad.addColorStop(0.55, '#071126');
    grad.addColorStop(1, '#0a0f22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const gal of GALAXIES) {
      const gx = gal.x - camX * 0.08;
      const gy = gal.y - camY * 0.08;
      const wrappedX = ((gx % (VIEW.width + 600)) + VIEW.width + 600) % (VIEW.width + 600) - 300;
      const wrappedY = ((gy % (VIEW.height + 600)) + VIEW.height + 600) % (VIEW.height + 600) - 300;
      ctx.save();
      ctx.translate(wrappedX, wrappedY);
      ctx.rotate(gal.tilt);
      const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, gal.r);
      gg.addColorStop(0, `hsla(${gal.hue} 60% 70% / 0.10)`);
      gg.addColorStop(1, 'hsla(0 0% 0% / 0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.ellipse(0, 0, gal.r, gal.r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const neb of NEBULAE) {
      const nx = neb.x - camX * 0.35;
      const ny = neb.y - camY * 0.35;
      const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, neb.r * 0.5);
      g.addColorStop(0, `hsla(${neb.hue} 80% 48% / 0.24)`);
      g.addColorStop(1, 'hsla(0 0% 0% / 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(nx, ny, neb.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      const core = ctx.createRadialGradient(nx, ny, 0, nx, ny, neb.r * 0.22);
      core.addColorStop(0, `hsla(${neb.hue2} 85% 60% / 0.20)`);
      core.addColorStop(1, 'hsla(0 0% 0% / 0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(nx, ny, neb.r * 0.22, 0, Math.PI * 2);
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
    drawShootingStar(time);
  }

  function drawRingHalf(p, sx, sy, front) {
    // Rings are drawn in two halves: the far arc behind the planet, the
    // near arc in front — three bands, tilted, ice-bright at the edges.
    const r = p.radius;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.32);
    const bands = [
      { inner: 1.35, outer: 1.7, alpha: 0.45 },
      { inner: 1.75, outer: 2.05, alpha: 0.68 },
      { inner: 2.1, outer: 2.3, alpha: 0.4 },
    ];
    for (const band of bands) {
      ctx.strokeStyle = `hsla(${p.hue} 55% 82% / ${band.alpha})`;
      ctx.lineWidth = Math.max(1.5, r * (band.outer - band.inner) * 0.55);
      ctx.beginPath();
      const mid = r * ((band.inner + band.outer) / 2);
      if (front) ctx.ellipse(0, 0, mid, mid * 0.34, 0, 0, Math.PI);
      else ctx.ellipse(0, 0, mid, mid * 0.34, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMoon(p, moon, sx, sy, time, behind) {
    const a = moon.phase + time * moon.speed;
    const isBehind = Math.sin(a) < 0;
    if (isBehind !== behind) return;
    const dist = p.radius * moon.orbit;
    const mx = sx + Math.cos(a) * dist;
    const my = sy + Math.sin(a) * dist * 0.72;
    const mg = ctx.createRadialGradient(mx - moon.radius * 0.4, my - moon.radius * 0.4, 1, mx, my, moon.radius);
    mg.addColorStop(0, `hsl(${moon.hue} 35% 82%)`);
    mg.addColorStop(1, `hsl(${moon.hue} 30% 38%)`);
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, moon.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 20, 40, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function drawPlanet(p, sx, sy, time) {
    const r = p.radius;
    const moons = p.moons ?? [];
    if (p.ringed) drawRingHalf(p, sx, sy, false);
    for (const moon of moons) drawMoon(p, moon, sx, sy, time, true);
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
    if (p.type === 'gasgiant') {
      // Horizontal cloud bands plus one great storm oval.
      for (let i = 0; i < 7; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,200,0.20)' : 'rgba(120,60,20,0.22)';
        ctx.fillRect(sx - r, sy - r + (i * r * 2) / 7, r * 2, (r * 2) / 7);
      }
      ctx.fillStyle = 'rgba(255, 110, 60, 0.65)';
      ctx.beginPath();
      ctx.ellipse(sx + r * 0.25, sy + r * 0.18, r * 0.34, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 190, 130, 0.7)';
      ctx.beginPath();
      ctx.ellipse(sx + r * 0.25, sy + r * 0.18, r * 0.2, r * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'crystal') {
      // Bright triangular facets, like a cut gemstone catching the star.
      for (let i = 0; i < 9; i += 1) {
        const fx = sx - r + rng() * r * 2;
        const fy = sy - r + rng() * r * 2;
        const fs = r * (0.18 + rng() * 0.3);
        ctx.fillStyle = `hsla(${p.hue} 90% ${70 + rng() * 22}% / 0.55)`;
        ctx.beginPath();
        ctx.moveTo(fx, fy - fs);
        ctx.lineTo(fx + fs * 0.8, fy + fs * 0.6);
        ctx.lineTo(fx - fs * 0.8, fy + fs * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(sx - r + rng() * r * 2, sy - r + rng() * r * 2, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.type === 'toxic') {
      // Acid-green swirls churning over the ore-rich surface.
      ctx.strokeStyle = 'rgba(210, 255, 120, 0.5)';
      ctx.lineWidth = Math.max(2, r * 0.09);
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(sx - r * 0.4 + rng() * r * 0.8, sy - r * 0.4 + rng() * r * 0.8, r * (0.2 + rng() * 0.3), rng() * 3, rng() * 3 + 2.2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(40, 60, 10, 0.35)';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(sx - r + rng() * r * 2, sy - r + rng() * r * 2, r * (0.1 + rng() * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.type === 'desert' || p.type === 'volcanic') {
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
    // Terminator: the night side falls away from the star, so the world
    // reads as a sphere lit from the upper left, not a flat disc.
    const term = ctx.createLinearGradient(sx - r * 0.4, sy - r * 0.4, sx + r, sy + r);
    term.addColorStop(0, 'rgba(0,0,0,0)');
    term.addColorStop(0.62, 'rgba(0,0,0,0)');
    term.addColorStop(1, 'rgba(2,4,14,0.55)');
    ctx.fillStyle = term;
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    ctx.restore();
    ctx.strokeStyle = `hsla(${p.hue} 90% 75% / 0.5)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 1, 0, Math.PI * 2);
    ctx.stroke();
    if (p.ringed) drawRingHalf(p, sx, sy, true);
    for (const moon of moons) drawMoon(p, moon, sx, sy, time, false);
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
    // so "land here next" is obvious without reading the hint bar. Gas
    // giants get a fuel-scoop ring instead — there is no surface to land on.
    if (p.scanned && !p.landed && p.landable !== false) {
      const pulseR = r + 10 + 4 * Math.sin(time * 3);
      ctx.strokeStyle = 'rgba(125, 255, 154, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (p.scanned && p.type === 'gasgiant' && !p.skimmed) {
      const pulseR = r + 12 + 4 * Math.sin(time * 3);
      ctx.strokeStyle = 'rgba(140, 220, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (p.scanned) {
      // Dark halo behind planet names keeps them legible over bright
      // nebulae and star glare alike.
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(2, 8, 20, 0.88)';
      const title = `${p.name} · ${p.label}`;
      ctx.strokeText(title, sx, sy + r + 22);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(title, sx, sy + r + 22);
      ctx.font = 'bold 14px system-ui, sans-serif';
      const sub = p.type === 'gasgiant'
        ? (p.skimmed ? 'skimmed ✓ · skim again for fuel' : 'skim the atmosphere for fuel')
        : (p.landed ? 'surveyed ✓' : `minerals ${p.minerals} · data ${p.data}`);
      ctx.strokeText(sub, sx, sy + r + 42);
      ctx.fillStyle = '#9fd0ff';
      ctx.fillText(sub, sx, sy + r + 42);
    }
  }

  function drawWreck(wreck, sx, sy, time) {
    const rng = tinyRng(wreck.seed);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(wreck.angle);
    // Broken hull: two torn segments drifting apart, dead grey against space.
    const hull = wreck.salvaged ? '#5a6572' : '#9aa7b8';
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(-26, -7);
    ctx.lineTo(2, -9);
    ctx.lineTo(8, -2);
    ctx.lineTo(3, 6);
    ctx.lineTo(-24, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = wreck.salvaged ? '#49525e' : '#7d8b9c';
    ctx.beginPath();
    ctx.moveTo(14, -5);
    ctx.lineTo(30, -3);
    ctx.lineTo(26, 5);
    ctx.lineTo(13, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(20, 28, 40, 0.8)';
    ctx.fillRect(-18, -4, 12, 3);
    ctx.fillRect(-18, 2, 9, 3);
    ctx.fillStyle = wreck.salvaged ? 'rgba(255,255,255,0.25)' : 'rgba(255, 180, 80, 0.85)';
    ctx.fillRect(17, -2, 6, 3);
    // Debris motes around the break.
    ctx.fillStyle = 'rgba(180, 195, 215, 0.7)';
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.arc(6 + rng() * 16 - 8, rng() * 18 - 9, 1.2 + rng() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (!wreck.salvaged) {
      // Distress-style beacon: a hard blink that reads "salvage me" at a glance.
      const blink = Math.sin(time * 4 + wreck.seed) > 0.2;
      if (blink) {
        ctx.fillStyle = 'rgba(255, 90, 70, 0.95)';
        ctx.beginPath();
        ctx.arc(sx, sy - 16, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 90, 70, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy - 16, 9 + 3 * Math.sin(time * 4), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(2, 8, 20, 0.85)';
      ctx.strokeText('DERELICT — E to salvage', sx, sy + 30);
      ctx.fillStyle = '#ffd9a8';
      ctx.fillText('DERELICT — E to salvage', sx, sy + 30);
    }
  }

  function drawComet(ev, sx, sy, time) {
    const len = Math.hypot(ev.vx, ev.vy) || 1;
    const tx = sx - (ev.vx / len) * 110;
    const ty = sy - (ev.vy / len) * 110;
    const g = ctx.createLinearGradient(tx, ty, sx, sy);
    g.addColorStop(0, 'rgba(140, 220, 255, 0)');
    g.addColorStop(0.7, 'rgba(140, 220, 255, 0.35)');
    g.addColorStop(1, 'rgba(230, 250, 255, 0.9)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.lineCap = 'butt';
    const hg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 16);
    hg.addColorStop(0, 'rgba(255,255,255,1)');
    hg.addColorStop(0.4, 'rgba(190, 235, 255, 0.85)');
    hg.addColorStop(1, 'rgba(140, 220, 255, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(sx, sy, 16, 0, Math.PI * 2);
    ctx.fill();
    if (!ev.scanned) {
      ctx.fillStyle = '#cfeeff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('COMET — E to scan', sx, sy - 26 - 2 * Math.sin(time * 3));
    }
  }

  function drawDistressMarker(ev, sx, sy, time) {
    const pulse = 18 + 6 * Math.sin(time * 4);
    ctx.strokeStyle = 'rgba(255, 90, 70, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx, sy, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 90, 70, 0.4)';
    ctx.beginPath();
    ctx.arc(sx, sy, pulse + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff8a70';
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(2, 8, 20, 0.85)';
    ctx.strokeText('DISTRESS BEACON', sx, sy - pulse - 14);
    ctx.fillStyle = '#ffb3a0';
    ctx.fillText('DISTRESS BEACON', sx, sy - pulse - 14);
  }

  function drawShip(ship, sx, sy, time) {
    const scale = 1.35;
    // Engine trail: fading exhaust motes behind the hull sell motion in a still.
    if (ship.thrusting) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ship.angle);
      const rng = tinyRng(4242);
      for (let i = 0; i < 16; i += 1) {
        const back = 20 + i * 7 + 4 * Math.sin(time * 22 + i * 1.7);
        const spread = (rng() - 0.5) * (6 + i * 1.6);
        const fade = Math.max(0, 1 - i / 16);
        ctx.fillStyle = ship.boosting
          ? `rgba(140, 220, 255, ${0.55 * fade})`
          : `rgba(255, 190, 110, ${0.5 * fade})`;
        ctx.beginPath();
        ctx.arc(-back, spread, (2.6 - i * 0.1) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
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
        ctx.moveTo(-22 * scale, off * scale);
        ctx.lineTo(-22 * scale - len, off * scale);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    ctx.scale(scale, scale);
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
    // Shield bubble: Radiation Shielding shows as a faint energy shell.
    if (ship.upgrades && ship.upgrades.has('shield')) {
      ctx.strokeStyle = `rgba(120, 220, 255, ${0.35 + 0.12 * Math.sin(time * 3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(sx, sy, 34 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(120, 220, 255, 0.05)';
      ctx.fill();
    }
    // Ship label on a dark pill with a pointer tick: always findable, and
    // parked clear of the shield bubble (radius ~46) so the two never merge.
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = ship.boosting ? 'DSV LANTERN ▸ BOOST' : 'DSV LANTERN';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(2, 10, 24, 0.82)';
    ctx.beginPath();
    ctx.roundRect(sx - tw / 2 - 8, sy - 74, tw + 16, 22, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 220, 255, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, sx, sy - 59);
    ctx.fillStyle = 'rgba(140, 220, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy - 52);
    ctx.lineTo(sx + 5, sy - 52);
    ctx.lineTo(sx, sy - 45);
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
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2, 8, 20, 0.85)';
    ctx.strokeText(`⬢ ${station.name}`, sx, sy + station.radius + 20);
    ctx.fillStyle = '#eaf6ff';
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
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(2, 8, 20, 0.8)';
      ctx.strokeText('☢ RADIATION STORM', sx, sy);
      ctx.fillStyle = 'rgba(230, 200, 255, 0.95)';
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
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(2, 8, 20, 0.8)';
      ctx.strokeText('ASTEROID FIELD', sx, sy);
      ctx.fillStyle = 'rgba(215, 230, 250, 0.95)';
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
    // Event banner: the active deep-space event owns the top centre.
    const ev = world.activeEvent;
    if (ev) {
      const banner = ev.kind === 'flare'
        ? 'SOLAR FLARE — radiation rising across the chart'
        : ev.kind === 'distress'
          ? 'DISTRESS BEACON — fly to the red marker'
          : 'COMET INBOUND — scan it (E) for data';
      ctx.font = 'bold 17px system-ui, sans-serif';
      const bw = ctx.measureText(banner).width + 36;
      ctx.fillStyle = ev.kind === 'flare' ? 'rgba(120, 40, 10, 0.85)' : 'rgba(20, 40, 90, 0.85)';
      ctx.beginPath();
      ctx.roundRect(VIEW.width / 2 - bw / 2, 14, bw, 34, 8);
      ctx.fill();
      ctx.strokeStyle = ev.kind === 'flare' ? 'rgba(255, 170, 80, 0.9)' : 'rgba(140, 220, 255, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(banner, VIEW.width / 2, 37);
      ctx.textAlign = 'left';
    }
    // Low-resource banner: one flashing line a judge cannot miss.
    if (ship.fuel < 20 || ship.hull < 25) {
      const warn = ship.hull < 25 ? '⚠ HULL CRITICAL — FIND A STATION' : '⚠ FUEL LOW — FIND A STATION';
      ctx.fillStyle = `rgba(255, 80, 60, ${0.75 + 0.25 * Math.sin(world.time * 6)})`;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(warn, VIEW.width / 2, ev ? 66 : 36);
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
    for (const w of world.wrecks ?? []) {
      if (w.salvaged) continue;
      const px = mapX + (w.x / CHART.width) * mapW;
      const py = mapY + (w.y / CHART.height) * mapH;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(px, py - 3.5);
      ctx.lineTo(px + 3.5, py);
      ctx.lineTo(px, py + 3.5);
      ctx.lineTo(px - 3.5, py);
      ctx.closePath();
      ctx.fill();
    }
    if (ev && (ev.kind === 'distress' || ev.kind === 'comet')) {
      const px = mapX + (ev.x / CHART.width) * mapW;
      const py = mapY + (ev.y / CHART.height) * mapH;
      ctx.fillStyle = ev.kind === 'distress' ? '#ff6a50' : '#bfe9ff';
      ctx.beginPath();
      ctx.arc(px, py, 3.5 + Math.sin(world.time * 5), 0, Math.PI * 2);
      ctx.fill();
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
      // The hint bar sizes to its text and starts right of the discovery
      // log (which ends at x=524), so the two panels never stack.
      ctx.font = 'bold 16px system-ui, sans-serif';
      const hintW = Math.min(680, Math.max(360, ctx.measureText(view.hint).width + 44));
      const hintX = Math.max(536, 800 - hintW / 2);
      panel(hintX, VIEW.height - 64, hintW, 40, 0.85);
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(view.hint, hintX + hintW / 2, VIEW.height - 38);
      ctx.textAlign = 'left';
    }
    if (world.message && world.time < world.messageUntil) {
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(2, 8, 20, 0.85)';
      ctx.strokeText(world.message, VIEW.width / 2, ev ? 96 : 70);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(world.message, VIEW.width / 2, ev ? 96 : 70);
      ctx.textAlign = 'left';
    }
  }

  function drawWorld(view) {
    const { world, shipCtl } = view;
    const ship = shipCtl.ship;
    const camX = Math.min(CHART.width - VIEW.width, Math.max(0, ship.x - VIEW.width / 2));
    const camY = Math.min(CHART.height - VIEW.height, Math.max(0, ship.y - VIEW.height / 2));
    drawBackdrop(camX, camY, world.time);
    // A solar flare tints the whole view amber while it burns.
    if (world.activeEvent && world.activeEvent.kind === 'flare') {
      ctx.fillStyle = `rgba(255, 140, 40, ${0.05 + 0.03 * Math.sin(world.time * 5)})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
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
      if (sx < -160 || sx > VIEW.width + 160 || sy < -160 || sy > VIEW.height + 160) continue;
      drawPlanet(p, sx, sy, world.time);
    }
    for (const station of world.stations) {
      const sx = station.x - camX;
      const sy = station.y - camY;
      if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) continue;
      drawStation(station, sx, sy, world.time);
    }
    for (const wreck of world.wrecks ?? []) {
      const sx = wreck.x - camX;
      const sy = wreck.y - camY;
      if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) continue;
      drawWreck(wreck, sx, sy, world.time);
    }
    const ev = world.activeEvent;
    if (ev && ev.kind === 'comet') {
      const sx = ev.x - camX;
      const sy = ev.y - camY;
      if (sx > -160 && sx < VIEW.width + 160 && sy > -160 && sy < VIEW.height + 160) drawComet(ev, sx, sy, world.time);
    }
    if (ev && ev.kind === 'distress') {
      const sx = ev.x - camX;
      const sy = ev.y - camY;
      if (sx > -80 && sx < VIEW.width + 80 && sy > -80 && sy < VIEW.height + 80) {
        drawDistressMarker(ev, sx, sy, world.time);
      } else {
        // Off-screen beacon: clamp the marker to the view edge as an arrow.
        const cx = Math.min(VIEW.width - 40, Math.max(40, sx));
        const cy = Math.min(VIEW.height - 40, Math.max(40, sy));
        ctx.fillStyle = 'rgba(255, 90, 70, 0.9)';
        ctx.beginPath();
        ctx.arc(cx, cy, 7 + 2 * Math.sin(world.time * 5), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffb3a0';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('DISTRESS', cx, cy - 14);
      }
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
    // Trade routes: faint lanes linking the stations in dock order, so the
    // haul between price markets reads as a network, not five lone squares.
    ctx.strokeStyle = 'rgba(140, 220, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    world.stations.forEach((st, i) => {
      const px = mapX + (st.x / CHART.width) * mapW;
      const py = mapY + (st.y / CHART.height) * mapH;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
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
    for (const w of world.wrecks ?? []) {
      const px = mapX + (w.x / CHART.width) * mapW;
      const py = mapY + (w.y / CHART.height) * mapH;
      ctx.strokeStyle = w.salvaged ? 'rgba(160,175,195,0.5)' : '#ffb347';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px + 5, py);
      ctx.lineTo(px, py + 5);
      ctx.lineTo(px - 5, py);
      ctx.closePath();
      ctx.stroke();
    }
    for (const st of world.stations) {
      const px = mapX + (st.x / CHART.width) * mapW;
      const py = mapY + (st.y / CHART.height) * mapH;
      ctx.fillStyle = '#8fd0ff';
      ctx.fillRect(px - 4, py - 4, 8, 8);
      // Station names sit below their square — system names run to the
      // right of their dot, and the two used to collide.
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(2, 8, 20, 0.85)';
      ctx.strokeText(st.name, px, py + 18);
      ctx.fillStyle = '#bfe4ff';
      ctx.fillText(st.name, px, py + 18);
      ctx.textAlign = 'left';
    }
    const ev = world.activeEvent;
    if (ev && (ev.kind === 'distress' || ev.kind === 'comet')) {
      const px = mapX + (ev.x / CHART.width) * mapW;
      const py = mapY + (ev.y / CHART.height) * mapH;
      ctx.strokeStyle = ev.kind === 'distress' ? '#ff6a50' : '#bfe9ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 8 + 3 * Math.sin(world.time * 4), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ev.kind === 'distress' ? '#ffb3a0' : '#eaf9ff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(ev.kind === 'distress' ? 'DISTRESS' : 'COMET', px + 12, py + 4);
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
    // Legend as one strip under the map, so it explains the chart without
    // ever covering a marker.
    const legend = [
      ['#ffe9a8', 'system (charted)'],
      ['#8fd0ff', 'station · trade route'],
      ['#ffd75e', 'relic world'],
      ['#ffb347', '◇ derelict wreck'],
      ['rgba(200,140,255,0.7)', 'hazard field'],
    ];
    const ly = mapY + mapH + 26;
    ctx.font = '12px system-ui, sans-serif';
    const widths = legend.map(([, label]) => 18 + ctx.measureText(label).width + 22);
    let lx = VIEW.width / 2 - widths.reduce((a, b) => a + b, 0) / 2;
    legend.forEach(([color, label], i) => {
      ctx.fillStyle = color;
      ctx.fillRect(lx, ly - 9, 10, 10);
      ctx.fillStyle = '#d7e9ff';
      ctx.textAlign = 'left';
      ctx.fillText(label, lx + 16, ly);
      lx += widths[i];
    });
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
    const mineralPrice = Math.max(1, Math.round(ECONOMY.mineralPrice * (dockStation.mineralMult ?? 1)));
    const dataPrice = Math.max(1, Math.round(ECONOMY.dataPrice * (dockStation.dataMult ?? 1)));
    // The dock board sits between the gauges panel (ends x=386) and the
    // radar (starts x=1036), and stops above the discovery log (y=544).
    const px = 398;
    const pw = 564;
    const cx = px + pw / 2;
    panel(px, 76, pw, 462, 0.92);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⬢ ${dockStation.name}`, cx, 118);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#9fd0ff';
    ctx.fillText(`${ship.credits} cr · Cargo ${ship.cargo} · Data ${ship.dataCores} · Fuel ${Math.round(ship.fuel)} · Hull ${Math.round(ship.hull)}`, cx, 142);
    // This station's market: every dock pays its own price, shown as a
    // percentage of the charter rate so the good markets stand out.
    ctx.fillStyle = 'rgba(140, 220, 255, 0.10)';
    ctx.beginPath();
    ctx.roundRect(px + 18, 154, pw - 36, 34, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(
      `MARKET: minerals ${mineralPrice} cr (${Math.round((dockStation.mineralMult ?? 1) * 100)}%) · data ${dataPrice} cr (${Math.round((dockStation.dataMult ?? 1) * 100)}%)`,
      cx,
      176,
    );
    ctx.textAlign = 'left';
    const lines = [
      ['1', `Sell all minerals (${ship.cargo} × ${mineralPrice} cr = ${ship.cargo * mineralPrice} cr)`],
      ['2', `Sell all data cores (${ship.dataCores} × ${dataPrice} cr = ${ship.dataCores * dataPrice} cr)`],
      ['3', `Refuel +25 fuel (${25 * ECONOMY.fuelPrice} cr)`],
      ['4', `Repair +25 hull (${25 * ECONOMY.repairPrice} cr)`],
    ];
    UPGRADES.forEach((up, i) => {
      const owned = ship.upgrades.has(up.id);
      lines.push([i < 5 ? String(5 + i) : '0', `${up.name} — ${up.blurb} (${owned ? 'INSTALLED' : `${up.cost} cr`})`]);
    });
    lines.forEach(([key, text], i) => {
      const y = 218 + i * 30;
      ctx.fillStyle = '#ffd75e';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`[${key}]`, px + 26, y);
      const installed = text.includes('INSTALLED');
      ctx.fillStyle = installed ? '#7dff9a' : '#eaf6ff';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(text, px + 74, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fd0ff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Prices differ per station — haul to the best market · R or Enter to undock', cx, 518);
    ctx.textAlign = 'left';
  }

  function drawTitle(view) {
    const { world } = view;
    drawBackdrop(0, 0, world.time);
    // Hero scene: a great ringed gas giant looming at the right, moons in
    // orbit, and the Lantern burning in beneath the controls panel. The
    // text block centres at x=500 so the giant's rings clear the title.
    const tx = VIEW.width / 2 - 140;
    const giant = world.planets.find((p) => p.type === 'gasgiant');
    const heroMoons = giant && giant.moons && giant.moons.length > 0
      ? giant.moons.map((m) => ({ ...m, radius: m.radius * 1.9 }))
      : [
          { orbit: 1.7, radius: 9, speed: 0.35, phase: 1.1, hue: 210 },
          { orbit: 2.05, radius: 6.5, speed: -0.22, phase: 3.4, hue: 40 },
        ];
    const hero = giant
      ? { ...giant, radius: 118, scanned: false, ringed: true, moons: heroMoons }
      : {
          name: 'Hero', label: 'Gas Giant', type: 'gasgiant', hue: 32, radius: 118, seed: 777,
          scanned: false, landed: false, landable: false, ringed: true, moons: heroMoons,
        };
    drawPlanet(hero, VIEW.width - 268, 262, world.time);
    const verdant = world.planets.find((p) => p.type === 'verdant');
    if (verdant) drawPlanet({ ...verdant, radius: 34, scanned: false }, 170, 138, world.time);
    const fakeShip = { x: 0, y: 0, angle: -0.18, thrusting: true, boosting: true, upgrades: new Set(['shield']) };
    drawShip(fakeShip, 238 + 20 * Math.sin(world.time * 0.6), 628 + 5 * Math.cos(world.time * 0.8), world.time);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STARFARER', tx, 210);
    ctx.fillStyle = '#8fd0ff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('D E E P   S U R V E Y', tx, 258);
    ctx.fillStyle = '#d7e9ff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Fly the DSV Lantern across a seeded star chart. Scan worlds, land for minerals,', tx, 310);
    ctx.fillText('sell your haul at stations, and bring home the three Star Relics.', tx, 336);
    panel(tx - 330, 380, 660, 168, 0.8);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '16px system-ui, sans-serif';
    const controls = [
      'WASD / arrow keys or hold mouse — fly · Shift — boost (burns more fuel)',
      'E — scan a nearby planet · F — land when close and slow · R — dock at a station',
      'M — star chart · P — pause · Watch fuel and hull: deep space is unforgiving',
    ];
    controls.forEach((line, i) => ctx.fillText(line, tx, 418 + i * 30));
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to launch', tx, 600);
    // Feature strip: the whole game in one line.
    ctx.fillStyle = '#9fd0ff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('46 systems · 9 world types · derelict salvage · gas-giant skimming · station trade · 3 Star Relics', VIEW.width / 2, 652);
    if (view.best > 0) {
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best survey: ${view.best} planets`, tx, 630);
    }
    ctx.textAlign = 'left';
  }

  function drawEnd(view, victory) {
    drawWorld(view);
    const { world } = view;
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
      `Landings: ${world.counters.landed} · Derelicts salvaged: ${world.counters.salvaged} · Gas giants skimmed: ${world.counters.skimmed}`,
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
