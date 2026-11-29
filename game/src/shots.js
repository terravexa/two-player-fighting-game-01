// shots.js — posed screenshot states for Ember Clash.
// One job: when the page is opened with ?shot=start|play|end, set the game up
// in a fixed, readable pose so the screenshots show the game at its best.
// These poses are staged for the camera only; live play never uses them.

import { createFighter, FIGHTER_DEFS } from './fighters.js';

// Parse the shot mode from the URL query string. Returns null in normal play.
export function shotMode() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot === 'start' || shot === 'play' || shot === 'end') return shot;
  return null;
}

// Put the game into the requested posed state. `game` is the live game object
// from main.js; this mutates its phase, fighters and clock, then returns.
export function applyShot(game, mode) {
  if (mode === 'start') {
    // Title screen: both fighters posed under the banner, clock frozen.
    game.phase = 'title';
    game.clock = 120;
    return;
  }

  if (mode === 'play') {
    // Mid-fight: round 2, both fighters close and trading blows — Bram's kick
    // is mid-swing with a spark at Kira's guard, health bars part-drained.
    game.phase = 'fight';
    game.round = 2;
    game.timer = 42;
    game.clock = 240;
    game.p1 = createFighter(FIGHTER_DEFS.kira, 415, true);
    game.p2 = createFighter(FIGHTER_DEFS.bram, 505, false);
    game.p1.health = 68;
    game.p2.health = 54;
    game.p1.meter = 62;
    game.p2.meter = 100;
    game.p1.roundsWon = 1;
    game.p2.roundsWon = 0;
    game.p2.state = 'attack';
    game.p2.stateFrame = 9; // inside the kick's active window
    game.p2.attack = {
      key: 'kick', label: 'Kick',
      startup: 8, active: 4, recovery: 13,
      reach: 80, damage: 8, push: 9, hitstop: 6, shake: 4, meterGain: 11,
      spark: 'medium',
    };
    game.p1.state = 'block';
    game.p1.blocking = true;
    game.p1.stateFrame = 2;
    // A spark burst where the kick meets the guard, big enough to read at a glance.
    game.sparks = [{
      x: 452, y: 372, vx: 0, vy: 0, life: 6, maxLife: 6, size: 22, colour: '#ffffff', flash: true,
    }];
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + 0.3;
      game.sparks.push({
        x: 452, y: 372,
        vx: Math.cos(angle) * 5, vy: Math.sin(angle) * 5 - 1,
        life: 14, maxLife: 14, size: 5, colour: i % 3 === 0 ? '#ffffff' : '#ffd23e',
      });
    }
    game.banner = null;
    return;
  }

  if (mode === 'end') {
    // Knockout: Kira stands victorious, Bram is down, the winner screen is up.
    game.phase = 'over';
    game.round = 3;
    game.timer = 0;
    game.clock = 400;
    game.p1 = createFighter(FIGHTER_DEFS.kira, 420, true);
    game.p2 = createFighter(FIGHTER_DEFS.bram, 620, false);
    game.p1.health = 31;
    game.p2.health = 0;
    game.p1.meter = 24;
    game.p2.meter = 40;
    game.p1.roundsWon = 2;
    game.p2.roundsWon = 1;
    game.p1.state = 'win';
    game.p2.state = 'down';
    game.winner = game.p1;
    game.loser = game.p2;
    // No banner here: the winner screen carries the message on its own.
    game.banner = null;
    game.bannerAlpha = 0;
  }
}
