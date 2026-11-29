// fighters.js — the two fighters of Ember Clash.
// One job: hold each fighter's body, stats and frame state, and step the physics
// (walk, jump, gravity, landing). Combat numbers live in combat.js; drawing in render.js.

// Fighter blueprints. Kira is a quick ember-fox brawler; Bram is a slow stone warden.
// Same health, different speed, reach and weight — the match-up you learn.
export const FIGHTER_DEFS = {
  kira: {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Fox',
    main: '#e5484d',
    dark: '#8f1d22',
    light: '#ff9d5c',
    accent: '#ffd23e',
    skin: '#f2c29b',
    walkSpeed: 3.6,
    jumpSpeed: 12.5,
    weight: 1.0,
    width: 34,
    height: 96,
    reach: 1.0,
  },
  bram: {
    id: 'bram',
    name: 'BRAM',
    title: 'the Stone Warden',
    main: '#3e7bfa',
    dark: '#1d3f8f',
    light: '#7fd4ff',
    accent: '#9df2c9',
    skin: '#c9b18c',
    walkSpeed: 2.7,
    jumpSpeed: 11.5,
    weight: 1.25,
    width: 44,
    height: 104,
    reach: 1.12,
  },
};

export const GRAVITY = 0.62;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;

export const FIGHTER_STATES = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HIT: 'hit',
  BLOCKSTUN: 'blockstun',
  DOWN: 'down',
  WIN: 'win',
};

// A fighter in the ring: position is the centre of the feet.
export function createFighter(def, x, facingRight) {
  return {
    def,
    x,
    y: 0, // height above the floor; 0 means standing on it
    vx: 0,
    vy: 0,
    facingRight,
    health: MAX_HEALTH,
    meter: 0,
    state: FIGHTER_STATES.IDLE,
    stateFrame: 0,
    attack: null, // the active move from combat.js, while attacking
    attackHasHit: false,
    blocking: false,
    onGround: true,
    roundsWon: 0,
    walkCycle: 0,
    flash: 0, // white hit-flash frames left
  };
}

export function resetFighterForRound(fighter, x, facingRight) {
  fighter.x = x;
  fighter.y = 0;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facingRight = facingRight;
  fighter.health = MAX_HEALTH;
  fighter.meter = 0;
  fighter.state = FIGHTER_STATES.IDLE;
  fighter.stateFrame = 0;
  fighter.attack = null;
  fighter.attackHasHit = false;
  fighter.blocking = false;
  fighter.onGround = true;
  fighter.flash = 0;
}

// Step one fighter's body for a frame. `intent` is { move, jump, block } from input.js.
// Returns nothing; combat.js decides whether an attack may start.
export function stepFighterBody(fighter, intent, floorY) {
  const def = fighter.def;
  fighter.stateFrame++;
  if (fighter.flash > 0) fighter.flash--;

  const busy = fighter.state === FIGHTER_STATES.ATTACK
    || fighter.state === FIGHTER_STATES.HIT
    || fighter.state === FIGHTER_STATES.BLOCKSTUN
    || fighter.state === FIGHTER_STATES.DOWN
    || fighter.state === FIGHTER_STATES.WIN;

  if (!busy) {
    // Horizontal walk.
    if (intent.move !== 0) {
      fighter.vx = intent.move * def.walkSpeed;
      fighter.state = FIGHTER_STATES.WALK;
      fighter.walkCycle += 0.22;
    } else {
      fighter.vx = 0;
      if (fighter.state !== FIGHTER_STATES.BLOCK) fighter.state = FIGHTER_STATES.IDLE;
    }
    // Block stance while held (and only on the ground).
    fighter.blocking = intent.block && fighter.onGround;
    if (fighter.blocking) fighter.state = FIGHTER_STATES.BLOCK;
    else if (fighter.state === FIGHTER_STATES.BLOCK) fighter.state = FIGHTER_STATES.IDLE;
    // Jump, only from the ground.
    if (intent.jump && fighter.onGround) {
      fighter.vy = -def.jumpSpeed;
      fighter.onGround = false;
      fighter.state = FIGHTER_STATES.JUMP;
      fighter.blocking = false;
    }
  }

  // Air physics.
  if (!fighter.onGround) {
    fighter.vy += GRAVITY;
    fighter.y += fighter.vy;
    if (fighter.y >= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === FIGHTER_STATES.JUMP) fighter.state = FIGHTER_STATES.IDLE;
    }
  }

  fighter.x += fighter.vx;
}

// How far apart the fighters stand, centre to centre.
export function gapBetween(a, b) {
  return Math.abs(a.x - b.x);
}

// Keep the two bodies from overlapping: push the lighter one out.
export function separateFighters(a, b) {
  const minGap = (a.def.width + b.def.width) * 0.55;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  const aShare = b.def.weight / (a.def.weight + b.def.weight);
  const bShare = a.def.weight / (a.def.weight + b.def.weight);
  a.x -= dir * push * aShare * 2;
  b.x += dir * push * bShare * 2;
}

// Face each other whenever both are free to turn.
export function faceEachOther(a, b) {
  if (a.state === FIGHTER_STATES.ATTACK || b.state === FIGHTER_STATES.ATTACK) return;
  if (a.state === FIGHTER_STATES.DOWN || b.state === FIGHTER_STATES.DOWN) return;
  a.facingRight = a.x < b.x;
  b.facingRight = b.x < a.x;
}
