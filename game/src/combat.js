// combat.js — the fighting rules of Ember Clash.
// One job: define every move (reach, speed, damage, recovery), test hitboxes,
// and apply hits, blocks, knockback and meter. Physics lives in fighters.js.

// A move: startup frames before it can hit, active frames it can hit, recovery
// frames before the fighter acts again. Reach is in pixels from the fighter's
// centre; damage is health lost on a clean hit; push is the knockback in pixels.
export const MOVES = {
  jab: {
    key: 'jab', label: 'Jab',
    startup: 4, active: 3, recovery: 8,
    reach: 58, damage: 5, push: 4, hitstop: 4, shake: 2, meterGain: 9,
    spark: 'small',
  },
  kick: {
    key: 'kick', label: 'Kick',
    startup: 8, active: 4, recovery: 13,
    reach: 72, damage: 8, push: 9, hitstop: 6, shake: 4, meterGain: 11,
    spark: 'medium',
  },
  heavy: {
    key: 'heavy', label: 'Heavy',
    startup: 13, active: 4, recovery: 17,
    reach: 86, damage: 12, push: 15, hitstop: 8, shake: 6, meterGain: 13,
    spark: 'big',
  },
  special: {
    key: 'special', label: 'Ember Burst',
    startup: 10, active: 6, recovery: 22,
    reach: 118, damage: 20, push: 22, hitstop: 12, shake: 9, meterGain: 0,
    spark: 'burst',
  },
};

export const SPECIAL_COST = 100;
export const BLOCK_CHIP = 1;
export const BLOCKSTUN_FRAMES = 9;

// Can this fighter start a move right now?
export function canAttack(fighter) {
  if (!fighter.onGround) return false;
  if (fighter.state === 'attack' || fighter.state === 'hit'
    || fighter.state === 'blockstun' || fighter.state === 'down'
    || fighter.state === 'win') return false;
  return true;
}

// Begin a move. Returns the move or null when it cannot start.
export function startMove(fighter, moveKey) {
  if (!canAttack(fighter)) return null;
  const base = MOVES[moveKey];
  if (!base) return null;
  if (moveKey === 'special' && fighter.meter < SPECIAL_COST) return null;
  const move = { ...base };
  // Bram's longer arms reach a little further; Kira's are a little quicker.
  move.reach = Math.round(base.reach * fighter.def.reach);
  if (fighter.def.id === 'kira') {
    move.startup = Math.max(2, base.startup - 1);
    move.recovery = Math.max(4, base.recovery - 1);
  }
  if (moveKey === 'special') fighter.meter = 0;
  fighter.attack = move;
  fighter.attackHasHit = false;
  fighter.state = 'attack';
  fighter.stateFrame = 0;
  fighter.vx = 0;
  return move;
}

// Which frame of the move is the fighter on, and is it in its hitting window?
export function movePhase(fighter) {
  const move = fighter.attack;
  if (!move) return 'none';
  const f = fighter.stateFrame;
  if (f < move.startup) return 'startup';
  if (f < move.startup + move.active) return 'active';
  if (f < move.startup + move.active + move.recovery) return 'recovery';
  return 'done';
}

// Finish a move whose frames have run out.
export function finishMoveIfDone(fighter) {
  if (fighter.state !== 'attack' || !fighter.attack) return;
  if (movePhase(fighter) === 'done') {
    fighter.attack = null;
    fighter.state = 'idle';
    fighter.stateFrame = 0;
  }
}

// The strike box of an attacking fighter, in world coordinates.
export function strikeBox(fighter) {
  const move = fighter.attack;
  if (!move) return null;
  const dir = fighter.facingRight ? 1 : -1;
  const half = fighter.def.width / 2;
  const front = fighter.x + dir * half;
  const x0 = dir > 0 ? front : front - move.reach;
  return {
    x: x0,
    y: 452 - fighter.def.height - 6, // chest height, floor-relative
    w: move.reach,
    h: 52,
    move,
  };
}

// The body box a strike must overlap to land.
export function bodyBox(fighter) {
  const half = fighter.def.width / 2;
  return {
    x: fighter.x - half,
    y: 452 - fighter.def.height - fighter.y,
    w: fighter.def.width,
    h: fighter.def.height + fighter.y,
  };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Try to land the attacker's active move on the defender.
// Returns 'hit' | 'blocked' | 'miss'. Mutates health, meter, states.
export function resolveAttack(attacker, defender) {
  if (attacker.state !== 'attack' || !attacker.attack) return 'miss';
  if (movePhase(attacker) !== 'active') return 'miss';
  if (attacker.attackHasHit) return 'miss';
  const strike = strikeBox(attacker);
  const body = bodyBox(defender);
  if (!strike || !boxesOverlap(strike, body)) return 'miss';

  attacker.attackHasHit = true;
  const move = attacker.attack;
  const dir = attacker.facingRight ? 1 : -1;
  const defenderBlocking = defender.blocking && defender.onGround
    && ((defender.facingRight && attacker.x > defender.x)
      || (!defender.facingRight && attacker.x < defender.x));

  if (defenderBlocking) {
    defender.health = Math.max(0, defender.health - BLOCK_CHIP);
    defender.state = 'blockstun';
    defender.stateFrame = 0;
    defender.meter = Math.min(100, defender.meter + 4);
    attacker.meter = Math.min(100, attacker.meter + Math.floor(move.meterGain / 2));
    defender.x += dir * 2;
    return 'blocked';
  }

  defender.health = Math.max(0, defender.health - move.damage);
  defender.state = 'hit';
  defender.stateFrame = 0;
  defender.flash = 6;
  defender.vx = 0;
  defender.x += dir * move.push;
  defender.meter = Math.min(100, defender.meter + 6);
  attacker.meter = Math.min(100, attacker.meter + move.meterGain);
  if (defender.health <= 0) {
    defender.state = 'down';
    defender.stateFrame = 0;
  }
  return 'hit';
}

// How long a fighter stays reeling after being hit, by the move that hit them.
export function hitstunFrames(move) {
  return move.key === 'special' ? 26 : move.key === 'heavy' ? 20 : move.key === 'kick' ? 15 : 11;
}

// Step the hit/blockstun timers; returns to idle when the stun runs out.
export function stepStun(fighter) {
  if (fighter.state === 'hit') {
    if (fighter.stateFrame >= (fighter.stunFrames ?? 12)) {
      fighter.state = 'idle';
      fighter.stateFrame = 0;
    }
  } else if (fighter.state === 'blockstun') {
    if (fighter.stateFrame >= BLOCKSTUN_FRAMES) {
      fighter.state = 'idle';
      fighter.stateFrame = 0;
    }
  }
}

// Record the stun length when a hit lands (called by main.js after resolveAttack).
export function applyHitstun(defender, move) {
  defender.stunFrames = hitstunFrames(move);
}
