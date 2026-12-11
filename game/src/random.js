// A small seeded random number generator (mulberry32): the same seed gives the
// same mountain, which is what makes a run repeatable and the screenshots stable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number from 0 to n - 1. */
export function randInt(random, n) {
  return Math.floor(random() * n);
}

/** One element of an array, picked at random. */
export function randPick(random, list) {
  return list[randInt(random, list.length)];
}

/** The array shuffled in place, Fisher-Yates. */
export function shuffle(random, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = randInt(random, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
