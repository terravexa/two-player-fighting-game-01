// stages.js — the arena backdrop for Ember Clash.
// One job: paint the dusk fighting ground (sky, low sun, mountain ridge, torches,
// stone floor) and keep a small flicker clock the renderer can read. No gameplay here.

export const STAGE = {
  width: 960,
  height: 540,
  floorY: 452,
  leftWall: 52,
  rightWall: 908,
};

// Torch posts stand at both ends of the fighting ground.
const TORCHES = [
  { x: 96, y: 452 },
  { x: 864, y: 452 },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// A cheap deterministic wobble so flames flicker without any random state.
export function flameWobble(t, seed) {
  return Math.sin(t * 0.11 + seed * 1.7) * 0.5
    + Math.sin(t * 0.23 + seed * 3.1) * 0.3
    + Math.sin(t * 0.041 + seed) * 0.2;
}

export function drawStage(ctx, t) {
  const W = STAGE.width;
  const H = STAGE.height;

  // Dusk sky: deep violet at the top melting into ember orange at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, STAGE.floorY);
  sky.addColorStop(0, '#1b1233');
  sky.addColorStop(0.45, '#4a2350');
  sky.addColorStop(0.8, '#a83c2e');
  sky.addColorStop(1, '#e07b39');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, STAGE.floorY);

  // Low ember sun with a soft halo.
  const sunX = 480;
  const sunY = 330;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  halo.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  halo.addColorStop(0.35, 'rgba(255, 150, 70, 0.45)');
  halo.addColorStop(1, 'rgba(255, 120, 50, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();

  // Two mountain ridges, far one hazy, near one darker, so the floor never floats.
  ctx.fillStyle = '#5b2f52';
  ctx.beginPath();
  ctx.moveTo(0, 400);
  ctx.lineTo(140, 300);
  ctx.lineTo(300, 386);
  ctx.lineTo(470, 288);
  ctx.lineTo(640, 392);
  ctx.lineTo(800, 306);
  ctx.lineTo(960, 398);
  ctx.lineTo(960, 452);
  ctx.lineTo(0, 452);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#3a2140';
  ctx.beginPath();
  ctx.moveTo(0, 430);
  ctx.lineTo(110, 352);
  ctx.lineTo(250, 424);
  ctx.lineTo(400, 348);
  ctx.lineTo(560, 428);
  ctx.lineTo(720, 356);
  ctx.lineTo(860, 426);
  ctx.lineTo(960, 372);
  ctx.lineTo(960, 452);
  ctx.lineTo(0, 452);
  ctx.closePath();
  ctx.fill();

  // Stone floor: dark slabs with a warm centre strip where the fight happens.
  const floor = ctx.createLinearGradient(0, STAGE.floorY, 0, H);
  floor.addColorStop(0, '#4d3a4a');
  floor.addColorStop(0.12, '#3a2c3c');
  floor.addColorStop(1, '#241a26');
  ctx.fillStyle = floor;
  ctx.fillRect(0, STAGE.floorY, W, H - STAGE.floorY);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 40; x < W; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, STAGE.floorY + 6);
    ctx.lineTo(x - 18, H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, STAGE.floorY + 34);
  ctx.lineTo(W, STAGE.floorY + 34);
  ctx.stroke();

  // A glowing ember line along the floor's edge marks the fighting ground.
  ctx.fillStyle = 'rgba(255, 140, 60, 0.55)';
  ctx.fillRect(0, STAGE.floorY - 2, W, 3);

  // Torches: posts, bowls, and layered flames that flicker with the clock.
  for (let i = 0; i < TORCHES.length; i++) {
    const torch = TORCHES[i];
    const wob = flameWobble(t, i + 1);
    // Warm light pool on the floor.
    const glow = ctx.createRadialGradient(torch.x, torch.y - 46, 4, torch.x, torch.y - 46, 90);
    glow.addColorStop(0, 'rgba(255, 170, 70, 0.30)');
    glow.addColorStop(1, 'rgba(255, 140, 50, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(torch.x - 90, torch.y - 136, 180, 180);
    // Post and bowl.
    ctx.fillStyle = '#2c1e24';
    ctx.fillRect(torch.x - 4, torch.y - 52, 8, 52);
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    ctx.moveTo(torch.x - 12, torch.y - 52);
    ctx.lineTo(torch.x + 12, torch.y - 52);
    ctx.lineTo(torch.x + 6, torch.y - 40);
    ctx.lineTo(torch.x - 6, torch.y - 40);
    ctx.closePath();
    ctx.fill();
    // Outer flame, then a hotter core, both leaning with the wobble.
    const lean = wob * 5;
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath();
    ctx.moveTo(torch.x - 11, torch.y - 50);
    ctx.quadraticCurveTo(torch.x + lean - 14, torch.y - 78, torch.x + lean, torch.y - 92 - wob * 4);
    ctx.quadraticCurveTo(torch.x + lean + 14, torch.y - 78, torch.x + 11, torch.y - 50);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(torch.x - 6, torch.y - 50);
    ctx.quadraticCurveTo(torch.x + lean * 0.6 - 8, torch.y - 68, torch.x + lean * 0.6, torch.y - 78 - wob * 3);
    ctx.quadraticCurveTo(torch.x + lean * 0.6 + 8, torch.y - 68, torch.x + 6, torch.y - 50);
    ctx.closePath();
    ctx.fill();
    // Rising embers.
    ctx.fillStyle = 'rgba(255, 190, 90, 0.8)';
    for (let e = 0; e < 3; e++) {
      const rise = ((t * 0.9 + e * 37 + i * 53) % 60) / 60;
      const ex = torch.x + Math.sin((t + e * 29 + i * 11) * 0.05) * 8 - 4;
      const ey = torch.y - 96 - rise * 46;
      ctx.globalAlpha = 0.8 * (1 - rise);
      ctx.fillRect(ex, ey, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  // Faint drifting ash across the whole scene.
  ctx.fillStyle = 'rgba(255, 200, 140, 0.35)';
  for (let a = 0; a < 14; a++) {
    const ax = ((a * 173 + t * (0.2 + (a % 3) * 0.12)) % 1000) - 20;
    const ay = 60 + ((a * 97 + t * 0.35) % 360);
    ctx.fillRect(ax, ay, 2, 2);
  }
}

// The fighting ground's bounds, used by the physics step.
export function clampToStage(x, halfWidth) {
  return Math.max(STAGE.leftWall + halfWidth, Math.min(STAGE.rightWall - halfWidth, x));
}

export function lerpColor(a, b, t) {
  return lerp(a, b, t);
}
