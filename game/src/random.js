// A small seeded generator (mulberry32) plus the name forges. Everything in the
// chart comes from one seed, so a screenshot run and a player's run with the same
// ?seed= see the same stars, the same planets and the same relics.

export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function range(min, max) {
    return min + next() * (max - min);
  }
  function int(min, max) {
    return Math.floor(range(min, max + 1));
  }
  function pick(list) {
    return list[Math.floor(next() * list.length)];
  }
  function chance(p) {
    return next() < p;
  }
  return { next, range, int, pick, chance };
}

const STAR_HEADS = ['Vel', 'Kor', 'Thal', 'Mir', 'Ost', 'Rhu', 'Sel', 'Aan', 'Tor', 'Ith', 'Bre', 'Cas', 'Dra', 'Elo', 'Fen', 'Gal', 'Hes', 'Ivo', 'Jal', 'Kes'];
const STAR_TAILS = ['ara', 'ion', 'ek', 'ora', 'une', 'ath', 'is', 'or', 'ea', 'um', 'yx', 'ara Prime', ' Minor', ' Major', ' Reach', ' Deep'];
const PLANET_SUFFIX = ['I', 'II', 'III', 'IV', 'V'];
const STATION_NAMES = ['Haven Dock', 'Meridian Port', 'Lantern Station', 'Forge Anchorage', 'Wayfarer Rest'];
const RELIC_NAMES = ['The Verdant Relic', 'The Ember Relic', 'The Tide Relic'];

export function starName(rng, used) {
  for (let tries = 0; tries < 40; tries += 1) {
    const name = rng.pick(STAR_HEADS) + rng.pick(STAR_TAILS);
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  const name = `Uncharted ${used.size + 1}`;
  used.add(name);
  return name;
}

export function planetName(star, index) {
  return `${star} ${PLANET_SUFFIX[index] ?? index + 1}`;
}

export function stationName(index) {
  return STATION_NAMES[index % STATION_NAMES.length];
}

export function relicName(index) {
  return RELIC_NAMES[index % RELIC_NAMES.length];
}
