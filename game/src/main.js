// main.js — the entrypoint of Ember Clash.
// One job: run the match. It owns the game object (fighters, timer, rounds,
// banner, sparks, shake), the frame loop, and the flow between title, rounds
// and the winner screen. Fighters, combat, input, rendering, sound and the
// stage each live in their own file.

import { createFighter, resetFighterForRound, stepFighterBody, separateFighters, faceEachOther, FIGHTER_DEFS } from './fighters.js';
import { startMove, resolveAttack, applyHitstun, finishMoveIfDone, stepStun, movePhase } from './combat.js';
import { createInput, playerIntent, playerAttackPressed, confirmPressed, clickedRect, endFrame } from './input.js';
import { drawFrame, spawnSpark, stepSparks } from './render.js';
import { sfx, unlockAudio } from './audio.js';
import { clampToStage } from './stages.js';
import { shotMode, applyShot } from './shots.js';

const ROUND_TIME = 60;
const ROUNDS_TO_WIN = 2;
const INTRO_FRAMES = 110;
const ROUND_END_FRAMES = 130;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const input = createInput(canvas);
const mouse = { x: -1, y: -1 };
canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
  mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
});

function setStatus(text) {
  if (statusLine) statusLine.textContent = text;
}

export function createGame() {
  return {
    phase: 'title', // title | intro | fight | roundEnd | over
    phaseFrame: 0,
    clock: 0, // scene clock for flames, ash and idle sway
    p1: createFighter(FIGHTER_DEFS.kira, 340, true),
    p2: createFighter(FIGHTER_DEFS.bram, 620, false),
    round: 1,
    timer: ROUND_TIME,
    timerAcc: 0,
    banner: null,
    bannerAlpha: 0,
    sparks: [],
    shake: 0,
    hitstop: 0,
    winner: null,
    loser: null,
    startButton: null,
    rematchButton: null,
    shot: null,
  };
}

const game = createGame();

// ---- round flow -----------------------------------------------------------

function startRound() {
  resetFighterForRound(game.p1, 340, true);
  resetFighterForRound(game.p2, 620, false);
  game.timer = ROUND_TIME;
  game.timerAcc = 0;
  game.sparks = [];
  game.shake = 0;
  game.hitstop = 0;
  game.banner = `ROUND ${game.round}`;
  game.bannerAlpha = 1;
  game.phase = 'intro';
  game.phaseFrame = 0;
  setStatus(`Round ${game.round}. ${game.p1.def.name} versus ${game.p2.def.name}.`);
}

function startMatch() {
  game.p1.roundsWon = 0;
  game.p2.roundsWon = 0;
  game.round = 1;
  game.winner = null;
  game.loser = null;
  startRound();
}

function endRoundByKnockout(winner, loser) {
  winner.roundsWon++;
  game.banner = 'K.O.!';
  game.bannerAlpha = 1;
  game.phase = 'roundEnd';
  game.phaseFrame = 0;
  game.shake = 10;
  sfx.knockout();
  setStatus(`Knockout. ${winner.def.name} wins round ${game.round}.`);
}

function endRoundByTime() {
  if (game.p1.health === game.p2.health) {
    // A drawn round is replayed: nobody takes the point.
    game.banner = 'DRAW';
    game.bannerAlpha = 1;
    game.phase = 'roundEnd';
    game.phaseFrame = 0;
    game.roundDrawn = true;
    setStatus(`Time. Round ${game.round} is a draw and will be replayed.`);
    return;
  }
  const winner = game.p1.health > game.p2.health ? game.p1 : game.p2;
  winner.roundsWon++;
  game.banner = 'TIME!';
  game.bannerAlpha = 1;
  game.phase = 'roundEnd';
  game.phaseFrame = 0;
  setStatus(`Time. ${winner.def.name} wins round ${game.round} on health.`);
}

function afterRound() {
  if (game.p1.roundsWon >= ROUNDS_TO_WIN || game.p2.roundsWon >= ROUNDS_TO_WIN) {
    game.winner = game.p1.roundsWon >= ROUNDS_TO_WIN ? game.p1 : game.p2;
    game.loser = game.winner === game.p1 ? game.p2 : game.p1;
    game.winner.state = 'win';
    game.winner.stateFrame = 0;
    game.phase = 'over';
    game.phaseFrame = 0;
    game.banner = null;
    setStatus(`${game.winner.def.name} wins the match.`);
    return;
  }
  if (game.roundDrawn) {
    game.roundDrawn = false;
  } else {
    game.round++;
  }
  startRound();
}

// ---- combat step ----------------------------------------------------------

function stepFight() {
  const p1 = game.p1;
  const p2 = game.p2;

  // Hit-stop freezes both fighters for a few frames after a clean hit.
  if (game.hitstop > 0) {
    game.hitstop--;
    stepSparks(game.sparks);
    return;
  }

  // Timer ticks once a second of fighting.
  game.timerAcc++;
  if (game.timerAcc >= 60) {
    game.timerAcc = 0;
    game.timer--;
    if (game.timer <= 0) {
      endRoundByTime();
      return;
    }
  }

  // Attacks: a fresh press starts a move; a swinging move may land.
  for (const [fighter, side] of [[p1, 'p1'], [p2, 'p2']]) {
    const attackKey = playerAttackPressed(input, side);
    if (attackKey) {
      const move = startMove(fighter, attackKey);
      if (move) {
        if (attackKey === 'special') sfx.special();
        else sfx.swing();
      }
    }
  }

  // Bodies move, face each other, and never overlap.
  stepFighterBody(p1, playerIntent(input, 'p1'), 452);
  stepFighterBody(p2, playerIntent(input, 'p2'), 452);
  p1.x = clampToStage(p1.x, p1.def.width / 2);
  p2.x = clampToStage(p2.x, p2.def.width / 2);
  separateFighters(p1, p2);
  p1.x = clampToStage(p1.x, p1.def.width / 2);
  p2.x = clampToStage(p2.x, p2.def.width / 2);
  faceEachOther(p1, p2);

  // Jump sound on take-off.
  if (p1.state === 'jump' && p1.stateFrame === 1) sfx.jump();
  if (p2.state === 'jump' && p2.stateFrame === 1) sfx.jump();

  // Resolve strikes in both directions.
  for (const [attacker, defender] of [[p1, p2], [p2, p1]]) {
    if (attacker.state !== 'attack' || !attacker.attack) continue;
    const phase = movePhase(attacker);
    if (phase !== 'active' || attacker.attackHasHit) continue;
    const move = attacker.attack;
    const result = resolveAttack(attacker, defender);
    if (result === 'hit') {
      applyHitstun(defender, move);
      game.hitstop = move.hitstop;
      game.shake = move.shake;
      const dir = attacker.facingRight ? 1 : -1;
      const hx = defender.x - dir * (defender.def.width / 2);
      spawnSpark(game.sparks, hx, 452 - defender.def.height * 0.6 - defender.y, move.spark, move.key === 'special' ? '#ffd23e' : attacker.def.accent);
      if (move.key === 'heavy' || move.key === 'special') sfx.heavyHit();
      else sfx.hit();
      if (defender.health <= 0) {
        endRoundByKnockout(attacker, defender);
        return;
      }
    } else if (result === 'blocked') {
      game.hitstop = 2;
      game.shake = 1;
      const dir = attacker.facingRight ? 1 : -1;
      const hx = defender.x - dir * (defender.def.width / 2);
      spawnSpark(game.sparks, hx, 452 - defender.def.height * 0.6, 'small', '#aee6ff');
      sfx.block();
    }
  }

  // Moves finish, stuns wear off.
  finishMoveIfDone(p1);
  finishMoveIfDone(p2);
  stepStun(p1);
  stepStun(p2);
  stepSparks(game.sparks);
}

// ---- frame ----------------------------------------------------------------

function step() {
  game.clock++;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - 0.6);
  if (game.banner && game.phase !== 'intro') {
    game.bannerAlpha = Math.max(0, game.bannerAlpha - 0.02);
    if (game.bannerAlpha === 0) game.banner = null;
  }

  if (game.phase === 'title') {
    const clickedStart = game.startButton && clickedRect(input, game.startButton.x, game.startButton.y, game.startButton.w, game.startButton.h);
    if (confirmPressed(input) || clickedStart) {
      unlockAudio();
      sfx.confirm();
      startMatch();
    }
  } else if (game.phase === 'intro') {
    game.phaseFrame++;
    if (game.phaseFrame === 40) {
      game.banner = 'FIGHT!';
      sfx.roundBell();
    }
    if (game.phaseFrame >= INTRO_FRAMES) {
      game.banner = null;
      game.phase = 'fight';
      game.phaseFrame = 0;
    }
  } else if (game.phase === 'fight') {
    stepFight();
  } else if (game.phase === 'roundEnd') {
    game.phaseFrame++;
    stepSparks(game.sparks);
    if (game.phaseFrame >= ROUND_END_FRAMES) afterRound();
  } else if (game.phase === 'over') {
    const clickedAgain = game.rematchButton && clickedRect(input, game.rematchButton.x, game.rematchButton.y, game.rematchButton.w, game.rematchButton.h);
    if (confirmPressed(input) || clickedAgain) {
      unlockAudio();
      sfx.confirm();
      startMatch();
    }
    stepSparks(game.sparks);
  }

  drawFrame(ctx, game, mouse);
  endFrame(input);
}

// ---- boot -----------------------------------------------------------------

// A handle for automated play-tests and debugging (read-only state inspection).
window.__emberClash = game;

const shot = shotMode();
if (shot) {
  // Screenshot mode: pose the game once and hold it still — no simulation,
  // no clock advance, so the render is the same every time it is taken.
  game.shot = shot;
  applyShot(game, shot);
  drawFrame(ctx, game, mouse);
  setStatus(`Ember Clash screenshot pose: ${shot}.`);
} else {
  setStatus('Ember Clash. Press Enter or click Start Fight to begin.');
  const loop = () => {
    step();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
