import {
  BossEntity,
  DanceChallengeState,
  DirectionKey,
  EnemyEntity,
  EnemyProjectile,
  FinaleCinematicState,
  FloatingText,
  HatProjectile,
  LevelConfig,
  Particle,
  PlayerEntity,
} from './types';

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;
export const FLOOR_TOP = 305;
export const FLOOR_BOTTOM = 505;

export interface RenderScenePayload {
  level: LevelConfig;
  time: number;
  cameraShake: number;
  score: number;
  hiScore: number;
  lives: number;
  wave: number;
  player: PlayerEntity;
  hat: HatProjectile;
  enemies: EnemyEntity[];
  bosses: BossEntity[];
  projectiles: EnemyProjectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  dance: DanceChallengeState;
  finale: FinaleCinematicState | null;
}

// Cached 16-bit procedural dithered stone/asphalt texture (like Sega System 18 Moonwalker)
let cachedStonePattern: CanvasPattern | null = null;
function getStonePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedStonePattern) return cachedStonePattern;
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 64;
  tile.height = 64;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  const baseColors = ['#64748B', '#708090', '#7B8A9B', '#586678', '#8695A6'];
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      tctx.fillStyle = baseColors[hash % baseColors.length];
      tctx.fillRect(x, y, 2, 2);
    }
  }
  cachedStonePattern = ctx.createPattern(tile, 'repeat');
  return cachedStonePattern;
}

export function renderGameScene(
  ctx: CanvasRenderingContext2D,
  scene: RenderScenePayload
) {
  ctx.save();
  if (scene.cameraShake > 0.2) {
    const sx = (Math.random() - 0.5) * scene.cameraShake;
    const sy = (Math.random() - 0.5) * scene.cameraShake;
    ctx.translate(sx, sy);
  }

  // 1. 1990 Arcade Stage Environment (Textured Diagonal Street + Foliage/Architecture + Teal Steel Doors)
  drawStageBackground(ctx, scene.level, scene.time, scene.finale !== null);

  // 2. Floor Dance Mechanics (Illuminated Tiles / Spotlight / Mirror)
  drawDanceFloorElements(ctx, scene);

  // 3. Y-Sorted Actors (2.5D arcade depth)
  const drawables: { y: number; draw: () => void }[] = [];

  drawables.push({
    y: scene.player.y,
    draw: () => drawSmoothCriminalHero(ctx, scene.player, scene.time),
  });

  for (const enemy of scene.enemies) {
    if (enemy.state === 'DEAD') continue;
    drawables.push({
      y: enemy.y,
      draw: () => drawEnemy(ctx, enemy, scene.time),
    });
  }

  for (const boss of scene.bosses) {
    if (boss.hp <= 0 && !scene.finale) continue;
    drawables.push({
      y: boss.y,
      draw: () => drawBoss(ctx, boss, scene.level.boss.kind, scene.time),
    });
  }

  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) {
    item.draw();
  }

  // 4. Hat Boomerang Projectile
  if (scene.hat.active) {
    drawFlyingFedora(ctx, scene.hat);
  }

  // 5. Enemy Projectiles
  for (const proj of scene.projectiles) {
    drawEnemyProjectile(ctx, proj);
  }

  // 6. Particles & Floating Texts
  drawParticles(ctx, scene.particles);
  drawFloatingTexts(ctx, scene.floatingTexts);

  // 7. Foreground 16-bit Framing Foliage / Curb Border (matches Moonwalker arcade depth!)
  drawForegroundArcadeBorder(ctx, scene.level);

  // 8. In-Canvas 1990 Moonwalker Arcade HUD (TOP, ROUND/STAGE, 1P MJ Portrait + Yellow Bar, CREDIT)
  if (!scene.finale) {
    drawMoonwalkerArcadeHUD(ctx, scene);
  }

  // 9. Boss Dance Mechanic Beat Ring & Arrows
  if (scene.dance.active && !scene.finale) {
    drawDanceMechanicOverlay(ctx, scene.dance, scene.level.accentColor, scene.time);
  }

  // 10. Level 8 High-Impact Musical Finale Overlay
  if (scene.finale) {
    drawFinaleOverlay(ctx, scene.finale, scene.time);
  }

  ctx.restore();
}

function drawShadedFoliageCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  leafMain: string,
  leafHighlight: string,
  leafShadow: string
) {
  ctx.fillStyle = leafShadow;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = leafMain;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.2, cy, rx * 0.72, ry * 0.75, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + rx * 0.25, cy - 3, rx * 0.65, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = leafHighlight;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.15, cy - ry * 0.28, rx * 0.42, ry * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawArcadeSteelDoor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string
) {
  ctx.save();
  // Isometric-angled 1990 Moonwalker teal metallic double doors!
  ctx.translate(x, y);
  // Side depth frame
  ctx.fillStyle = '#0F292E';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-16, 12);
  ctx.lineTo(-16, h + 12);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Door face
  const doorGrad = ctx.createLinearGradient(0, 0, w, h);
  doorGrad.addColorStop(0, '#3B7A80');
  doorGrad.addColorStop(1, '#1E4E54');
  ctx.fillStyle = doorGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 18);
  ctx.lineTo(w, h + 18);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Center seam & twin recessed vertical windows
  ctx.strokeStyle = '#133136';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 9);
  ctx.lineTo(w * 0.5, h + 9);
  ctx.stroke();

  ctx.fillStyle = '#67E8F9';
  ctx.globalAlpha = 0.45;
  ctx.fillRect(w * 0.24, 22, 7, 36);
  ctx.fillRect(w * 0.68, 28, 7, 36);
  ctx.globalAlpha = 1;

  // Door handles
  ctx.fillStyle = accent;
  ctx.fillRect(w * 0.38, h * 0.52, 5, 16);
  ctx.fillRect(w * 0.56, h * 0.56, 5, 16);
  ctx.restore();
}

function drawStageBackground(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  time: number,
  isFinale: boolean
) {
  // 1. Deep nocturnal upper backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
  bgGrad.addColorStop(0, level.skyTop);
  bgGrad.addColorStop(1, level.skyBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // 2. Textured 16-bit Street / Floor Surface (diagonal perspective slant like Moonwalker!)
  const stonePat = getStonePattern(ctx);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_TOP - 25);
  ctx.lineTo(CANVAS_WIDTH, FLOOR_TOP - 75);
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.lineTo(0, CANVAS_HEIGHT);
  ctx.closePath();
  ctx.clip();

  if (stonePat) {
    ctx.fillStyle = stonePat;
    ctx.fillRect(0, FLOOR_TOP - 80, CANVAS_WIDTH, CANVAS_HEIGHT - FLOOR_TOP + 85);
  } else {
    ctx.fillStyle = '#64748B';
    ctx.fillRect(0, FLOOR_TOP - 80, CANVAS_WIDTH, CANVAS_HEIGHT - FLOOR_TOP + 85);
  }

  // Stage-specific floor atmosphere tint
  const tintMap: Record<LevelConfig['themeKey'], string> = {
    club30: 'rgba(100, 116, 139, 0.25)',
    alley: 'rgba(30, 58, 138, 0.35)',
    cemetery: 'rgba(20, 83, 45, 0.38)',
    subway: 'rgba(39, 39, 42, 0.42)',
    opera: 'rgba(127, 29, 29, 0.36)',
    casino: 'rgba(120, 53, 15, 0.34)',
    manor: 'rgba(59, 7, 100, 0.36)',
    cathedral: 'rgba(69, 10, 10, 0.45)',
  };
  ctx.fillStyle = tintMap[level.themeKey];
  ctx.fillRect(0, FLOOR_TOP - 80, CANVAS_WIDTH, CANVAS_HEIGHT - FLOOR_TOP + 85);

  // Weathered asphalt cracks & dark street puddles (matching Moonwalker reference!)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(230, 385, 58, 22, -0.2, 0, Math.PI * 2);
  ctx.ellipse(690, 440, 74, 26, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(140, 415);
  ctx.lineTo(205, 395);
  ctx.lineTo(255, 408);
  ctx.lineTo(310, 386);
  ctx.moveTo(590, 355);
  ctx.lineTo(655, 368);
  ctx.lineTo(715, 348);
  ctx.stroke();

  // Diagonal curb / pavement edge line
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_TOP - 25);
  ctx.lineTo(CANVAS_WIDTH, FLOOR_TOP - 75);
  ctx.stroke();

  ctx.restore();

  // 3. Upper Architectural & 16-bit Foliage Framing + Iconic Teal Doors
  const foliagePalette: Record<
    LevelConfig['themeKey'],
    { main: string; hi: string; sh: string }
  > = {
    club30: { main: '#2F4F3E', hi: '#7A8C5E', sh: '#0F1C17' },
    alley: { main: '#1E293B', hi: '#475569', sh: '#090D16' },
    cemetery: { main: '#1B3B2B', hi: '#4D7C5D', sh: '#06130D' },
    subway: { main: '#27272A', hi: '#52525B', sh: '#09090B' },
    opera: { main: '#6B141A', hi: '#B91C1C', sh: '#280508' },
    casino: { main: '#5B3A18', hi: '#B4823E', sh: '#241405' },
    manor: { main: '#2E1A47', hi: '#6D4C9E', sh: '#11081F' },
    cathedral: { main: '#2D1422', hi: '#7F1D1D', sh: '#0D050A' },
  };
  const fp = foliagePalette[level.themeKey];

  // Upper stone/brick wall band
  ctx.fillStyle = '#0B1018';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(CANVAS_WIDTH, 0);
  ctx.lineTo(CANVAS_WIDTH, FLOOR_TOP - 75);
  ctx.lineTo(0, FLOOR_TOP - 25);
  ctx.closePath();
  ctx.fill();

  // Stage-specific iconic backdrop landmarks
  if (level.themeKey === 'cemetery') {
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(820, 74, 42, 0, Math.PI * 2);
    ctx.fill();
  } else if (level.themeKey === 'cathedral') {
    const moonColor = isFinale ? '#FACC15' : '#DC2626';
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(480, 92, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09050F';
    ctx.beginPath();
    ctx.arc(480 + Math.sin(time * 0.5) * 3, 92, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = moonColor;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (level.themeKey === 'subway') {
    const trainX = ((time * 420) % 1600) - 350;
    ctx.fillStyle = '#27272A';
    ctx.fillRect(trainX, 110, 290, 90);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
    for (let w = 0; w < 4; w++) {
      ctx.fillRect(trainX + 20 + w * 68, 128, 46, 36);
    }
  }

  // Dense Moonwalker-style shaded upper shrubbery / stone blocks along the wall
  for (let i = 0; i < 14; i++) {
    const bx = i * 74 + 18;
    const by = FLOOR_TOP - 40 - (i * 3.6);
    if (i === 9 || i === 10) continue; // leave opening for iconic arcade door!
    drawShadedFoliageCluster(
      ctx,
      bx,
      by - 28,
      46,
      36,
      fp.main,
      fp.hi,
      fp.sh
    );
    drawShadedFoliageCluster(
      ctx,
      bx - 16,
      by - 88,
      44,
      34,
      fp.main,
      fp.hi,
      fp.sh
    );
  }

  // Iconic Isometric Teal Arcade Doors (exact nod to the Moonwalker screenshot!)
  drawArcadeSteelDoor(ctx, 645, 95, 108, 132, level.accentColor);

  // Iron fence / architectural bars on far right & left
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  for (let gx = 820; gx < 950; gx += 18) {
    ctx.beginPath();
    ctx.moveTo(gx, 140);
    ctx.lineTo(gx, 225);
    ctx.stroke();
  }

  // Alley rain streaks for Level 2
  if (level.themeKey === 'alley') {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 36; i++) {
      const rx = (i * 79 + time * 210) % CANVAS_WIDTH;
      const ry = (i * 97 + time * 560) % CANVAS_HEIGHT;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 18);
      ctx.stroke();
    }
  }
}

function drawForegroundArcadeBorder(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig
) {
  // Bottom-left & bottom-right foreground silhouettes just like Moonwalker's lower frame
  const fgPalette: Record<
    LevelConfig['themeKey'],
    { main: string; hi: string; sh: string }
  > = {
    club30: { main: '#243B2E', hi: '#717B50', sh: '#0A100D' },
    alley: { main: '#1E293B', hi: '#334155', sh: '#060911' },
    cemetery: { main: '#14291E', hi: '#3B664A', sh: '#040B07' },
    subway: { main: '#18181B', hi: '#3F3F46', sh: '#050507' },
    opera: { main: '#450A0A', hi: '#991B1B', sh: '#190303' },
    casino: { main: '#422006', hi: '#92400E', sh: '#140902' },
    manor: { main: '#24123B', hi: '#581C87', sh: '#090412' },
    cathedral: { main: '#1E0B14', hi: '#6B1324', sh: '#070306' },
  };
  const fp = fgPalette[level.themeKey];

  // Subtle dark diagonal foreground shadow lip at bottom corners
  ctx.fillStyle = 'rgba(4, 7, 14, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, CANVAS_HEIGHT - 125);
  ctx.lineTo(280, CANVAS_HEIGHT);
  ctx.lineTo(0, CANVAS_HEIGHT);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 4; i++) {
    drawShadedFoliageCluster(
      ctx,
      36 + i * 54,
      CANVAS_HEIGHT - 18 + i * 8,
      42,
      28,
      fp.main,
      fp.hi,
      fp.sh
    );
  }
  for (let i = 0; i < 3; i++) {
    drawShadedFoliageCluster(
      ctx,
      CANVAS_WIDTH - 40 - i * 58,
      CANVAS_HEIGHT - 10,
      44,
      26,
      fp.main,
      fp.hi,
      fp.sh
    );
  }
}

function drawMoonwalkerArcadeHUD(
  ctx: CanvasRenderingContext2D,
  scene: RenderScenePayload
) {
  ctx.save();
  ctx.font = 'bold 14px "Press Start 2P", monospace';
  ctx.textBaseline = 'top';

  const drawArcadeText = (
    text: string,
    x: number,
    y: number,
    color: string,
    align: CanvasTextAlign = 'left'
  ) => {
    ctx.textAlign = align;
    ctx.fillStyle = '#020617';
    ctx.fillText(text, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  };

  // Top-center: TOP 50000 / ROUND X  STAGE Y (matches screenshot!)
  drawArcadeText('TOP', 345, 14, '#4ADE80', 'left');
  drawArcadeText(String(scene.hiScore), 575, 14, '#F8FAFC', 'right');
  drawArcadeText(
    `ROUND ${scene.wave}   STAGE ${scene.level.id}`,
    480,
    36,
    '#FB923C',
    'center'
  );

  // Bottom-left HUD Cluster (1P, Score, MJ Portrait Box, Lives, Kick Icon, Golden Health Bar)
  const hudX = 24;
  const hudY = CANVAS_HEIGHT - 74;

  drawArcadeText('1P', hudX + 6, hudY - 2, '#F8FAFC', 'left');
  drawArcadeText(String(scene.score), hudX + 220, hudY - 2, '#F8FAFC', 'right');

  // MJ Smooth Criminal Portrait Frame
  ctx.fillStyle = '#4C1D95';
  ctx.fillRect(hudX, hudY + 18, 42, 42);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(hudX, hudY + 18, 42, 42);
  // Mini MJ Fedora Portrait inside frame
  ctx.fillStyle = '#D99B72';
  ctx.beginPath();
  ctx.arc(hudX + 21, hudY + 42, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#090D16';
  ctx.fillRect(hudX + 12, hudY + 37, 18, 5);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(hudX + 8, hudY + 33, 26, 4);
  ctx.fillRect(hudX + 13, hudY + 24, 16, 9);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(hudX + 13, hudY + 30, 16, 3);

  // Lives count (x3)
  drawArcadeText(`x${scene.lives}`, hudX + 48, hudY + 31, '#F8FAFC', 'left');

  // Iconic Moonwalk Leg/Kick Special Indicator
  ctx.strokeStyle = scene.player.groove >= 100 ? '#38BDF8' : '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hudX + 106, hudY + 26);
  ctx.lineTo(hudX + 120, hudY + 26);
  ctx.lineTo(hudX + 126, hudY + 42);
  ctx.lineTo(hudX + 135, hudY + 42);
  ctx.stroke();

  // Golden-Yellow Health Bar (exact Moonwalker style!)
  const hpRatio = Math.max(0, scene.player.hp / scene.player.maxHp);
  ctx.fillStyle = '#020617';
  ctx.fillRect(hudX + 48, hudY + 50, 174, 11);
  ctx.fillStyle = hpRatio > 0.3 ? '#FACC15' : '#EF4444';
  ctx.fillRect(hudX + 50, hudY + 52, Math.round(170 * hpRatio), 7);

  // Bottom-center CREDIT 1
  drawArcadeText('CREDIT  1', 480, CANVAS_HEIGHT - 28, '#F8FAFC', 'center');

  ctx.restore();
}

function drawCyanStarMagic(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  time: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 9);

  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 1.4);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  glow.addColorStop(0.35, 'rgba(56, 189, 248, 0.85)');
  glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // 8-point bright cyan/white Moonwalker magic burst
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDanceFloorElements(
  ctx: CanvasRenderingContext2D,
  scene: RenderScenePayload
) {
  const { dance, time } = scene;
  if (!dance.active) return;

  if (
    dance.mechanic === 'MOONWALK_STATIC' ||
    dance.mechanic === 'FLOOR_TILES'
  ) {
    for (const tile of dance.tiles) {
      ctx.save();
      const pulse = 0.7 + 0.3 * Math.sin(time * 8);
      ctx.fillStyle = tile.stepped
        ? 'rgba(16, 185, 129, 0.6)'
        : tile.lit
          ? `rgba(250, 204, 21, ${0.5 * pulse})`
          : 'rgba(255, 255, 255, 0.1)';
      ctx.strokeStyle = tile.stepped
        ? '#10B981'
        : tile.lit
          ? '#FACC15'
          : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(tile.x - 36, tile.y - 18, 72, 36, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  if (dance.mechanic === 'SPOTLIGHT_FREEZE') {
    ctx.save();
    const beam = ctx.createLinearGradient(
      dance.spotlightX,
      0,
      dance.spotlightX,
      dance.spotlightY + 25
    );
    beam.addColorStop(0, 'rgba(250, 204, 21, 0.05)');
    beam.addColorStop(1, 'rgba(250, 204, 21, 0.36)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(dance.spotlightX - 24, 0);
    ctx.lineTo(dance.spotlightX + 24, 0);
    ctx.lineTo(dance.spotlightX + 75, dance.spotlightY + 10);
    ctx.lineTo(dance.spotlightX - 75, dance.spotlightY + 10);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(dance.spotlightX, dance.spotlightY, 64, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (dance.mechanic === 'HAT_RICOCHET') {
    ctx.save();
    const glow = 0.65 + 0.35 * Math.sin(time * 7);
    ctx.translate(dance.mirrorX, dance.mirrorY - 38);
    ctx.fillStyle = `rgba(250, 204, 21, ${0.28 * glow})`;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-20, -34, 40, 68, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ESPEJO', 0, 50);
    ctx.restore();
  }
}

function drawSmoothCriminalHero(
  ctx: CanvasRenderingContext2D,
  p: PlayerEntity,
  time: number
) {
  ctx.save();
  ctx.translate(p.x, p.y);

  if (p.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0 && p.action !== 'LEAN') {
    ctx.globalAlpha = 0.55;
  }

  // Crisp oval 16-bit ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (p.action === 'MOONWALK') {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (p.action === 'SPIN') {
    for (let r = 0; r < 2; r++) {
      ctx.strokeStyle = r === 0 ? '#38BDF8' : '#F8FAFC';
      ctx.lineWidth = r === 0 ? 3.5 : 2;
      ctx.beginPath();
      ctx.ellipse(0, -40 - r * 18, 50 - r * 8, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.scale(p.facing, 1);

  if (p.leanAngle > 0.02) {
    ctx.rotate(p.leanAngle);
  }

  const bob =
    p.action === 'WALK' || p.action === 'MOONWALK'
      ? Math.abs(Math.sin(p.animPhase * 2)) * 4
      : p.action === 'IDLE'
        ? Math.sin(time * 6) * 1.5
        : 0;

  const legSwing =
    p.action === 'WALK'
      ? Math.sin(p.animPhase * 2) * 12
      : p.action === 'MOONWALK'
        ? Math.sin(p.animPhase * 3) * 13
        : p.action === 'KICK'
          ? 24
          : 0;

  // Back arm
  ctx.save();
  ctx.translate(-8, -72 - bob);
  ctx.rotate(p.action === 'POSE' ? -2.2 : -0.22);
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.roundRect(-4, 0, 9, 28, 4);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 29, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tall slender 1990 Moonwalker white trousers + white socks + black loafers
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.roundRect(-9 - legSwing * 0.4, -39 - bob * 0.3, 10, 34, 3);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-8 - legSwing * 0.4, -9, 8, 4);
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(-10 - legSwing * 0.4, -6, 16, 6.5, 2);
  ctx.fill();

  if (p.action === 'KICK') {
    ctx.save();
    ctx.translate(4, -36);
    ctx.rotate(-1.08);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(-5, 0, 11, 36, 3);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-5, 34, 16, 7, 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(-1 + legSwing * 0.4, -39 - bob * 0.3, 10.5, 34, 3);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-1 + legSwing * 0.4, -6, 17, 6.5, 2);
    ctx.fill();
  }

  // Flowing white jacket tail
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(-14, -44 - bob);
  ctx.lineTo(-20, -24 - bob * 0.6);
  ctx.lineTo(-7, -29 - bob * 0.6);
  ctx.closePath();
  ctx.fill();

  // Crisp White Smooth Criminal Suit Jacket
  const suitGrad = ctx.createLinearGradient(-14, -79 - bob, 14, -34 - bob);
  suitGrad.addColorStop(0, '#FFFFFF');
  suitGrad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = suitGrad;
  ctx.beginPath();
  ctx.roundRect(-14, -79 - bob, 28, 46, 4);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Blue Shirt & White Tie
  ctx.fillStyle = '#1D4ED8';
  ctx.beginPath();
  ctx.moveTo(-5, -79 - bob);
  ctx.lineTo(8, -79 - bob);
  ctx.lineTo(2, -55 - bob);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, -78 - bob);
  ctx.lineTo(3.5, -78 - bob);
  ctx.lineTo(4, -57 - bob);
  ctx.lineTo(1.8, -53 - bob);
  ctx.lineTo(-0.5, -57 - bob);
  ctx.closePath();
  ctx.fill();

  // Blue Armband
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(-14, -66 - bob, 6, 5);

  // Head & dark curls
  ctx.fillStyle = '#D99B72';
  ctx.beginPath();
  ctx.arc(1, -90 - bob, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(-5, -90 - bob, 8.5, Math.PI * 0.45, Math.PI * 1.55);
  ctx.fill();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.fillRect(1, -94 - bob, 9.5, 4);

  // Action Front Arm
  let starX = 0;
  let starY = 0;
  let showStar = false;

  ctx.save();
  ctx.translate(4, -72 - bob);
  if (p.action === 'PUNCH') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 31, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(8, -4.5, 6, 9);
    starX = 36;
    starY = -72 - bob;
    showStar = true;
  } else if (p.action === 'POSE' || p.action === 'HAT_THROW') {
    ctx.rotate(-1.05);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 29, 9, 4);
    ctx.fill();
    starX = 16;
    starY = -98 - bob;
    showStar = true;
  } else if (p.action === 'LEAN' || p.action === 'SPIN' || p.action === 'MOONWALK') {
    ctx.rotate(-0.65);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 25, 8.5, 4);
    ctx.fill();
    starX = 22;
    starY = -88 - bob;
    showStar = true;
  } else {
    ctx.rotate(0.32);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 22, 8.5, 4);
    ctx.fill();
  }
  ctx.restore();

  // Tilted White Fedora
  if (p.hasHat) {
    ctx.save();
    ctx.translate(2, -99 - bob);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-10, -14);
    ctx.quadraticCurveTo(0, -11, 10, -14);
    ctx.lineTo(14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-13, -4, 26, 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(2, 0, 22, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Radiant Cyan Star-Burst Magic Sparkle (iconic Moonwalker screenshot signature!)
  if (showStar) {
    drawCyanStarMagic(ctx, starX, starY, 18, time);
  }

  ctx.restore();
}

function drawFlyingFedora(ctx: CanvasRenderingContext2D, hat: HatProjectile) {
  ctx.save();
  ctx.translate(hat.x, hat.y);
  drawCyanStarMagic(ctx, 0, 0, hat.ricochetBoosted ? 22 : 14, hat.rotation * 0.2);

  ctx.rotate(hat.rotation);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = hat.ricochetBoosted ? '#FACC15' : '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number) {
  ctx.save();
  ctx.translate(e.x, e.y);

  ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
  ctx.beginPath();
  ctx.ellipse(0, 4, e.variant === 'brute' ? 28 : 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (e.state === 'STUNNED') {
    ctx.fillStyle = '#38BDF8';
    for (let s = 0; s < 3; s++) {
      const a = time * 5 + (s * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 18, -110 + Math.sin(a) * 5, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const bruteScale = e.variant === 'brute' ? 1.18 : 1;
  ctx.scale(e.facing * bruteScale, bruteScale);

  if (e.state === 'HURT') {
    ctx.filter = 'brightness(1.9)';
  }

  const shamble =
    e.state === 'STUNNED'
      ? Math.sin(time * 12) * 5
      : Math.sin(e.animPhase * 2) * 3.5;

  if (e.kind === 'zombie') {
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-10, -35, 9, 35, 2);
    ctx.roundRect(2, -35, 9, 35, 2);
    ctx.fill();

    const zSuit = ctx.createLinearGradient(-15, -74, 15, -34);
    zSuit.addColorStop(0, e.variant === 'brute' ? '#365314' : '#334155');
    zSuit.addColorStop(1, '#0F172A');
    ctx.fillStyle = zSuit;
    ctx.beginPath();
    ctx.roundRect(-15, -74 + shamble * 0.4, 30, 42, 4);
    ctx.fill();

    ctx.fillStyle = '#A3E635';
    ctx.beginPath();
    ctx.moveTo(-5, -72 + shamble * 0.4);
    ctx.lineTo(6, -72 + shamble * 0.4);
    ctx.lineTo(1, -50 + shamble * 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#65A30D';
    ctx.beginPath();
    ctx.roundRect(7, -66 + shamble, 26, 7.5, 3);
    ctx.roundRect(5, -55 - shamble * 0.5, 23, 6.5, 3);
    ctx.fill();

    ctx.fillStyle = '#84CC16';
    ctx.beginPath();
    ctx.arc(1, -85 + shamble * 0.3, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1A2E05';
    ctx.fillRect(1, -88 + shamble * 0.3, 9, 5);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(4, -87 + shamble * 0.3, 3.5, 3);
  } else {
    // Bulky Navy-Blue Moonwalker Arcade Mobster (directly inspired by attached screenshot!)
    ctx.fillStyle = '#172554';
    ctx.beginPath();
    ctx.roundRect(-11, -36, 10, 36, 2);
    ctx.roundRect(2, -36, 10, 36, 2);
    ctx.fill();
    ctx.fillStyle = '#451A03';
    ctx.fillRect(-12, -5, 13, 5);
    ctx.fillRect(2, -5, 13, 5);

    const gCoat = ctx.createLinearGradient(-18, -76, 18, -32);
    gCoat.addColorStop(0, '#2563EB');
    gCoat.addColorStop(0.5, '#1E3A8A');
    gCoat.addColorStop(1, '#172554');
    ctx.fillStyle = gCoat;
    ctx.beginPath();
    ctx.roundRect(-18, -76 + shamble * 0.3, 36, 46, 5);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Crisp White Dress Shirt & Dark Tie
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(-4, -76 + shamble * 0.3);
    ctx.lineTo(8, -76 + shamble * 0.3);
    ctx.lineTo(2, -54 + shamble * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(1, -74 + shamble * 0.3, 3.5, 18);

    // Face & Blue Fedora pulled down
    ctx.fillStyle = '#E2A681';
    ctx.beginPath();
    ctx.arc(1, -86 + shamble * 0.3, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.fillRect(2, -89 + shamble * 0.3, 9, 4);

    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.moveTo(-12, -93 + shamble * 0.3);
    ctx.lineTo(-9, -106 + shamble * 0.3);
    ctx.lineTo(9, -106 + shamble * 0.3);
    ctx.lineTo(12, -93 + shamble * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-11, -96 + shamble * 0.3, 22, 3);
    ctx.fillStyle = '#1E40AF';
    ctx.beginPath();
    ctx.ellipse(2, -93 + shamble * 0.3, 20, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pistol / Tommy Gun
    if (e.variant === 'shooter') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(10, -61 + shamble * 0.2, 24, 5.5);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(10, -56 + shamble * 0.2, 6, 7);
    } else {
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.roundRect(10, -63 + shamble * 0.4, 20, 5.5, 2);
      ctx.fill();
    }
  }

  ctx.restore();

  if (e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.fillRect(e.x - 19, e.y - 118 * bruteScale, 38, 5);
    ctx.fillStyle = e.kind === 'zombie' ? '#22C55E' : '#FACC15';
    ctx.fillRect(
      e.x - 19,
      e.y - 118 * bruteScale,
      38 * Math.max(0, e.hp / e.maxHp),
      5
    );
  }
}

function drawBoss(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  levelBossKind: string,
  time: number
) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.globalAlpha = b.teleportAlpha;

  const isBull = b.role === 'primary' && levelBossKind === 'el_toro';
  const scale = isBull ? 1.52 : 1.3;

  ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 35 * scale, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  if (b.shielded && b.stunTimer <= 0) {
    ctx.strokeStyle = b.role === 'assassin' ? '#A855F7' : '#FACC15';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(0, -56 * scale, 44 * scale, 62 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (b.attackPhase === 'TELEGRAPH') {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
    ctx.beginPath();
    ctx.arc(0, -60, 56, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.scale(b.facing * scale, scale);
  if (b.hurtTimer > 0) {
    ctx.filter = 'brightness(1.85)';
  }

  const bounce = b.stunTimer > 0 ? Math.sin(time * 14) * 4 : Math.sin(time * 4) * 2.5;

  if (b.role === 'assassin') {
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-16, -78 + bounce);
    ctx.lineTo(16, -78 + bounce);
    ctx.lineTo(24, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.moveTo(-16, -74 + bounce);
    ctx.lineTo(-28, -28 + Math.sin(time * 8) * 6);
    ctx.lineTo(-10, -34);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-13, -48 + bounce, 26, 7);

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(0, -88 + bounce, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(3, -91 + bounce, 6, 3.5);

    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(12, -56 + bounce);
    ctx.quadraticCurveTo(34, -64 + bounce, 48, -76 + bounce);
    ctx.lineTo(42, -62 + bounce);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(-12, -50 + bounce);
    ctx.lineTo(-38, -34 + bounce);
    ctx.lineTo(-30, -29 + bounce);
    ctx.closePath();
    ctx.fill();
  } else if (isBull) {
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.roundRect(-18, -36, 13, 36, 3);
    ctx.roundRect(5, -36, 13, 36, 3);
    ctx.fill();
    ctx.fillStyle = '#09090B';
    ctx.fillRect(-19, -6, 15, 6);
    ctx.fillRect(4, -6, 15, 6);

    const bullGrad = ctx.createLinearGradient(-26, -86, 26, -30);
    bullGrad.addColorStop(0, '#44403C');
    bullGrad.addColorStop(1, '#1C1917');
    ctx.fillStyle = bullGrad;
    ctx.beginPath();
    ctx.roundRect(-26, -86 + bounce, 52, 56, 12);
    ctx.fill();
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.arc(-20, -78 + bounce, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(-26, -88 + bounce);
    ctx.lineTo(-32, -98 + bounce);
    ctx.lineTo(-20, -90 + bounce);
    ctx.fill();

    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-10, -74 + bounce);
    ctx.lineTo(3, -55 + bounce);
    ctx.lineTo(16, -68 + bounce);
    ctx.stroke();

    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.arc(5, -94 + bounce, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(-7, -102 + bounce);
    ctx.quadraticCurveTo(-28, -128 + bounce, -10, -138 + bounce);
    ctx.quadraticCurveTo(-14, -116 + bounce, 0, -104 + bounce);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, -102 + bounce);
    ctx.quadraticCurveTo(36, -128 + bounce, 20, -138 + bounce);
    ctx.quadraticCurveTo(22, -116 + bounce, 8, -104 + bounce);
    ctx.fill();

    ctx.fillStyle = '#EF4444';
    ctx.fillRect(9, -98 + bounce, 7, 4.5);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(18, -84 + bounce, 5.5, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const colorMap: Record<string, { coat: string; accent: string; skin: string }> = {
      don_fedora: { coat: '#1E3A8A', accent: '#EAB308', skin: '#E2A681' },
      capo_scarface: { coat: '#1E293B', accent: '#38BDF8', skin: '#D49573' },
      lord_zombie: { coat: '#14532D', accent: '#22C55E', skin: '#84CC16' },
      rail_baron: { coat: '#3F3F46', accent: '#F97316', skin: '#D99B72' },
      phantom_maestro: { coat: '#7F1D1D', accent: '#FACC15', skin: '#F1F5F9' },
      queen_viper: { coat: '#581C87', accent: '#FACC15', skin: '#E5B293' },
      count_nosferatu: { coat: '#3B0764', accent: '#C084FC', skin: '#CBD5E1' },
    };
    const palette = colorMap[levelBossKind] ?? colorMap.don_fedora;

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-13, -36, 10.5, 36, 2);
    ctx.roundRect(2.5, -36, 10.5, 36, 2);
    ctx.fill();

    ctx.fillStyle = palette.coat;
    ctx.beginPath();
    ctx.roundRect(-19, -82 + bounce, 38, 50, 6);
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.fillRect(-4, -78 + bounce, 8, 24);

    ctx.fillStyle = palette.skin;
    ctx.beginPath();
    ctx.arc(0, -94 + bounce, 13.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.fillRect(2, -97 + bounce, 10, 4.5);

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.moveTo(-15, -101 + bounce);
    ctx.lineTo(-11, -115 + bounce);
    ctx.lineTo(11, -115 + bounce);
    ctx.lineTo(15, -101 + bounce);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-14, -105 + bounce, 28, 3.5);
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.ellipse(2, -101 + bounce, 23, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawEnemyProjectile(ctx: CanvasRenderingContext2D, p: EnemyProjectile) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.kind === 'bullet') {
    ctx.fillStyle = p.reflected ? '#38BDF8' : '#FACC15';
    ctx.fillRect(-10, -2.5, 20, 5);
  } else if (p.kind === 'orb') {
    ctx.fillStyle = p.reflected ? '#38BDF8' : '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.strokeStyle = p.reflected ? '#38BDF8' : '#EF4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, -0.8, 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (pt.kind === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3;
      const r = pt.size * (1.8 - alpha);
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, r, r * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'note') {
      ctx.fillStyle = pt.color;
      ctx.font = `bold ${Math.round(pt.size)}px sans-serif`;
      ctx.fillText('♪', pt.x, pt.y);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * alpha + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
  for (const ft of texts) {
    const alpha = Math.min(1, ft.life / (ft.maxLife * 0.5));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 14px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 4;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

function drawDanceMechanicOverlay(
  ctx: CanvasRenderingContext2D,
  dance: DanceChallengeState,
  accentColor: string,
  time: number
) {
  ctx.save();
  const cx = CANVAS_WIDTH / 2;
  const cy = 96;

  const ringR = 22 + (1 - dance.beatPhase) * 22;
  ctx.strokeStyle = dance.perfectWindow ? '#FACC15' : accentColor;
  ctx.lineWidth = dance.perfectWindow ? 4 : 2;
  ctx.globalAlpha = dance.perfectWindow ? 0.95 : 0.5;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = dance.perfectWindow ? '#FACC15' : '#0F172A';
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = dance.perfectWindow ? '#0F172A' : '#F8FAFC';
  ctx.font = 'bold 8px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BEAT', cx, cy + 3);

  if (dance.mechanic === 'THRILLER_SEQUENCE') {
    const arrowMap: Record<DirectionKey, string> = {
      UP: '↑',
      RIGHT: '→',
      DOWN: '↓',
      LEFT: '←',
    };
    const startX = cx - 90;
    dance.sequence.forEach((dir, idx) => {
      const done = idx < dance.sequenceIndex;
      const active = idx === dance.sequenceIndex;
      const bx = startX + idx * 60;
      const by = 148;
      ctx.fillStyle = done
        ? '#10B981'
        : active
          ? '#FACC15'
          : 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = active ? '#FFFFFF' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx - 20, by - 20, 40, 40, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = done || active ? '#0F172A' : '#F8FAFC';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(arrowMap[dir], bx, by + 8);
    });
  }

  if (dance.feedbackTimer > 0 && dance.feedbackText) {
    ctx.font = 'bold 16px "Press Start 2P", monospace';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 5;
    ctx.strokeText(dance.feedbackText, cx, 182 + Math.sin(time * 20) * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fillText(dance.feedbackText, cx, 182 + Math.sin(time * 20) * 2);
  }
  ctx.restore();
}

function drawFinaleOverlay(
  ctx: CanvasRenderingContext2D,
  finale: FinaleCinematicState,
  time: number
) {
  ctx.save();
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 48);
  ctx.fillRect(0, CANVAS_HEIGHT - 48, CANVAS_WIDTH, 48);

  if (finale.phase !== 'EPILOGUE') {
    const beam = ctx.createLinearGradient(480, 0, 480, CANVAS_HEIGHT);
    beam.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
    beam.addColorStop(1, 'rgba(250, 204, 21, 0.25)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(410, 0);
    ctx.lineTo(550, 0);
    ctx.lineTo(680, CANVAS_HEIGHT);
    ctx.lineTo(280, CANVAS_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.font = '900 42px "Big Shoulders Display", sans-serif';
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 6;
  const pulse = finale.beatWindowOpen ? 1 + Math.sin(time * 18) * 0.04 : 1;
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, 118);
  ctx.scale(pulse, pulse);
  ctx.strokeText(finale.promptText, 0, 0);
  ctx.fillStyle = finale.beatWindowOpen ? '#FACC15' : '#F8FAFC';
  ctx.fillText(finale.promptText, 0, 0);
  ctx.restore();

  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText(finale.subText, CANVAS_WIDTH / 2, 148);

  if (finale.flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(254, 240, 138, ${finale.flashAlpha})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
  ctx.restore();
}
