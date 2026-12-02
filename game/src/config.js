// LUMEN DRIFT — every tuning number in one place.
// The world reads these; nothing else hard-codes a balance value.

export const CONFIG = {
  // Logical playfield. The canvas is always this size; CSS scales it.
  width: 1280,
  height: 720,
  wall: 26, // arena border thickness; ships stay inside it

  // Player ship
  playerRadius: 14,
  playerSpeed: 272, // px/s
  playerAccel: 2400, // px/s^2 toward the input direction (snappy, same-frame feel)
  startLives: 3,
  maxLives: 6,
  respawnInvuln: 2.2, // s of blinking safety after a death
  shieldInvuln: 1.0, // s after a shield absorbs a hit
  deathClearRadius: 130, // enemies this close are swept away on respawn (fairness)

  // Cannon
  bulletSpeed: 640,
  bulletRadius: 5,
  bulletLife: 0.95, // s
  fireInterval: 0.16, // s between shots
  rapidFireInterval: 0.07,
  rapidDuration: 8, // s

  // Combo & scoring — risk pays
  comboWindow: 2.6, // s to land the next kill before the chain drops
  comboPerTier: 3, // kills per multiplier tier
  maxMultiplier: 8,
  pointBlankRange: 150, // kills closer than this earn the point-blank bonus
  pointBlankBonus: 0.5, // +50% of the kill's points
  grazeRange: 54, // an enemy passing this close (without touching) pays graze points
  grazePoints: 25,
  waveClearBonusPerWave: 250,

  // Waves
  waveBaseCount: 7,
  waveCountPerWave: 3,
  waveBannerTime: 1.9, // s of "WAVE N" banner between waves
  spawnIntervalStart: 0.85, // s between spawns on wave 1
  spawnIntervalFloor: 0.28,
  spawnIntervalDecay: 0.06, // shaved off per wave
  spawnMinPlayerDist: 240, // never spawn on top of the player
  enemySpeedPerWave: 0.045, // +4.5% enemy speed per wave past the first

  // Powerups
  dropChance: 0.13,
  shardDropChance: 0.04,
  powerupLife: 9, // s before an unclaimed powerup fades
  powerupRadius: 13,
  pickupRadius: 30,
  bombPointsPerKill: 40, // flat points per enemy the bomb clears

  // Juice (pure data in the world; render.js draws it)
  shakeOnDeath: 14,
  shakeOnBomb: 10,
  shakeOnShieldBreak: 7,
  flashOnDeath: 0.55, // red vignette strength, decays
  particleLife: 0.55,
};

// Enemy roster. `score` is the base value before the combo multiplier.
// Behaviour lives in world.js; this table is stats only.
export const ENEMIES = {
  chaser:   { hp: 2, radius: 18, speed: 118, score: 100, color: '#ff2e88' },
  dasher:   { hp: 3, radius: 17, speed: 96,  score: 150, color: '#ff9f1c',
              stalkTime: 1.15, telegraphTime: 0.55, lungeTime: 0.42, lungeSpeed: 520, recoverTime: 0.7 },
  splitter: { hp: 4, radius: 24, speed: 74,  score: 200, color: '#3ddc84', shards: 3 },
  shard:    { hp: 1, radius: 11, speed: 172, score: 50,  color: '#8dff57' },
  orbiter:  { hp: 3, radius: 17, speed: 132, score: 175, color: '#b388ff',
              orbitRadius: 148, orbitSpeed: 1.9, tightenEvery: 3.2, tightenBy: 26, minOrbit: 84 },
};

// Wave mix: relative weights per enemy type, interpolated by wave number.
// Wave 1 is all chasers (learn the one rule); the rest join in waves 2-4.
export function waveMix(wave) {
  return {
    chaser:   10,
    dasher:   wave >= 2 ? 2 + Math.min(4, wave - 2) : 0,
    splitter: wave >= 3 ? 1 + Math.min(3, wave - 3) : 0,
    orbiter:  wave >= 4 ? 1 + Math.min(4, wave - 4) : 0,
  };
}

// Powerup drop table (relative weights). Life only drops when it can be used.
export const POWERUP_WEIGHTS = { rapid: 34, shield: 30, bomb: 20, life: 16 };

export const POWERUPS = {
  rapid:  { label: 'RAPID FIRE', glyph: 'R', color: '#ffd60a' },
  shield: { label: 'SHIELD',     glyph: 'S', color: '#4cc9f0' },
  bomb:   { label: 'NOVA BOMB',  glyph: 'B', color: '#ff5964' },
  life:   { label: 'EXTRA SHIP', glyph: '+', color: '#7bf1a8' },
};
