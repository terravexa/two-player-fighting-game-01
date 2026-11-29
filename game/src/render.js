// render.js — everything Ember Clash draws on its canvas.
// One job: turn game state into pictures. Fighters are drawn from code (no
// image files): Kira is a slim ember fox with ears and a tail, Bram a bulky
// stone warden with shoulder plates and a horned helm. The HUD, sparks and
// menu screens live here too; the stage itself is in stages.js.

import { STAGE, drawStage } from './stages.js';
import { movePhase } from './combat.js';

const W = STAGE.width;
const H = STAGE.height;
const FLOOR = STAGE.floorY;

// ---- hit sparks -----------------------------------------------------------

// A spark burst: a few bright shards flying out from the impact point.
export function spawnSpark(sparks, x, y, kind, colour) {
  const count = kind === 'burst' ? 22 : kind === 'big' ? 14 : kind === 'medium' ? 10 : 7;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const speed = (kind === 'burst' ? 7 : kind === 'big' ? 5.5 : 4) * (0.5 + Math.random() * 0.7);
    sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      life: kind === 'burst' ? 22 : 14,
      maxLife: kind === 'burst' ? 22 : 14,
      size: kind === 'burst' ? 5 : 3.5,
      colour,
    });
  }
  // A brief star flash at the centre of the impact.
  sparks.push({ x, y, vx: 0, vy: 0, life: 6, maxLife: 6, size: 14, colour: '#ffffff', flash: true });
}

export function stepSparks(sparks) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.x += s.vx;
    s.y += s.vy;
    s.vy += 0.25;
    s.life--;
    if (s.life <= 0) sparks.splice(i, 1);
  }
}

export function drawSparks(ctx, sparks) {
  for (const s of sparks) {
    const a = Math.max(0, s.life / s.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.colour;
    if (s.flash) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-s.size, -2, s.size * 2, 4);
      ctx.fillRect(-2, -s.size, 4, s.size * 2);
      ctx.restore();
    } else {
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
  }
  ctx.globalAlpha = 1;
}

// ---- fighters -------------------------------------------------------------

// The pose a fighter is drawn in, from its state and move phase.
function poseOf(fighter) {
  if (fighter.state === 'down') return 'down';
  if (fighter.state === 'win') return 'win';
  if (fighter.state === 'hit') return 'hit';
  if (fighter.state === 'blockstun' || fighter.state === 'block') return 'block';
  if (fighter.state === 'attack' && fighter.attack) {
    const phase = movePhase(fighter);
    if (phase === 'startup') return 'windup';
    if (phase === 'active') return 'strike';
    return 'recover';
  }
  if (fighter.state === 'jump') return 'jump';
  if (fighter.state === 'walk') return 'walk';
  return 'idle';
}

// Draw one fighter. `t` is the scene clock (for idle sway and walk cycle).
export function drawFighter(ctx, fighter, t) {
  const def = fighter.def;
  const dir = fighter.facingRight ? 1 : -1;
  const feetX = fighter.x;
  const feetY = FLOOR - fighter.y;
  const pose = poseOf(fighter);
  const h = def.height;
  const flash = fighter.flash > 0;

  ctx.save();
  ctx.translate(feetX, feetY);
  ctx.scale(dir, 1);

  // Ground shadow, squashed when the fighter is airborne.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  const shadowW = 34 * (1 - Math.min(0.5, fighter.y / 300));
  ctx.beginPath();
  ctx.ellipse(0, 2, shadowW, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // A white hit-flash overlays the whole body for a few frames.
  const body = flash ? '#ffffff' : def.main;
  const dark = flash ? '#ffffff' : def.dark;
  const light = flash ? '#ffffff' : def.light;

  if (pose === 'down') {
    // Lying flat on the floor, stars circling overhead.
    ctx.rotate(-Math.PI / 2 + 0.06);
    drawBody(ctx, def, body, dark, light, 'idle', 0, h, t, fighter);
    ctx.restore();
    ctx.save();
    ctx.translate(feetX, feetY - h - 26);
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 3; i++) {
      const a = t * 0.06 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 12, Math.sin(a) * 5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const lean = pose === 'hit' ? -0.22 : pose === 'windup' ? -0.1 : pose === 'strike' ? 0.16 : pose === 'block' ? 0.08 : 0.04;
  ctx.rotate(lean);
  drawBody(ctx, def, body, dark, light, pose, fighter.walkCycle, h, t, fighter);
  ctx.restore();
}

// The body itself: legs, torso, arms, head — shaped differently per fighter.
function drawBody(ctx, def, body, dark, light, pose, walkCycle, h, t, fighter) {
  const slim = def.id === 'kira';
  const legSwing = pose === 'walk' ? Math.sin(walkCycle) * 10 : pose === 'jump' ? 8 : 0;
  const crouch = pose === 'block' ? 10 : pose === 'windup' ? 4 : 0;
  const top = -h + crouch;

  // Legs: two tapered limbs, one forward, one back.
  ctx.fillStyle = dark;
  ctx.fillRect(-9, -30 + crouch, 8, 30 - crouch);
  ctx.fillRect(2, -30 + crouch, 8, 30 - crouch);
  // Feet.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-11 + legSwing * 0.4, -6, 12, 6);
  ctx.fillRect(0 - legSwing * 0.4, -6, 12, 6);

  // Tail for Kira (a fox tail, tipped with ember light); Bram gets a stone sash.
  if (slim) {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-6, -52);
    ctx.quadraticCurveTo(-34, -44, -30, -18);
    ctx.quadraticCurveTo(-18, -28, -6, -34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(-30, -18);
    ctx.quadraticCurveTo(-32, -26, -26, -30);
    ctx.quadraticCurveTo(-20, -24, -18, -20);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = dark;
    ctx.fillRect(-14, -46, 28, 8);
    ctx.fillStyle = def.accent;
    ctx.fillRect(-14, -46, 28, 2);
  }

  // Torso: slim tapered for Kira, broad plate for Bram.
  ctx.fillStyle = body;
  ctx.beginPath();
  if (slim) {
    ctx.moveTo(-13, -30 + crouch);
    ctx.lineTo(-10, top + 26);
    ctx.lineTo(10, top + 26);
    ctx.lineTo(13, -30 + crouch);
  } else {
    ctx.moveTo(-19, -30 + crouch);
    ctx.lineTo(-16, top + 24);
    ctx.lineTo(16, top + 24);
    ctx.lineTo(19, -30 + crouch);
  }
  ctx.closePath();
  ctx.fill();
  // Belt / chest band.
  ctx.fillStyle = dark;
  ctx.fillRect(slim ? -13 : -19, -36 + crouch, slim ? 26 : 38, 5);

  // Arms depend on the pose: guard, strike, or idle sway.
  drawArms(ctx, def, body, dark, light, pose, fighter);

  // Head.
  const headY = top + 12;
  const headR = slim ? 13 : 14;
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(2, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  if (slim) {
    // Fox ears.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-8, headY - 8);
    ctx.lineTo(-12, headY - 26);
    ctx.lineTo(-1, headY - 14);
    ctx.closePath();
    ctx.moveTo(6, headY - 10);
    ctx.lineTo(12, headY - 26);
    ctx.lineTo(15, headY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(-8, headY - 10);
    ctx.lineTo(-10, headY - 20);
    ctx.lineTo(-3, headY - 13);
    ctx.closePath();
    ctx.fill();
    // Headband tails fluttering behind.
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, headY - 2);
    ctx.quadraticCurveTo(-20, headY + 2 + Math.sin(t * 0.1) * 3, -26, headY + 10);
    ctx.stroke();
  } else {
    // Horned helm: a band with two stone horns and a crest.
    ctx.fillStyle = dark;
    ctx.fillRect(-12, headY - 10, 28, 7);
    ctx.fillStyle = '#d8cdb8';
    ctx.beginPath();
    ctx.moveTo(-12, headY - 8);
    ctx.lineTo(-22, headY - 24);
    ctx.lineTo(-6, headY - 12);
    ctx.closePath();
    ctx.moveTo(16, headY - 8);
    ctx.lineTo(26, headY - 24);
    ctx.lineTo(10, headY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-2, headY - 22, 8, 8);
  }
  // Eyes: determined, looking toward the foe.
  ctx.fillStyle = '#14101c';
  ctx.fillRect(6, headY - 3, 4, 3);
  ctx.fillRect(slim ? -2 : -4, headY - 3, 3, 3);
  // Headband / brow line.
  ctx.fillStyle = slim ? def.accent : '#d8cdb8';
  ctx.fillRect(-10, headY - 8, 24, 2);

  // Victory pose: one fist raised (drawn by drawArms with pose 'win').
  if (pose === 'win') {
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(14, headY - 34, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Arms and fists, posed for the fighter's current action.
function drawArms(ctx, def, body, dark, light, pose, fighter) {
  const slim = def.id === 'kira';
  const reach = fighter.attack ? fighter.attack.reach : 0;
  ctx.fillStyle = body;
  ctx.strokeStyle = body;
  ctx.lineWidth = slim ? 6 : 9;
  ctx.lineCap = 'round';

  if (pose === 'strike' && fighter.attack) {
    // The striking limb, extended toward the foe by the move's reach.
    const ext = fighter.attack.key === 'kick' ? reach * 0.78 : reach * 0.7;
    if (fighter.attack.key === 'kick') {
      // A kick: the leg snaps out, foot glowing with the fighter's accent.
      ctx.strokeStyle = dark;
      ctx.lineWidth = slim ? 7 : 9;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(ext, -34);
      ctx.stroke();
      ctx.fillStyle = def.accent;
      ctx.fillRect(ext - 2, -40, 12, 10);
    } else {
      // A punch: fist out front, other arm tucked back.
      ctx.beginPath();
      ctx.moveTo(4, -62);
      ctx.lineTo(ext, -62);
      ctx.stroke();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(ext + 2, -62, slim ? 6 : 8, 0, Math.PI * 2);
      ctx.fill();
      if (fighter.attack.key === 'special') {
        // Ember Burst: the fist burns with a bright aura.
        ctx.fillStyle = 'rgba(255, 210, 62, 0.7)';
        ctx.beginPath();
        ctx.arc(ext + 2, -62, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ext + 2, -62, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(-4, -60);
      ctx.lineTo(-16, -48);
      ctx.stroke();
    }
    return;
  }

  if (pose === 'windup') {
    // Arm pulled back, ready to fire.
    ctx.beginPath();
    ctx.moveTo(2, -62);
    ctx.lineTo(-14, -58);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2, -60);
    ctx.lineTo(-12, -46);
    ctx.stroke();
    return;
  }

  if (pose === 'block') {
    // Both forearms crossed in front of the body.
    ctx.strokeStyle = dark;
    ctx.lineWidth = slim ? 7 : 10;
    ctx.beginPath();
    ctx.moveTo(-2, -64);
    ctx.lineTo(14, -52);
    ctx.moveTo(-2, -52);
    ctx.lineTo(14, -64);
    ctx.stroke();
    // A faint guard shimmer.
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(14, -58, 14, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    return;
  }

  if (pose === 'hit') {
    // Arms flung back by the impact.
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.lineTo(-16, -70);
    ctx.moveTo(0, -58);
    ctx.lineTo(-14, -44);
    ctx.stroke();
    return;
  }

  if (pose === 'win') {
    // One fist raised high.
    ctx.beginPath();
    ctx.moveTo(6, -62);
    ctx.lineTo(14, -92);
    ctx.stroke();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(15, -94, slim ? 6 : 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-4, -60);
    ctx.lineTo(-14, -44);
    ctx.stroke();
    return;
  }

  // Idle / walk / jump: relaxed guard, fists up.
  const sway = pose === 'walk' ? Math.sin(fighter.walkCycle) * 2 : 0;
  ctx.beginPath();
  ctx.moveTo(2, -62);
  ctx.lineTo(12, -52 + sway);
  ctx.moveTo(-2, -60);
  ctx.lineTo(8, -48 - sway);
  ctx.stroke();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(13, -51 + sway, slim ? 5 : 6, 0, Math.PI * 2);
  ctx.arc(9, -47 - sway, slim ? 5 : 6, 0, Math.PI * 2);
  ctx.fill();
}

// ---- HUD ------------------------------------------------------------------

function bar(ctx, x, y, w, h, frac, colour, flip) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a2c3c';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, Math.min(1, frac)) * w;
  ctx.fillStyle = frac > 0.3 ? colour : '#ff5a3c';
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
}

export function drawHUD(ctx, game) {
  const p1 = game.p1;
  const p2 = game.p2;

  // Health bars, draining toward the centre.
  bar(ctx, 40, 26, 360, 20, p1.health / 100, '#e5484d', false);
  bar(ctx, 560, 26, 360, 20, p2.health / 100, '#3e7bfa', true);

  // Names and round pips, below the meters so nothing overlaps.
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(p1.def.name, 40, 80);
  ctx.fillStyle = p1.def.accent;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(120 + i * 20, 75, 6, 0, Math.PI * 2);
    if (i < p1.roundsWon) ctx.fill();
    else { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(p2.def.name, 920, 80);
  ctx.fillStyle = p2.def.accent;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(840 - i * 20, 75, 6, 0, Math.PI * 2);
    if (i < p2.roundsWon) ctx.fill();
    else { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }
  }

  // Round timer in a stone medallion at the centre.
  ctx.fillStyle = '#2c1e24';
  ctx.beginPath();
  ctx.arc(480, 38, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), 480, 46);

  // Special meters under the health bars; full meters glow.
  const p1Full = p1.meter >= 100;
  const p2Full = p2.meter >= 100;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(40, 50, 200, 7);
  ctx.fillRect(720, 50, 200, 7);
  ctx.fillStyle = p1Full ? '#ffd23e' : '#ff9d5c';
  ctx.fillRect(40, 50, 200 * (p1.meter / 100), 7);
  ctx.fillStyle = p2Full ? '#ffd23e' : '#7fd4ff';
  ctx.fillRect(720 + 200 * (1 - p2.meter / 100), 50, 200 * (p2.meter / 100), 7);
  if (p1Full || p2Full) {
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#ffd23e';
    if (p1Full) { ctx.textAlign = 'left'; ctx.fillText('SPECIAL READY — press R', 40, 96); }
    if (p2Full) { ctx.textAlign = 'right'; ctx.fillText('SPECIAL READY — press M', 920, 96); }
  }

  // Round banner (ROUND 1 / FIGHT! / K.O. ...) drawn by main.js through this helper.
  if (game.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.bannerAlpha);
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = game.banner === 'K.O.!' ? '#ff3b30' : '#ffd23e';
    ctx.fillText(game.banner, 480, 220);
    ctx.restore();
  }
}

// ---- screens --------------------------------------------------------------

function drawButton(ctx, x, y, w, h, label, hover) {
  ctx.fillStyle = hover ? '#ffd23e' : '#e5484d';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#14101c';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 8);
  return { x, y, w, h };
}

export function drawTitleScreen(ctx, game, mouse) {
  // Big title, both fighters posed, controls, and a start button.
  ctx.fillStyle = 'rgba(10, 6, 16, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 74px sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 16;
  ctx.fillText('EMBER CLASH', 480, 130);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('A TWO-PLAYER FIGHTING GAME  •  BEST OF 3 ROUNDS', 480, 168);

  // The two fighters face off across the title.
  const kira = { ...game.p1, x: 330, y: 0, state: 'idle', facingRight: true, attack: null, flash: 0, walkCycle: 0 };
  const bram = { ...game.p2, x: 630, y: 0, state: 'idle', facingRight: false, attack: null, flash: 0, walkCycle: 0 };
  drawFighter(ctx, kira, game.clock);
  drawFighter(ctx, bram, game.clock);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('VS', 480, 400);

  ctx.fillStyle = 'rgba(10, 6, 16, 0.65)';
  ctx.fillRect(150, 426, 660, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px sans-serif';
  ctx.fillText('P1 — KIRA  •  A/D move  •  W jump  •  S block  •  F jab  •  G heavy  •  H kick  •  R special', 480, 444);
  ctx.fillText('P2 — BRAM  •  ←/→ move  •  ↑ jump  •  ↓ block  •  , jab  •  . heavy  •  / kick  •  M special', 480, 468);

  const hover = mouse && mouse.x >= 380 && mouse.x <= 580 && mouse.y >= 478 && mouse.y <= 522;
  game.startButton = drawButton(ctx, 380, 478, 200, 44, 'START FIGHT', hover);
}

export function drawWinnerScreen(ctx, game, mouse) {
  const winner = game.winner;
  ctx.fillStyle = 'rgba(10, 6, 16, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = winner.def.accent;
  ctx.font = 'bold 64px sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 16;
  ctx.fillText(`${winner.def.name} WINS!`, 480, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText(`${winner.def.title} takes the match, ${winner.roundsWon} rounds to ${game.loser.roundsWon}.`, 480, 190);

  // The fighters stay where the fight left them (drawn by drawFrame): the
  // winner raises a fist, the loser lies on the floor.
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px sans-serif';
  ctx.fillText('Press Enter or click REMATCH to fight again', 480, 452);
  const hover = mouse && mouse.x >= 380 && mouse.x <= 580 && mouse.y >= 470 && mouse.y <= 514;
  game.rematchButton = drawButton(ctx, 380, 470, 200, 44, 'REMATCH', hover);
}

// ---- frame ----------------------------------------------------------------

// Draw one whole frame: stage, fighters, sparks, HUD, and the current screen.
export function drawFrame(ctx, game, mouse) {
  ctx.save();
  if (game.shake > 0) {
    const mag = game.shake;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawStage(ctx, game.clock);
  if (game.phase === 'title') {
    drawTitleScreen(ctx, game, mouse);
  } else {
    drawFighter(ctx, game.p1, game.clock);
    drawFighter(ctx, game.p2, game.clock);
    drawSparks(ctx, game.sparks);
    drawHUD(ctx, game);
    if (game.phase === 'over') drawWinnerScreen(ctx, game, mouse);
  }
  ctx.restore();
}
