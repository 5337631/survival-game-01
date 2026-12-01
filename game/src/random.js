// Seeded randomness for Emberfall Vale. The valley, its weather of drifting
// leaves and the night's stars all come from one small generator, so the same
// seed always grows the same valley and the staged screenshots never wobble.

/** mulberry32: a tiny deterministic generator with a good spread. */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a seeded generator. */
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** A value in [min, max) from a seeded generator. */
export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one entry of an array with a seeded generator. */
export function randomPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
