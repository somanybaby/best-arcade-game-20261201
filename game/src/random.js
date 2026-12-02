// Seeded RNG (mulberry32). Every random choice in the world flows through
// one of these, so a seed fully determines a run — screenshots and tests
// replay exactly. No Math.random anywhere in the game logic.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next, // [0, 1)
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), // inclusive
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    // Weighted pick from { key: weight } — returns the key.
    weighted(weights) {
      let total = 0;
      for (const k in weights) total += weights[k];
      let roll = next() * total;
      for (const k in weights) {
        roll -= weights[k];
        if (roll <= 0) return k;
      }
      return Object.keys(weights)[0];
    },
  };
}
