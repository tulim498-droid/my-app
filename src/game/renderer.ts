import {
  CollectibleCoin,
  Dragon,
  FireProjectile,
  FloatingText,
  GROUND_HEIGHT,
  PLAYABLE_HEIGHT,
  Particle,
  ShadowImp,
  Star,
  TowerObstacle,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../types/game';

export interface RenderState {
  time: number;
  scrollX: number;
  stars: Star[];
  dragon: Dragon;
  towers: TowerObstacle[];
  imps: ShadowImp[];
  coins: CollectibleCoin[];
  projectiles: FireProjectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  screenShake: number;
}

export function renderGame(ctx: CanvasRenderingContext2D, state: RenderState): void {
  ctx.save();

  if (state.screenShake > 0.2) {
    const dx = (Math.random() - 0.5) * state.screenShake;
    const dy = (Math.random() - 0.5) * state.screenShake;
    ctx.translate(dx, dy);
  }

  drawSkyAndMoon(ctx, state.time, state.stars);
  drawParallaxMountains(ctx, state.scrollX);
  drawParallaxCastles(ctx, state.scrollX, state.time);
  drawParallaxForest(ctx, state.scrollX);

  // Obstacles & Collectibles
  for (const tower of state.towers) {
    drawTowerObstacle(ctx, tower, state.time);
  }

  for (const imp of state.imps) {
    if (!imp.destroyed) {
      drawShadowImp(ctx, imp, state.time);
    }
  }

  for (const coin of state.coins) {
    if (!coin.collected) {
      drawCoin(ctx, coin, state.time);
    }
  }

  // Fire Projectiles (additive glow)
  drawFireProjectiles(ctx, state.projectiles);

  // Dragon
  drawDragon(ctx, state.dragon, state.time);

  // Particles & Floating Texts
  drawParticles(ctx, state.particles);
  drawGround(ctx, state.scrollX, state.time);
  drawFloatingTexts(ctx, state.floatingTexts);

  ctx.restore();
}

function drawSkyAndMoon(ctx: CanvasRenderingContext2D, time: number, stars: Star[]): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, PLAYABLE_HEIGHT);
  skyGrad.addColorStop(0, '#090D1F');
  skyGrad.addColorStop(0.45, '#17163B');
  skyGrad.addColorStop(0.8, '#2C1E4A');
  skyGrad.addColorStop(1, '#582538');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, PLAYABLE_HEIGHT);

  // Twinkling stars
  for (const star of stars) {
    const alpha = 0.35 + 0.55 * Math.sin(time * star.twinkleSpeed + star.phase);
    ctx.fillStyle = `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crescent Moon & Halo
  const moonX = WORLD_WIDTH * 0.78;
  const moonY = 92;
  const halo = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 115);
  halo.addColorStop(0, 'rgba(254, 243, 199, 0.28)');
  halo.addColorStop(0.45, 'rgba(251, 191, 36, 0.08)');
  halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 115, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 28, 0, Math.PI * 2);
  ctx.fill();

  // Carve crescent shadow
  ctx.fillStyle = '#11112E';
  ctx.beginPath();
  ctx.arc(moonX + 10, moonY - 6, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParallaxMountains(ctx: CanvasRenderingContext2D, scrollX: number): void {
  const offset = (scrollX * 0.14) % 320;
  ctx.fillStyle = '#19193A';
  ctx.beginPath();
  ctx.moveTo(0, PLAYABLE_HEIGHT);

  for (let x = -320; x <= WORLD_WIDTH + 320; x += 160) {
    const px = x - offset;
    const peakHeight = 145 + ((Math.abs(Math.floor(x / 160)) * 53) % 75);
    ctx.lineTo(px + 80, PLAYABLE_HEIGHT - peakHeight);
    ctx.lineTo(px + 160, PLAYABLE_HEIGHT - 45);
  }

  ctx.lineTo(WORLD_WIDTH, PLAYABLE_HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function drawParallaxCastles(ctx: CanvasRenderingContext2D, scrollX: number, time: number): void {
  const span = 480;
  const offset = (scrollX * 0.3) % span;

  for (let base = -span; base <= WORLD_WIDTH + span; base += span) {
    const cx = base - offset + 120;

    // Distant floating island & castle silhouette
    ctx.fillStyle = '#241D44';
    ctx.fillRect(cx, PLAYABLE_HEIGHT - 125, 42, 125);
    ctx.fillRect(cx + 42, PLAYABLE_HEIGHT - 95, 58, 95);
    ctx.fillRect(cx + 100, PLAYABLE_HEIGHT - 142, 36, 142);

    // Pointed spire roofs
    ctx.beginPath();
    ctx.moveTo(cx - 4, PLAYABLE_HEIGHT - 125);
    ctx.lineTo(cx + 21, PLAYABLE_HEIGHT - 165);
    ctx.lineTo(cx + 46, PLAYABLE_HEIGHT - 125);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 96, PLAYABLE_HEIGHT - 142);
    ctx.lineTo(cx + 118, PLAYABLE_HEIGHT - 186);
    ctx.lineTo(cx + 140, PLAYABLE_HEIGHT - 142);
    ctx.fill();

    // Glowing tower windows
    const glow = 0.65 + 0.25 * Math.sin(time * 3 + base);
    ctx.fillStyle = `rgba(251, 191, 36, ${glow.toFixed(2)})`;
    ctx.fillRect(cx + 16, PLAYABLE_HEIGHT - 108, 8, 13);
    ctx.fillRect(cx + 114, PLAYABLE_HEIGHT - 124, 7, 12);
    ctx.fillRect(cx + 66, PLAYABLE_HEIGHT - 74, 8, 11);
  }
}

function drawParallaxForest(ctx: CanvasRenderingContext2D, scrollX: number): void {
  const step = 48;
  const offset = (scrollX * 0.55) % step;
  ctx.fillStyle = '#13152A';

  ctx.beginPath();
  ctx.moveTo(0, PLAYABLE_HEIGHT);
  for (let x = -step; x <= WORLD_WIDTH + step; x += step) {
    const px = x - offset;
    const h = 38 + ((Math.abs(Math.floor(x / step)) * 29) % 28);
    ctx.lineTo(px + step * 0.5, PLAYABLE_HEIGHT - h);
    ctx.lineTo(px + step, PLAYABLE_HEIGHT - 12);
  }
  ctx.lineTo(WORLD_WIDTH, PLAYABLE_HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function drawTowerObstacle(ctx: CanvasRenderingContext2D, tower: TowerObstacle, time: number): void {
  const { x, width, gapTop, gapHeight, style, briar } = tower;
  const gapBottom = gapTop + gapHeight;

  // Draw burnable Briar Barrier inside the gap first so tower borders frame it cleanly
  if (briar && !briar.destroyed) {
    drawBriarBarrier(ctx, x, width, briar, time);
  }

  // Palette per fantasy tower style
  const palette =
    style === 'obsidian'
      ? { body: '#1E293B', dark: '#0F172A', trim: '#475569', rune: '#38BDF8' }
      : style === 'crystal'
      ? { body: '#312E81', dark: '#1E1B4B', trim: '#6366F1', rune: '#C084FC' }
      : { body: '#374151', dark: '#1F2937', trim: '#6B7280', rune: '#F59E0B' };

  // Top tower
  if (gapTop > 0) {
    drawSinglePillar(ctx, x, 0, width, gapTop, 'top', palette, time, tower.id);
  }

  // Bottom tower
  const bottomHeight = PLAYABLE_HEIGHT - gapBottom;
  if (bottomHeight > 0) {
    drawSinglePillar(ctx, x, gapBottom, width, bottomHeight, 'bottom', palette, time, tower.id + 7);
  }
}

function drawSinglePillar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  side: 'top' | 'bottom',
  palette: { body: string; dark: string; trim: string; rune: string },
  time: number,
  seed: number
): void {
  const grad = ctx.createLinearGradient(x, 0, x + width, 0);
  grad.addColorStop(0, palette.dark);
  grad.addColorStop(0.25, palette.body);
  grad.addColorStop(0.8, palette.body);
  grad.addColorStop(1, palette.dark);

  ctx.fillStyle = grad;
  ctx.fillRect(x, y, width, height);

  // Subtle horizontal stone brick seams
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 1.5;
  for (let sy = y + 24; sy < y + height - 20; sy += 26) {
    ctx.beginPath();
    ctx.moveTo(x + 2, sy);
    ctx.lineTo(x + width - 2, sy);
    ctx.stroke();
  }

  // Glowing arcane rune stripe down center
  const pulse = 0.5 + 0.35 * Math.sin(time * 3.2 + seed);
  ctx.fillStyle = palette.rune;
  ctx.globalAlpha = pulse * 0.6;
  const runeStart = side === 'top' ? y + 12 : y + 32;
  const runeEnd = side === 'top' ? y + height - 32 : y + height - 12;
  for (let ry = runeStart; ry < runeEnd; ry += 28) {
    ctx.beginPath();
    ctx.moveTo(x + width / 2, ry);
    ctx.lineTo(x + width / 2 + 5, ry + 7);
    ctx.lineTo(x + width / 2, ry + 14);
    ctx.lineTo(x + width / 2 - 5, ry + 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Battlement cap near the gap
  const capH = 22;
  const capY = side === 'top' ? y + height - capH : y;
  ctx.fillStyle = palette.trim;
  ctx.fillRect(x - 5, capY, width + 10, capH);

  ctx.strokeStyle = palette.dark;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 5, capY, width + 10, capH);

  // Crenellations pointing into the gap
  const toothW = 13;
  const toothH = 8;
  ctx.fillStyle = palette.trim;
  for (let tx = x - 3; tx < x + width; tx += 22) {
    const ty = side === 'top' ? capY + capH : capY - toothH;
    ctx.fillRect(tx, ty, toothW, toothH);
  }

  // Torch glow on cap
  if (height > 65) {
    const torchY = side === 'top' ? capY - 12 : capY + capH + 12;
    const torchX = x + width * 0.22;
    const flicker = 6 + Math.sin(time * 16 + seed) * 1.5;
    const flameGlow = ctx.createRadialGradient(torchX, torchY, 1, torchX, torchY, 16);
    flameGlow.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
    flameGlow.addColorStop(0.5, 'rgba(249, 115, 22, 0.45)');
    flameGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = flameGlow;
    ctx.beginPath();
    ctx.arc(torchX, torchY, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.arc(torchX, torchY, flicker * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBriarBarrier(
  ctx: CanvasRenderingContext2D,
  towerX: number,
  towerWidth: number,
  briar: NonNullable<TowerObstacle['briar']>,
  time: number
): void {
  const bx = towerX + 12;
  const bw = towerWidth - 24;
  const by = briar.y;
  const bh = briar.height;

  ctx.save();
  if (briar.burnFlash > 0) {
    ctx.shadowColor = '#F97316';
    ctx.shadowBlur = 14;
  }

  // Wooden stake lattice
  ctx.fillStyle = briar.burnFlash > 0 ? '#FB923C' : '#5C3A21';
  ctx.fillRect(bx + 6, by, 7, bh);
  ctx.fillRect(bx + bw - 13, by, 7, bh);

  // Tangled thorny vines
  ctx.strokeStyle = briar.burnFlash > 0 ? '#FEF08A' : '#3F6212';
  ctx.lineWidth = 4;
  for (let vy = by + 8; vy < by + bh - 4; vy += 16) {
    ctx.beginPath();
    ctx.moveTo(bx, vy);
    ctx.bezierCurveTo(
      bx + bw * 0.35,
      vy - 8 + Math.sin(time * 4 + vy) * 2,
      bx + bw * 0.65,
      vy + 8,
      bx + bw,
      vy
    );
    ctx.stroke();
  }

  // Glowing amber-red thorns indicating burnability
  ctx.fillStyle = '#EF4444';
  for (let vy = by + 12; vy < by + bh - 8; vy += 20) {
    ctx.beginPath();
    ctx.arc(bx + bw * 0.5 + Math.sin(vy) * 7, vy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShadowImp(ctx: CanvasRenderingContext2D, imp: ShadowImp, time: number): void {
  ctx.save();
  ctx.translate(imp.x, imp.y);

  const wingFlap = Math.sin(time * 14 + imp.phase) * 9;

  // Bat wings
  ctx.fillStyle = imp.hitFlash > 0 ? '#FCA5A5' : '#311042';
  ctx.strokeStyle = '#581C87';
  ctx.lineWidth = 1.5;

  // Left/right swept wings
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.quadraticCurveTo(dir * 18, -18 + wingFlap, dir * 24, -4 + wingFlap);
    ctx.lineTo(dir * 14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Body
  ctx.fillStyle = imp.hitFlash > 0 ? '#F97316' : '#4C1D95';
  ctx.beginPath();
  ctx.arc(0, 0, imp.radius, 0, Math.PI * 2);
  ctx.fill();

  // Horns
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(-7, -imp.radius + 3);
  ctx.lineTo(-12, -imp.radius - 9);
  ctx.lineTo(-2, -imp.radius + 1);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(7, -imp.radius + 3);
  ctx.lineTo(12, -imp.radius - 9);
  ctx.lineTo(2, -imp.radius + 1);
  ctx.fill();

  // Glowing fierce eyes (facing left toward dragon)
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(-6, -2, 3.2, 0, Math.PI * 2);
  ctx.arc(3, -2, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCoin(ctx: CanvasRenderingContext2D, coin: CollectibleCoin, time: number): void {
  const spin = Math.cos(time * 5 + coin.phase);
  const rx = Math.max(3, Math.abs(spin) * coin.radius);

  ctx.save();
  ctx.translate(coin.x, coin.y);

  // Subtle aura
  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, coin.radius + 8);
  if (coin.kind === 'ruby') {
    aura.addColorStop(0, 'rgba(244, 63, 94, 0.45)');
    aura.addColorStop(1, 'rgba(244, 63, 94, 0)');
  } else {
    aura.addColorStop(0, 'rgba(250, 204, 21, 0.4)');
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
  }
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, coin.radius + 8, 0, Math.PI * 2);
  ctx.fill();

  if (coin.kind === 'ruby') {
    // Faceted Ruby Gem
    ctx.fillStyle = '#E11D48';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -coin.radius);
    ctx.lineTo(rx, 0);
    ctx.lineTo(0, coin.radius);
    ctx.lineTo(-rx, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, -coin.radius * 0.55);
    ctx.lineTo(rx * 0.45, -coin.radius * 0.1);
    ctx.lineTo(0, coin.radius * 0.1);
    ctx.closePath();
    ctx.fill();
  } else {
    // Spinning Gold Dragon Coin
    const grad = ctx.createLinearGradient(-rx, -coin.radius, rx, coin.radius);
    grad.addColorStop(0, '#FEF08A');
    grad.addColorStop(0.5, '#F59E0B');
    grad.addColorStop(1, '#B45309');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, coin.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (rx > 6) {
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.55, coin.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawDragon(ctx: CanvasRenderingContext2D, dragon: Dragon, time: number): void {
  ctx.save();
  ctx.translate(dragon.x, dragon.y);
  ctx.rotate(dragon.rotation);

  const wingAngle = Math.sin(dragon.wingPhase) * 0.72;
  const tailSway = Math.sin(time * 9) * 4;

  // Back wing
  ctx.save();
  ctx.translate(-4, -6);
  ctx.rotate(-0.45 + wingAngle * 0.75);
  ctx.fillStyle = '#7F1D1D';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-14, -24, -28, -16);
  ctx.lineTo(-14, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Articulated swaying tail
  ctx.strokeStyle = '#B91C1C';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.quadraticCurveTo(-28, 8 + tailSway, -40, -2 + tailSway);
  ctx.stroke();

  // Tail spade tip
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(-40, -2 + tailSway);
  ctx.lineTo(-49, -7 + tailSway);
  ctx.lineTo(-45, 2 + tailSway);
  ctx.lineTo(-49, 7 + tailSway);
  ctx.closePath();
  ctx.fill();

  // Dragon torso
  const bodyGrad = ctx.createLinearGradient(-16, -14, 16, 16);
  bodyGrad.addColorStop(0, '#EF4444');
  bodyGrad.addColorStop(0.65, '#DC2626');
  bodyGrad.addColorStop(1, '#991B1B');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 2, 20, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Golden belly scales
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.ellipse(2, 9, 13, 6.5, 0, 0, Math.PI);
  ctx.fill();

  // Neck & Head
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.ellipse(15, -6, 13, 10, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Snout / Upper Jaw
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.moveTo(20, -13);
  ctx.lineTo(34, -8);
  ctx.lineTo(33, -2);
  ctx.lineTo(18, -2);
  ctx.closePath();
  ctx.fill();

  // Lower Jaw (opens when breathing fire!)
  const jawDrop = dragon.isBreathingFire ? 6 : 1;
  ctx.fillStyle = '#991B1B';
  ctx.beginPath();
  ctx.moveTo(18, -2);
  ctx.lineTo(31, -1 + jawDrop * 0.5);
  ctx.lineTo(29, 4 + jawDrop);
  ctx.lineTo(16, 4);
  ctx.closePath();
  ctx.fill();

  // Inner mouth ember glow when breathing fire
  if (dragon.isBreathingFire) {
    const glow = ctx.createRadialGradient(28, -1, 1, 28, -1, 16);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    glow.addColorStop(0.6, 'rgba(249, 115, 22, 0.55)');
    glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(28, -1, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Curved Horns
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.moveTo(10, -13);
  ctx.quadraticCurveTo(2, -26, -6, -24);
  ctx.quadraticCurveTo(3, -18, 7, -11);
  ctx.fill();

  // Dorsal spine spikes
  ctx.fillStyle = '#F59E0B';
  for (let i = 0; i < 3; i++) {
    const sx = -10 + i * 7;
    ctx.beginPath();
    ctx.moveTo(sx, -11);
    ctx.lineTo(sx - 3, -18);
    ctx.lineTo(sx + 3, -12);
    ctx.fill();
  }

  // Fierce Dragon Eye
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.ellipse(20, -8, 3.6, 2.8, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(21, -8, 1.3, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front Articulated Wing
  ctx.save();
  ctx.translate(-2, -1);
  ctx.rotate(wingAngle);
  ctx.fillStyle = '#B91C1C';
  ctx.strokeStyle = '#FCA5A5';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-10, -28, -28, -22);
  ctx.lineTo(-22, -8);
  ctx.lineTo(-14, -12);
  ctx.lineTo(-9, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawFireProjectiles(ctx: CanvasRenderingContext2D, projectiles: FireProjectile[]): void {
  if (projectiles.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of projectiles) {
    const ratio = p.life / p.maxLife;
    const radius = p.radius * (0.7 + 0.5 * (1 - ratio));
    const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, radius * 1.9);
    grad.addColorStop(0, `rgba(254, 249, 195, ${(ratio * 0.95).toFixed(2)})`);
    grad.addColorStop(0.45, `rgba(249, 115, 22, ${(ratio * 0.8).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.kind === 'flame' || p.kind === 'ember' || p.kind === 'coin') {
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawGround(ctx: CanvasRenderingContext2D, scrollX: number, time: number): void {
  const y = PLAYABLE_HEIGHT;

  // Base dark basalt earth
  const groundGrad = ctx.createLinearGradient(0, y, 0, WORLD_HEIGHT);
  groundGrad.addColorStop(0, '#27272A');
  groundGrad.addColorStop(0.25, '#18181B');
  groundGrad.addColorStop(1, '#09090B');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, y, WORLD_WIDTH, GROUND_HEIGHT);

  // Top stone trim with subtle ember seam
  ctx.fillStyle = '#3F3F46';
  ctx.fillRect(0, y, WORLD_WIDTH, 6);

  const emberAlpha = 0.35 + 0.15 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(234, 88, 12, ${emberAlpha.toFixed(2)})`;
  ctx.fillRect(0, y + 6, WORLD_WIDTH, 2);

  // Scrolling stone slabs
  const tileW = 48;
  const offset = scrollX % tileW;
  ctx.strokeStyle = '#3F3F46';
  ctx.lineWidth = 2;
  for (let tx = -tileW; tx <= WORLD_WIDTH + tileW; tx += tileW) {
    const px = tx - offset;
    ctx.beginPath();
    ctx.moveTo(px, y + 8);
    ctx.lineTo(px - 10, WORLD_HEIGHT);
    ctx.stroke();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  ctx.save();
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (const t of texts) {
    const alpha = Math.max(0, t.life / t.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#09090B';
    ctx.fillText(t.text, t.x + 1.5, t.y + 1.5);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.restore();
}
