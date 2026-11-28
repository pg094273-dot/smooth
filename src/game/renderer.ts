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

// Cached 16-bit procedural textures for crisp retro arcade speed (60fps)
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

let cachedMarblePattern: CanvasPattern | null = null;
function getMarblePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedMarblePattern) return cachedMarblePattern;
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 80;
  tile.height = 40;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  // Isometric diamond checkerboard
  tctx.fillStyle = '#1E293B';
  tctx.fillRect(0, 0, 80, 40);
  tctx.fillStyle = '#334155';
  tctx.beginPath();
  tctx.moveTo(40, 0);
  tctx.lineTo(80, 20);
  tctx.lineTo(40, 40);
  tctx.lineTo(0, 20);
  tctx.closePath();
  tctx.fill();
  tctx.strokeStyle = 'rgba(255,255,255,0.08)';
  tctx.lineWidth = 1;
  tctx.stroke();

  cachedMarblePattern = ctx.createPattern(tile, 'repeat');
  return cachedMarblePattern;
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

  // 1. Richly Detailed Level-Specific 16-bit Arcade Stage Environment
  drawStageBackground(ctx, scene.level, scene.time, scene.finale !== null);

  // 2. Floor Dance Mechanics (Illuminated Tiles / Spotlight / Mirror)
  drawDanceFloorElements(ctx, scene);

  // 3. Boss Telegraph Ground Lanes (e.g. El Toro Infernal charge lane!)
  for (const boss of scene.bosses) {
    if (boss.hp > 0 && boss.attackPhase === 'TELEGRAPH') {
      drawBossTelegraphGround(ctx, boss, scene.player, scene.level.boss.kind, scene.time);
    }
  }

  // 4. Y-Sorted Actors (2.5D arcade depth)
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

  // 5. Hat Boomerang Projectile
  if (scene.hat.active) {
    drawFlyingFedora(ctx, scene.hat);
  }

  // 6. Enemy Projectiles
  for (const proj of scene.projectiles) {
    drawEnemyProjectile(ctx, proj, scene.time);
  }

  // 7. Particles & Floating Texts
  drawParticles(ctx, scene.particles);
  drawFloatingTexts(ctx, scene.floatingTexts);

  // 8. Foreground 16-bit Framing Elements
  drawForegroundArcadeBorder(ctx, scene.level, scene.time);

  // 9. In-Canvas 1990 Moonwalker Arcade HUD
  if (!scene.finale) {
    drawMoonwalkerArcadeHUD(ctx, scene);
  }

  // 10. Boss Dance Mechanic Beat Ring & Arrows
  if (scene.dance.active && !scene.finale) {
    drawDanceMechanicOverlay(ctx, scene.dance, scene.level.accentColor, scene.time);
  }

  // 11. Level 8 High-Impact Musical Finale Overlay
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
  accent: string,
  doorTint = '#3B7A80',
  doorDark = '#1E4E54'
) {
  ctx.save();
  ctx.translate(x, y);
  // Side depth jamb
  ctx.fillStyle = '#091A1E';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-16, 12);
  ctx.lineTo(-16, h + 12);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Door face
  const doorGrad = ctx.createLinearGradient(0, 0, w, h);
  doorGrad.addColorStop(0, doorTint);
  doorGrad.addColorStop(1, doorDark);
  ctx.fillStyle = doorGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 18);
  ctx.lineTo(w, h + 18);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#090D16';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Molded double panels + center seam
  ctx.strokeStyle = '#0F292E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 9);
  ctx.lineTo(w * 0.5, h + 9);
  ctx.stroke();

  ctx.fillStyle = 'rgba(103, 232, 249, 0.35)';
  ctx.fillRect(w * 0.22, 20, 8, 38);
  ctx.fillRect(w * 0.68, 28, 8, 38);

  // Specular highlights on vertical windows
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillRect(w * 0.22, 22, 2, 24);
  ctx.fillRect(w * 0.68, 30, 2, 24);

  // Brass / neon handles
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
  // 1. Nocturnal Sky / Ceiling Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
  bgGrad.addColorStop(0, level.skyTop);
  bgGrad.addColorStop(1, level.skyBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const stonePat = getStonePattern(ctx);
  const marblePat = getMarblePattern(ctx);

  // 2. Floor Surface (Textured Diagonal Perspective Street or Polished Hall)
  ctx.save();
  const isDiagonalStreet =
    level.themeKey === 'club30' ||
    level.themeKey === 'alley' ||
    level.themeKey === 'cemetery';

  ctx.beginPath();
  if (isDiagonalStreet) {
    ctx.moveTo(0, FLOOR_TOP - 25);
    ctx.lineTo(CANVAS_WIDTH, FLOOR_TOP - 75);
  } else {
    ctx.moveTo(0, FLOOR_TOP - 45);
    ctx.lineTo(CANVAS_WIDTH, FLOOR_TOP - 45);
  }
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.lineTo(0, CANVAS_HEIGHT);
  ctx.closePath();
  ctx.clip();

  if (
    level.themeKey === 'casino' ||
    level.themeKey === 'manor' ||
    level.themeKey === 'cathedral'
  ) {
    ctx.fillStyle = marblePat ?? '#1E293B';
    ctx.fillRect(0, FLOOR_TOP - 80, CANVAS_WIDTH, CANVAS_HEIGHT - FLOOR_TOP + 85);
  } else {
    ctx.fillStyle = stonePat ?? '#64748B';
    ctx.fillRect(0, FLOOR_TOP - 80, CANVAS_WIDTH, CANVAS_HEIGHT - FLOOR_TOP + 85);
  }

  const floorTint: Record<LevelConfig['themeKey'], string> = {
    club30: 'rgba(71, 85, 105, 0.25)',
    alley: 'rgba(15, 35, 85, 0.42)',
    cemetery: 'rgba(16, 65, 38, 0.44)',
    subway: 'rgba(39, 39, 42, 0.5)',
    opera: 'rgba(110, 22, 26, 0.52)',
    casino: 'rgba(120, 53, 15, 0.42)',
    manor: 'rgba(46, 16, 101, 0.44)',
    cathedral: 'rgba(69, 10, 15, 0.56)',
  };
  ctx.fillStyle = floorTint[level.themeKey];
  ctx.fillRect(0, FLOOR_TOP - 80, CANVAS_WIDTH, CANVAS_HEIGHT - FLOOR_TOP + 85);

  // Level-specific floor props & reflections
  if (level.themeKey === 'club30' || level.themeKey === 'alley') {
    // Weathered puddles & asphalt cracks
    ctx.fillStyle =
      level.themeKey === 'alley'
        ? 'rgba(56, 189, 248, 0.16)'
        : 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(230, 388, 62, 22, -0.2, 0, Math.PI * 2);
    ctx.ellipse(700, 442, 78, 25, 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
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
  } else if (level.themeKey === 'subway') {
    // Yellow tactile subway platform warning strip
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, FLOOR_TOP - 45, CANVAS_WIDTH, 11);
    ctx.fillStyle = '#09090B';
    for (let sx = 0; sx < CANVAS_WIDTH; sx += 36) {
      ctx.fillRect(sx, FLOOR_TOP - 45, 16, 11);
    }
  } else if (level.themeKey === 'opera') {
    // Hardwood theatre stage planks + front brass footlights
    ctx.strokeStyle = 'rgba(24, 9, 5, 0.55)';
    ctx.lineWidth = 2;
    for (let py = FLOOR_TOP - 25; py < CANVAS_HEIGHT; py += 26) {
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(CANVAS_WIDTH, py);
      ctx.stroke();
    }
  } else if (level.themeKey === 'casino') {
    // Plush Crimson Gold-Trimmed VIP Carpet Runner
    ctx.fillStyle = 'rgba(153, 27, 27, 0.65)';
    ctx.fillRect(0, 365, CANVAS_WIDTH, 105);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.strokeRect(-4, 365, CANVAS_WIDTH + 8, 105);
  } else if (level.themeKey === 'cathedral') {
    // Glowing Crimson Arcane Runes & Cracked Obsidian Cathedral Floor
    ctx.strokeStyle = isFinale
      ? 'rgba(250, 204, 21, 0.36)'
      : 'rgba(220, 38, 38, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(480, 415, 165, 58, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(480, 415, 110, 38, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Glowing fissures
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(190, 450);
    ctx.lineTo(275, 420);
    ctx.lineTo(320, 435);
    ctx.moveTo(780, 370);
    ctx.lineTo(685, 405);
    ctx.lineTo(640, 392);
    ctx.stroke();
  }

  // Curb / Boundary line
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (isDiagonalStreet) {
    ctx.moveTo(0, FLOOR_TOP - 25);
    ctx.lineTo(CANVAS_WIDTH, FLOOR_TOP - 75);
  } else {
    ctx.moveTo(0, FLOOR_TOP - 45);
    ctx.lineTo(CANVAS_WIDTH, FLOOR_TOP - 45);
  }
  ctx.stroke();
  ctx.restore();

  // 3. Rich Upper Stage Architecture (unique per level!)
  drawLevelUpperArchitecture(ctx, level, time, isFinale);
}

function drawLevelUpperArchitecture(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  time: number,
  isFinale: boolean
) {
  switch (level.themeKey) {
    case 'club30': {
      // Art-Deco 1930s Cabaret Brick Facade + Glowing Marquee + Moonwalker Foliage + Teal Door
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_TOP - 25);

      // Brick building facade left & center
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(24, 30, 560, 235);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      for (let by = 45; by < 250; by += 24) {
        ctx.beginPath();
        ctx.moveTo(24, by);
        ctx.lineTo(584, by);
        ctx.stroke();
      }

      // Glowing Marquee Sign "CLUB 30's"
      ctx.fillStyle = '#7C2D12';
      ctx.fillRect(110, 58, 330, 62);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      ctx.strokeRect(110, 58, 330, 62);
      // Flashing marquee bulbs
      for (let bx = 118; bx < 436; bx += 18) {
        const on = Math.floor(time * 5 + bx) % 2 === 0;
        ctx.fillStyle = on ? '#FEF08A' : '#B45309';
        ctx.beginPath();
        ctx.arc(bx, 63, 3, 0, Math.PI * 2);
        ctx.arc(bx, 115, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 32px "Big Shoulders Display", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText("CLUB 30's CABARET", 275, 101);

      // Warm lit speakeasy arched windows
      for (let wx = 70; wx < 520; wx += 140) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
        ctx.beginPath();
        ctx.roundRect(wx, 145, 58, 76, [28, 28, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Classic Moonwalker Shaded Shrubs & Isometric Teal Arcade Door
      for (let i = 0; i < 14; i++) {
        if (i === 9 || i === 10) continue;
        const bx = i * 74 + 18;
        const by = FLOOR_TOP - 40 - i * 3.6;
        drawShadedFoliageCluster(ctx, bx, by - 26, 44, 34, '#2F4F3E', '#7A8C5E', '#0F1C17');
      }
      drawArcadeSteelDoor(ctx, 645, 95, 108, 132, '#FACC15');
      break;
    }

    case 'alley': {
      // Rainy Midnight Brick Tenements + Zigzag Fire Escapes + Flickering Neon + Dumpsters
      ctx.fillStyle = '#090D16';
      ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_TOP - 25);

      // Skyline silhouettes
      const buildings = [
        { x: 0, w: 210, h: 255, col: '#111827' },
        { x: 200, w: 230, h: 270, col: '#1E293B' },
        { x: 425, w: 220, h: 245, col: '#0F172A' },
        { x: 640, w: 320, h: 265, col: '#172554' },
      ];
      for (const b of buildings) {
        ctx.fillStyle = b.col;
        ctx.fillRect(b.x, 12, b.w, b.h);
      }

      // Fire escape ladders
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      for (let fy = 60; fy < 220; fy += 55) {
        ctx.strokeRect(65, fy, 110, 12);
        ctx.beginPath();
        ctx.moveTo(75, fy + 12);
        ctx.lineTo(165, fy + 55);
        ctx.stroke();
      }

      // Vertical Neon Sign "MIDNIGHT"
      ctx.fillStyle = '#020617';
      ctx.fillRect(465, 42, 42, 138);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(465, 42, 42, 138);
      ctx.fillStyle = Math.sin(time * 9) > -0.7 ? '#38BDF8' : '#1E3A8A';
      ctx.font = 'bold 14px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ['N', 'E', 'O', 'N'].forEach((ch, idx) => {
        ctx.fillText(ch, 486, 74 + idx * 28);
      });

      // Streetlamp glow cones
      for (const lx of [260, 770]) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(lx - 3, 55, 6, 190);
        const lamp = ctx.createRadialGradient(lx, 55, 4, lx, 120, 130);
        lamp.addColorStop(0, 'rgba(186, 230, 253, 0.55)');
        lamp.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = lamp;
        ctx.beginPath();
        ctx.moveTo(lx - 10, 55);
        ctx.lineTo(lx + 10, 55);
        ctx.lineTo(lx + 100, 270);
        ctx.lineTo(lx - 100, 270);
        ctx.closePath();
        ctx.fill();
      }

      drawArcadeSteelDoor(ctx, 645, 95, 108, 132, '#38BDF8', '#1E3A8A', '#0F172A');

      // Slanted Rain
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 48; i++) {
        const rx = (i * 73 + time * 240) % CANVAS_WIDTH;
        const ry = (i * 91 + time * 580) % CANVAS_HEIGHT;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 7, ry + 20);
        ctx.stroke();
      }
      break;
    }

    case 'cemetery': {
      // Giant Full Moon + Dead Gnarled Trees + Crypts + Iron Gates + Tombstones + Mist
      const moonGrad = ctx.createRadialGradient(810, 78, 12, 810, 78, 120);
      moonGrad.addColorStop(0, '#FEF08A');
      moonGrad.addColorStop(0.45, 'rgba(250, 204, 21, 0.42)');
      moonGrad.addColorStop(1, 'rgba(20, 83, 45, 0)');
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(810, 78, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(810, 78, 46, 0, Math.PI * 2);
      ctx.fill();

      // Distant gothic hill & gnarled trees
      ctx.fillStyle = '#06150E';
      ctx.beginPath();
      ctx.moveTo(0, 265);
      ctx.quadraticCurveTo(220, 165, 480, 230);
      ctx.quadraticCurveTo(720, 175, 960, 230);
      ctx.lineTo(960, 290);
      ctx.lineTo(0, 290);
      ctx.fill();

      // Wrought-iron cemetery fence & stone pillars
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3;
      for (let gx = 20; gx < 940; gx += 22) {
        if (gx > 610 && gx < 765) continue;
        ctx.beginPath();
        ctx.moveTo(gx, 165);
        ctx.lineTo(gx, 255);
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(gx - 4, 168);
        ctx.lineTo(gx, 158);
        ctx.lineTo(gx + 4, 168);
        ctx.fill();
      }

      // Tilted Tombstones
      for (const tx of [120, 275, 430, 540, 860]) {
        ctx.save();
        ctx.translate(tx, 235);
        ctx.rotate((tx % 3 - 1) * 0.08);
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(-18, -52, 36, 52, [16, 16, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // Crypt Teal Steel Door
      drawArcadeSteelDoor(ctx, 645, 95, 108, 132, '#22C55E', '#14532D', '#052E16');

      // Drifting green cemetery mist
      ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
      for (let m = 0; m < 5; m++) {
        const mx = ((m * 230 + time * 26) % (CANVAS_WIDTH + 200)) - 100;
        ctx.beginPath();
        ctx.ellipse(mx, 278 + (m % 2) * 14, 110, 20, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'subway': {
      // Underground Station Walls + Glowing Route Signs + Roaring Train + Electric Pillars
      ctx.fillStyle = '#18181B';
      ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_TOP - 45);

      // Tunnel recess & tracks
      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 82, CANVAS_WIDTH, 145);

      // Passing roaring Subway Train!
      const trainX = ((time * 430) % 1750) - 420;
      const tGrad = ctx.createLinearGradient(0, 96, 0, 210);
      tGrad.addColorStop(0, '#52525B');
      tGrad.addColorStop(1, '#27272A');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.roundRect(trainX, 96, 380, 112, 8);
      ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.fillRect(trainX, 165, 380, 10);
      // Train lit windows
      for (let w = 0; w < 5; w++) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
        ctx.fillRect(trainX + 24 + w * 70, 115, 48, 38);
      }

      // Foreground I-beam Steel Pillars
      for (const px of [140, 480, 820]) {
        ctx.fillStyle = '#27272A';
        ctx.fillRect(px - 18, 0, 36, FLOOR_TOP - 45);
        ctx.fillStyle = '#3F3F46';
        ctx.fillRect(px - 8, 0, 16, FLOOR_TOP - 45);
        // Subway Station Plaque
        ctx.fillStyle = '#09090B';
        ctx.fillRect(px - 52, 45, 104, 24);
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 2;
        ctx.strokeRect(px - 52, 45, 104, 24);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('METRO 4', px, 61);
      }
      break;
    }

    case 'opera': {
      // Grand Crimson Velvet Opera Drapes + Golden Balcony + Chandelier
      ctx.fillStyle = '#1F0709';
      ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_TOP - 45);

      // Ornate Golden Backdrop Arch & Pipe Organ Silhouettes
      ctx.fillStyle = '#450A0A';
      ctx.beginPath();
      ctx.arc(480, 260, 250, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Golden Organ Pipes
      for (let ox = 310; ox <= 650; ox += 20) {
        const dist = Math.abs(480 - ox);
        const h = 155 - dist * 0.45;
        ctx.fillStyle = '#CA8A04';
        ctx.fillRect(ox - 5, 255 - h, 10, h);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(ox - 2, 255 - h, 3, h);
      }

      // Grand Crystal Chandelier
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(480, 0);
      ctx.lineTo(480, 42);
      ctx.stroke();
      const chandGlow = ctx.createRadialGradient(480, 62, 6, 480, 62, 95);
      chandGlow.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
      chandGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = chandGlow;
      ctx.beginPath();
      ctx.arc(480, 62, 95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.ellipse(480, 58, 56, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Left & Right Velvet Stage Curtains
      for (const side of [0, 1]) {
        const x0 = side === 0 ? 0 : CANVAS_WIDTH - 150;
        const cGrad = ctx.createLinearGradient(x0, 0, x0 + 150, 0);
        cGrad.addColorStop(0, side === 0 ? '#7F1D1D' : '#450A0A');
        cGrad.addColorStop(0.5, '#991B1B');
        cGrad.addColorStop(1, side === 0 ? '#450A0A' : '#7F1D1D');
        ctx.fillStyle = cGrad;
        ctx.fillRect(x0, 0, 150, FLOOR_TOP - 45);
      }
      break;
    }

    case 'casino': {
      // Golden Casino Arches, Giant Neon Cards & Spinning Roulette
      ctx.fillStyle = '#1C0F06';
      ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_TOP - 45);

      // Illuminated Golden Pillars
      for (const px of [120, 360, 600, 840]) {
        ctx.fillStyle = '#78350F';
        ctx.fillRect(px - 18, 25, 36, FLOOR_TOP - 70);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(px - 22, 25, 44, 12);
        ctx.fillRect(px - 22, FLOOR_TOP - 57, 44, 12);
      }

      // Giant Neon Roulette Wheel Centerpiece
      ctx.save();
      ctx.translate(480, 145);
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(0, 0, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.rotate(time * 0.9);
      for (let s = 0; s < 12; s++) {
        ctx.rotate(Math.PI / 6);
        ctx.fillStyle = s % 2 === 0 ? '#DC2626' : '#090D16';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 74, 0, Math.PI / 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Slot machine / mirror frames
      for (const sx of [215, 705]) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(sx - 35, 110, 70, 115);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.strokeRect(sx - 35, 110, 70, 115);
        ctx.fillStyle = '#EF4444';
        ctx.font = 'bold 20px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('777', sx, 168);
      }
      break;
    }

    case 'manor': {
      // Gothic Haunted Mansion Windows with Lightning Flashes + Candelabras
      ctx.fillStyle = '#120824';
      ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_TOP - 45);

      const lightning = Math.sin(time * 7) > 0.97;
      for (const wx of [180, 480, 780]) {
        ctx.fillStyle = lightning ? '#E9D5FF' : '#3B0764';
        ctx.beginPath();
        ctx.roundRect(wx - 48, 36, 96, 175, [48, 48, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#1E1B4B';
        ctx.lineWidth = 6;
        ctx.stroke();
        // Gothic mullions
        ctx.beginPath();
        ctx.moveTo(wx, 36);
        ctx.lineTo(wx, 211);
        ctx.moveTo(wx - 48, 124);
        ctx.lineTo(wx + 48, 124);
        ctx.stroke();
      }

      // Flickering Golden Candelabras
      for (const cx of [330, 630]) {
        ctx.fillStyle = '#CA8A04';
        ctx.fillRect(cx - 4, 145, 8, 115);
        ctx.fillRect(cx - 24, 155, 48, 5);
        for (const fx of [-20, 0, 20]) {
          const flick = Math.sin(time * 16 + fx) * 2;
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.ellipse(cx + fx, 142 + flick, 4, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'cathedral': {
      // Level 8 Apocalyptic Cathedral of the Eclipse!
      ctx.fillStyle = '#07030A';
      ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_TOP - 45);

      // Towering shattered stained-glass rose window frame
      const eclipseColor = isFinale ? '#FACC15' : '#EF4444';
      ctx.save();
      ctx.translate(480, 122);
      // Volumetric eclipse rays
      for (let r = 0; r < 12; r++) {
        ctx.save();
        ctx.rotate((r * Math.PI) / 6 + time * 0.08);
        ctx.fillStyle = isFinale
          ? 'rgba(250, 204, 21, 0.08)'
          : 'rgba(220, 38, 38, 0.09)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-22, 260);
        ctx.lineTo(22, 260);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Colossal Solar Eclipse Corona
      const corona = ctx.createRadialGradient(0, 0, 48, 0, 0, 125);
      corona.addColorStop(0, eclipseColor);
      corona.addColorStop(0.45, 'rgba(220, 38, 38, 0.55)');
      corona.addColorStop(1, 'rgba(7, 3, 10, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(0, 0, 125, 0, Math.PI * 2);
      ctx.fill();

      // Blazing Eclipse Rim & Pitch Black Moon Core
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#050208';
      ctx.beginPath();
      ctx.arc(Math.sin(time * 0.6) * 2, 0, 55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Towering Ribbed Gothic Pillars + Flaming Braziers
      for (const px of [95, 245, 715, 865]) {
        ctx.fillStyle = '#1E1118';
        ctx.fillRect(px - 22, 0, 44, FLOOR_TOP - 45);
        ctx.fillStyle = '#3B1828';
        ctx.fillRect(px - 10, 0, 20, FLOOR_TOP - 45);

        // Blazing Cathedral Torch Brazier
        const fH = 22 + Math.sin(time * 18 + px) * 5;
        const torchGrad = ctx.createRadialGradient(px, 190, 4, px, 190, 48);
        torchGrad.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
        torchGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = torchGrad;
        ctx.beginPath();
        ctx.arc(px, 190, 48, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.moveTo(px - 11, 205);
        ctx.quadraticCurveTo(px, 205 - fH, px + 11, 205);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(px - 6, 205);
        ctx.quadraticCurveTo(px, 205 - fH * 0.65, px + 6, 205);
        ctx.fill();
      }
      break;
    }
  }
}

function drawForegroundArcadeBorder(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  _time: number
) {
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

  drawArcadeText('TOP', 345, 14, '#4ADE80', 'left');
  drawArcadeText(String(scene.hiScore), 575, 14, '#F8FAFC', 'right');
  drawArcadeText(
    `ROUND ${scene.wave}   STAGE ${scene.level.id}`,
    480,
    36,
    '#FB923C',
    'center'
  );

  // Bottom-left 1P Cluster
  const hudX = 24;
  const hudY = CANVAS_HEIGHT - 74;

  drawArcadeText('1P', hudX + 6, hudY - 2, '#F8FAFC', 'left');
  drawArcadeText(String(scene.score), hudX + 220, hudY - 2, '#F8FAFC', 'right');

  ctx.fillStyle = '#4C1D95';
  ctx.fillRect(hudX, hudY + 18, 42, 42);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(hudX, hudY + 18, 42, 42);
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

  drawArcadeText(`x${scene.lives}`, hudX + 48, hudY + 31, '#F8FAFC', 'left');

  ctx.strokeStyle = scene.player.groove >= 100 ? '#38BDF8' : '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hudX + 106, hudY + 26);
  ctx.lineTo(hudX + 120, hudY + 26);
  ctx.lineTo(hudX + 126, hudY + 42);
  ctx.lineTo(hudX + 135, hudY + 42);
  ctx.stroke();

  const hpRatio = Math.max(0, scene.player.hp / scene.player.maxHp);
  ctx.fillStyle = '#020617';
  ctx.fillRect(hudX + 48, hudY + 50, 174, 11);
  ctx.fillStyle = hpRatio > 0.3 ? '#FACC15' : '#EF4444';
  ctx.fillRect(hudX + 50, hudY + 52, Math.round(170 * hpRatio), 7);

  // Bottom-right In-Canvas Boss Lifebar(s) when Boss Encounter is Active!
  const aliveBosses = scene.bosses.filter((b) => b.hp > 0);
  if (aliveBosses.length > 0) {
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    aliveBosses.forEach((b, idx) => {
      const bx = CANVAS_WIDTH - 245;
      const by = CANVAS_HEIGHT - 44 - idx * 32;
      drawArcadeText(
        b.name.toUpperCase().slice(0, 18),
        bx + 220,
        by - 14,
        b.role === 'assassin' ? '#C084FC' : '#F87171',
        'right'
      );
      ctx.fillStyle = '#020617';
      ctx.fillRect(bx, by, 220, 11);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, 220, 11);
      const bRatio = Math.max(0, b.hp / Math.max(1, b.maxHp));
      ctx.fillStyle = b.role === 'assassin' ? '#A855F7' : '#DC2626';
      ctx.fillRect(bx + 2, by + 2, Math.round(216 * bRatio), 7);
    });
  }

  ctx.font = 'bold 14px "Press Start 2P", monospace';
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

  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 1.45);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  glow.addColorStop(0.35, 'rgba(56, 189, 248, 0.85)');
  glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBossTelegraphGround(
  ctx: CanvasRenderingContext2D,
  b: BossEntity,
  player: PlayerEntity,
  levelBossKind: string,
  time: number
) {
  ctx.save();
  const pulse = 0.35 + 0.25 * Math.sin(time * 24);
  if (b.role === 'primary' && levelBossKind === 'el_toro') {
    // Blazing red danger charge corridor for El Toro Infernal!
    const angle = Math.atan2(player.y - b.y, player.x - b.x);
    ctx.translate(b.x, b.y);
    ctx.rotate(angle);
    ctx.fillStyle = `rgba(220, 38, 38, ${pulse})`;
    ctx.fillRect(0, -28, 340, 56);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(0, -28, 340, 56);
    ctx.setLineDash([]);
  } else if (b.role === 'assassin') {
    // Shadow Assassin danger sigil
    ctx.strokeStyle = `rgba(192, 132, 252, ${pulse + 0.2})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 48, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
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
        ? 'rgba(16, 185, 129, 0.65)'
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
    beam.addColorStop(1, 'rgba(250, 204, 21, 0.38)');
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

// =====================================================================
// SMOOTH CRIMINAL HERO (High-Detail 16-bit Arcade Anatomy & Shading)
// =====================================================================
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

  // Crisp Ground Shadow (elongated during 45° Lean)
  ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
  ctx.beginPath();
  ctx.ellipse(p.leanAngle > 0.2 ? p.facing * 14 : 0, 3, 25 + p.leanAngle * 14, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (p.action === 'MOONWALK') {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 2, 36, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (p.action === 'SPIN') {
    for (let r = 0; r < 2; r++) {
      ctx.strokeStyle = r === 0 ? '#38BDF8' : '#F8FAFC';
      ctx.lineWidth = r === 0 ? 3.5 : 2;
      ctx.beginPath();
      ctx.ellipse(0, -40 - r * 20, 52 - r * 9, 15, 0, 0, Math.PI * 2);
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
      ? Math.sin(p.animPhase * 2) * 13
      : p.action === 'MOONWALK'
        ? Math.sin(p.animPhase * 3) * 14
        : p.action === 'KICK'
          ? 24
          : 0;

  // Back Arm with crisp outline
  ctx.save();
  ctx.translate(-8, -73 - bob);
  ctx.rotate(p.action === 'POSE' ? -2.35 : -0.24);
  ctx.fillStyle = '#CBD5E1';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-4.5, 0, 9.5, 29, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E2A681';
  ctx.beginPath();
  ctx.arc(0, 30, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Back Leg (Tailored White Trousers + White Socks + Black/White Spats!)
  ctx.fillStyle = '#CBD5E1';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-9.5 - legSwing * 0.42, -41 - bob * 0.3, 10.5, 34, 3);
  ctx.fill();
  ctx.stroke();
  // Crisp white ankle sock
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-8.5 - legSwing * 0.42, -9.5, 8.5, 4.5);
  // Spats Shoe
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.roundRect(-10 - legSwing * 0.42, -6, 17, 6.5, 2);
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-6 - legSwing * 0.42, -5.5, 6, 3);

  // Front Leg
  if (p.action === 'KICK') {
    ctx.save();
    ctx.translate(4, -37);
    ctx.rotate(-1.12);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-5, 0, 11, 36, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.roundRect(-5, 34, 17, 7, 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-1 + legSwing * 0.42, -41 - bob * 0.3, 11, 34, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0 + legSwing * 0.42, -9.5, 9, 4.5);
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.roundRect(-1 + legSwing * 0.42, -6, 18, 6.5, 2);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(3 + legSwing * 0.42, -5.5, 6, 3);
  }

  // Dynamic Jacket Coattail
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(-14, -44 - bob);
  ctx.lineTo(-22, -22 - bob * 0.5);
  ctx.lineTo(-7, -28 - bob * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Tailored Double-Breasted White Smooth Criminal Suit Jacket
  const suitGrad = ctx.createLinearGradient(-15, -80 - bob, 15, -34 - bob);
  suitGrad.addColorStop(0, '#FFFFFF');
  suitGrad.addColorStop(0.65, '#E2E8F0');
  suitGrad.addColorStop(1, '#94A3B8');
  ctx.fillStyle = suitGrad;
  ctx.beginPath();
  ctx.moveTo(-15, -77 - bob);
  ctx.lineTo(15, -77 - bob);
  ctx.lineTo(13, -34 - bob);
  ctx.lineTo(-14, -34 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Subtle pinstripe tailoring & double-breasted buttons
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
  ctx.lineWidth = 1;
  for (const px of [-9, -4, 7, 10]) {
    ctx.beginPath();
    ctx.moveTo(px, -74 - bob);
    ctx.lineTo(px, -37 - bob);
    ctx.stroke();
  }
  ctx.fillStyle = '#334155';
  ctx.fillRect(-5, -52 - bob, 2.5, 2.5);
  ctx.fillRect(4, -52 - bob, 2.5, 2.5);

  // Crisp Cobalt-Blue Dress Shirt & White Silk Tie
  ctx.fillStyle = '#1D4ED8';
  ctx.beginPath();
  ctx.moveTo(-5, -77 - bob);
  ctx.lineTo(8, -77 - bob);
  ctx.lineTo(2, -55 - bob);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, -76 - bob);
  ctx.lineTo(3.8, -76 - bob);
  ctx.lineTo(4.2, -57 - bob);
  ctx.lineTo(1.9, -53 - bob);
  ctx.lineTo(-0.5, -57 - bob);
  ctx.closePath();
  ctx.fill();

  // Sharp Jacket Lapels
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-7, -77 - bob);
  ctx.lineTo(-2, -55 - bob);
  ctx.lineTo(9, -77 - bob);
  ctx.stroke();

  // Head, Hair & Iconic Single Forehead Curl
  ctx.fillStyle = '#D99B72';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(1, -90 - bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cascading dark curls
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(-6, -90 - bob, 8.5, Math.PI * 0.45, Math.PI * 1.55);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-8, -81 - bob, 4, 0, Math.PI * 2);
  ctx.fill();
  // Shaded eyes under hat brim + sharp nose
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(1, -94 - bob, 9.5, 4);

  // Front Action Arm + Signature Blue Armband + White Finger Tape
  let starX = 0;
  let starY = 0;
  let showStar = false;

  ctx.save();
  ctx.translate(4, -72 - bob);
  if (p.action === 'PUNCH') {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 31, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(8, -4.5, 6, 9);
    // White taped fist
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(31, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    starX = 39;
    starY = -72 - bob;
    showStar = true;
  } else if (p.action === 'POSE' || p.action === 'HAT_THROW') {
    ctx.rotate(-1.08);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 30, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(8, -4.5, 6, 9);
    starX = 18;
    starY = -98 - bob;
    showStar = true;
  } else if (p.action === 'LEAN' || p.action === 'SPIN' || p.action === 'MOONWALK') {
    ctx.rotate(-0.65);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 25, 8.5, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(7, -4.5, 5, 8.5);
    starX = 22;
    starY = -88 - bob;
    showStar = true;
  } else {
    ctx.rotate(0.32);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 23, 8.5, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(7, -4.5, 5, 8.5);
  }
  ctx.restore();

  // Tilted Iconic White Fedora with Black Silk Band
  if (p.hasHat) {
    ctx.save();
    ctx.translate(2, -99 - bob);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-10, -14);
    ctx.quadraticCurveTo(0, -11, 10, -14);
    ctx.lineTo(14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-13, -4, 26, 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(2, 0, 22, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (showStar) {
    drawCyanStarMagic(ctx, starX, starY, 19, time);
  }

  ctx.restore();
}

function drawFlyingFedora(ctx: CanvasRenderingContext2D, hat: HatProjectile) {
  ctx.save();
  ctx.translate(hat.x, hat.y);
  drawCyanStarMagic(ctx, 0, 0, hat.ricochetBoosted ? 24 : 15, hat.rotation * 0.2);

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

// =====================================================================
// HIGH-DETAIL ARCADE ENEMIES (Zombies & Mobsters)
// =====================================================================
function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number) {
  ctx.save();
  ctx.translate(e.x, e.y);

  ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
  ctx.beginPath();
  ctx.ellipse(0, 4, e.variant === 'brute' ? 29 : 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (e.state === 'STUNNED') {
    ctx.fillStyle = '#38BDF8';
    for (let s = 0; s < 3; s++) {
      const a = time * 5 + (s * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 18, -112 + Math.sin(a) * 5, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const bruteScale = e.variant === 'brute' ? 1.22 : 1;
  ctx.scale(e.facing * bruteScale, bruteScale);

  if (e.state === 'HURT') {
    ctx.filter = 'brightness(1.9)';
  }

  const shamble =
    e.state === 'STUNNED'
      ? Math.sin(time * 12) * 5
      : Math.sin(e.animPhase * 2) * 4;

  if (e.kind === 'zombie') {
    // Tattered trousers & exposed bone knee
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-11, -37, 10, 36, 2);
    ctx.roundRect(2, -37, 10, 36, 2);
    ctx.fill();
    ctx.stroke();

    // Tattered Graveyard Suit Torso + Exposed Ribs
    const zSuit = ctx.createLinearGradient(-16, -77, 16, -34);
    zSuit.addColorStop(0, e.variant === 'brute' ? '#3F6212' : '#475569');
    zSuit.addColorStop(1, '#0F172A');
    ctx.fillStyle = zSuit;
    ctx.beginPath();
    ctx.moveTo(-16, -74 + shamble * 0.4);
    ctx.lineTo(15, -76 + shamble * 0.4);
    ctx.lineTo(13, -34);
    ctx.lineTo(-14, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Exposed Necrotic Chest Wound / Ribs
    ctx.fillStyle = '#84CC16';
    ctx.beginPath();
    ctx.ellipse(2, -59 + shamble * 0.4, 7, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    for (let r = -64; r <= -54; r += 5) {
      ctx.fillRect(-3, r + shamble * 0.4, 10, 2);
    }

    // Clawed Outstretched Arms
    ctx.fillStyle = '#65A30D';
    ctx.beginPath();
    ctx.roundRect(7, -68 + shamble, 27, 8, 3);
    ctx.roundRect(5, -56 - shamble * 0.5, 24, 7, 3);
    ctx.fill();
    ctx.stroke();

    // Skull-like Decayed Head & Glowing Eyes
    ctx.fillStyle = '#84CC16';
    ctx.beginPath();
    ctx.arc(2, -86 + shamble * 0.3, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1A2E05';
    ctx.fillRect(1, -90 + shamble * 0.3, 10, 5.5);
    ctx.fillStyle = e.variant === 'brute' ? '#EF4444' : '#FEF08A';
    ctx.fillRect(4, -89 + shamble * 0.3, 4, 3);
    // Snarling jaw
    ctx.fillStyle = '#ECFCCB';
    ctx.fillRect(4, -80 + shamble * 0.3, 7, 3);
  } else {
    // Bulky 1930s Navy-Blue Moonwalker Arcade Mobster (High-detail lapels, suspenders & Tommy gun!)
    ctx.fillStyle = '#172554';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-12, -37, 11, 36, 2);
    ctx.roundRect(2, -37, 11, 36, 2);
    ctx.fill();
    ctx.stroke();
    // Brown leather dress shoes
    ctx.fillStyle = '#451A03';
    ctx.fillRect(-13, -5, 14, 5.5);
    ctx.fillRect(2, -5, 14, 5.5);

    const gCoat = ctx.createLinearGradient(-19, -78, 19, -32);
    gCoat.addColorStop(0, e.variant === 'brute' ? '#1E293B' : '#2563EB');
    gCoat.addColorStop(0.55, '#1E3A8A');
    gCoat.addColorStop(1, '#172554');
    ctx.fillStyle = gCoat;
    ctx.beginPath();
    ctx.roundRect(-19, -78 + shamble * 0.3, 38, 47, 5);
    ctx.fill();
    ctx.stroke();

    // Pinstripe details on mobster coat
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.2)';
    ctx.lineWidth = 1;
    for (const px of [-13, -7, 10, 14]) {
      ctx.beginPath();
      ctx.moveTo(px, -74 + shamble * 0.3);
      ctx.lineTo(px, -34 + shamble * 0.3);
      ctx.stroke();
    }

    // Crisp White Dress Shirt & Dark Tie
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(-4, -78 + shamble * 0.3);
    ctx.lineTo(9, -78 + shamble * 0.3);
    ctx.lineTo(2, -53 + shamble * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(1, -76 + shamble * 0.3, 4, 19);

    // Tough Mobster Face & Sunglasses
    ctx.fillStyle = '#E2A681';
    ctx.beginPath();
    ctx.arc(1, -88 + shamble * 0.3, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#020617';
    ctx.fillRect(2, -91 + shamble * 0.3, 10, 4.5);

    // Mobster Fedora Hat
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.moveTo(-13, -95 + shamble * 0.3);
    ctx.lineTo(-9, -108 + shamble * 0.3);
    ctx.lineTo(9, -108 + shamble * 0.3);
    ctx.lineTo(13, -95 + shamble * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-12, -98 + shamble * 0.3, 24, 3.5);
    ctx.fillStyle = '#1E40AF';
    ctx.beginPath();
    ctx.ellipse(2, -95 + shamble * 0.3, 21, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Weapon: Drum-Magazine Tommy Gun for shooters, heavy brass knuckles/pistol for others
    if (e.variant === 'shooter') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(10, -61 + shamble * 0.2, 28, 6);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(19, -53 + shamble * 0.2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.fillRect(6, -60 + shamble * 0.2, 7, 7);
    } else {
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.roundRect(11, -63 + shamble * 0.4, 18, 5.5, 2);
      ctx.fill();
    }
  }

  ctx.restore();

  if (e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(e.x - 19, e.y - 122 * bruteScale, 38, 5);
    ctx.fillStyle = e.kind === 'zombie' ? '#22C55E' : '#FACC15';
    ctx.fillRect(
      e.x - 19,
      e.y - 122 * bruteScale,
      38 * Math.max(0, e.hp / e.maxHp),
      5
    );
  }
}

// =====================================================================
// BOSSES & EPIC FINAL MONSTERS (EL TORO INFERNAL & EL ASESINO SOMBRÍO)
// =====================================================================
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
  const isAssassin = b.role === 'assassin';
  const scale = isBull ? 1.72 : isAssassin ? 1.44 : 1.36;

  // Dramatic Ground Shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 36 * scale, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boss Aura / Shield Barrier
  if (b.shielded && b.stunTimer <= 0) {
    ctx.strokeStyle = isAssassin ? '#C084FC' : isBull ? '#EF4444' : '#FACC15';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.ellipse(0, -56 * scale, 45 * scale, 64 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Telegraph Rage Burst Aura
  if (b.attackPhase === 'TELEGRAPH') {
    const rageGlow = ctx.createRadialGradient(0, -60, 8, 0, -60, 76);
    rageGlow.addColorStop(0, isAssassin ? 'rgba(192, 132, 252, 0.55)' : 'rgba(239, 68, 68, 0.65)');
    rageGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rageGlow;
    ctx.beginPath();
    ctx.arc(0, -60, 76, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.scale(b.facing * scale, scale);
  if (b.hurtTimer > 0) {
    ctx.filter = 'brightness(1.9)';
  }

  const bounce = b.stunTimer > 0 ? Math.sin(time * 14) * 4 : Math.sin(time * 4.5) * 2.5;

  if (isAssassin) {
    // =================================================================
    // FINAL MONSTER 2: EL ASESINO SOMBRÍO (Phantom Eclipse Ninja Reaper)
    // =================================================================
    // Swirling shadow flame cloak wisps behind body
    for (let w = 0; w < 3; w++) {
      const sway = Math.sin(time * 9 + w * 2.1) * 8;
      ctx.fillStyle = w % 2 === 0 ? 'rgba(88, 28, 135, 0.65)' : 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.moveTo(-14, -76 + bounce);
      ctx.quadraticCurveTo(-36 + sway, -44 + w * 8, -28 - sway, -4);
      ctx.lineTo(-6, -14);
      ctx.closePath();
      ctx.fill();
    }

    // Agile Armored Legs & Shin Guards
    ctx.fillStyle = '#090D16';
    ctx.strokeStyle = '#3B0764';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-14, -36, 10, 36, 3);
    ctx.roundRect(4, -36, 10, 36, 3);
    ctx.fill();
    ctx.stroke();

    // Obsidian Assassin Cuirass with Glowing Crimson-Violet Rib Crest
    const assnGrad = ctx.createLinearGradient(-18, -82, 18, -32);
    assnGrad.addColorStop(0, '#1E1B4B');
    assnGrad.addColorStop(1, '#020617');
    ctx.fillStyle = assnGrad;
    ctx.beginPath();
    ctx.moveTo(-18, -78 + bounce);
    ctx.lineTo(18, -78 + bounce);
    ctx.lineTo(13, -34 + bounce);
    ctx.lineTo(-13, -34 + bounce);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Glowing Assassin Rib Sigils + Crimson Waist Sash
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-13, -44 + bounce, 26, 6);
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 1.5;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.moveTo(-8, -70 + r * 7 + bounce);
      ctx.lineTo(0, -66 + r * 7 + bounce);
      ctx.lineTo(8, -70 + r * 7 + bounce);
      ctx.stroke();
    }

    // Spiked Shoulder Mantle
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(-24, -76 + bounce);
    ctx.lineTo(-10, -86 + bounce);
    ctx.lineTo(12, -84 + bounce);
    ctx.lineTo(22, -74 + bounce);
    ctx.lineTo(14, -67 + bounce);
    ctx.lineTo(-16, -67 + bounce);
    ctx.closePath();
    ctx.fill();

    // Horned Silver-and-Obsidian Mask & Piercing Glowing Visor
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(0, -92 + bounce, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.moveTo(0, -104 + bounce);
    ctx.lineTo(12, -92 + bounce);
    ctx.lineTo(4, -79 + bounce);
    ctx.lineTo(-4, -88 + bounce);
    ctx.closePath();
    ctx.fill();
    // Glowing Violet/Red Eye Slit
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(3, -95 + bounce, 8, 3.5);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(6, -94 + bounce, 3, 2);

    // Tattered flowing crimson head scarf
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-10, -96 + bounce);
    ctx.quadraticCurveTo(-30, -98 + Math.sin(time * 11) * 7, -42, -82 + bounce);
    ctx.lineTo(-28, -78 + bounce);
    ctx.closePath();
    ctx.fill();

    // Main Twin Eclipse Crescent Blades (with glowing crimson/violet energy edge!)
    ctx.save();
    ctx.translate(12, -62 + bounce);
    ctx.rotate(b.attackPhase === 'EXECUTING' ? 0.55 : -0.25);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(32, -16, 48, -32);
    ctx.quadraticCurveTo(40, -6, 12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Off-hand Reverse Shadow Blade
    ctx.save();
    ctx.translate(-14, -56 + bounce);
    ctx.rotate(-0.4);
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-34, 18);
    ctx.lineTo(-24, 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  } else if (isBull) {
    // =================================================================
    // FINAL MONSTER 1: EL TORO INFERNAL (Towering Minotaur Demon Bull)
    // =================================================================
    const leanCharge = b.attackPhase === 'EXECUTING' ? 0.22 : b.attackPhase === 'TELEGRAPH' ? -0.1 : 0;
    ctx.rotate(leanCharge);

    // Ragged Crimson Matador Battle Cape billowing behind
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.moveTo(-22, -78 + bounce);
    ctx.quadraticCurveTo(-48, -42 + Math.sin(time * 7) * 6, -40, -4);
    ctx.lineTo(-10, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#450A0A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Muscular Hooved Legs
    ctx.fillStyle = '#292524';
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-20, -38, 15, 34, 4);
    ctx.roundRect(6, -38, 15, 34, 4);
    ctx.fill();
    ctx.stroke();
    // Cloven Obsidian Hooves
    ctx.fillStyle = '#09090B';
    ctx.fillRect(-22, -7, 18, 7);
    ctx.fillRect(5, -7, 18, 7);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-15, -3, 3, 3);
    ctx.fillRect(12, -3, 3, 3);

    // Colossal Minotaur Torso (Shaded Charcoal/Crimson Hide + Molten Brand!)
    const bullGrad = ctx.createLinearGradient(-30, -90, 30, -28);
    bullGrad.addColorStop(0, '#57534E');
    bullGrad.addColorStop(0.55, '#292524');
    bullGrad.addColorStop(1, '#1C1917');
    ctx.fillStyle = bullGrad;
    ctx.beginPath();
    ctx.moveTo(-30, -84 + bounce);
    ctx.quadraticCurveTo(0, -98 + bounce, 28, -82 + bounce);
    ctx.lineTo(22, -32 + bounce);
    ctx.lineTo(-24, -32 + bounce);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Molten Glowing Eclipse Brand & Scar across Pectorals
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, -74 + bounce);
    ctx.lineTo(4, -52 + bounce);
    ctx.lineTo(18, -66 + bounce);
    ctx.stroke();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Brass Studded Waist Belt & Chain Links
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-23, -38 + bounce, 46, 8);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, -34 + bounce, 5, 0, Math.PI * 2);
    ctx.fill();

    // Massive Spiked Iron Shoulder Pauldron
    ctx.fillStyle = '#3F3F46';
    ctx.beginPath();
    ctx.arc(-22, -80 + bounce, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090B';
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    for (const ang of [-2.4, -1.8, -1.2]) {
      ctx.beginPath();
      ctx.moveTo(-22 + Math.cos(ang) * 11, -80 + bounce + Math.sin(ang) * 11);
      ctx.lineTo(-22 + Math.cos(ang) * 23, -80 + bounce + Math.sin(ang) * 23);
      ctx.lineTo(-22 + Math.cos(ang + 0.35) * 11, -80 + bounce + Math.sin(ang + 0.35) * 11);
      ctx.fill();
    }

    // Bulging Front Arm + Spiked Gauntlet Fist
    ctx.fillStyle = '#44403C';
    ctx.beginPath();
    ctx.roundRect(14, -76 + bounce, 16, 36, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.arc(22, -38 + bounce, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Terrifying Bull Head, Glowing Molten Eyes, Snorting Steam & Brass Nose Ring
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.arc(6, -96 + bounce, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Heavy Bovine Snout
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.roundRect(10, -92 + bounce, 16, 13, 5);
    ctx.fill();
    ctx.stroke();

    // Colossal Curved Horns cracked with fiery gold veins!
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(-7, -104 + bounce);
    ctx.quadraticCurveTo(-32, -132 + bounce, -12, -144 + bounce);
    ctx.quadraticCurveTo(-15, -118 + bounce, 0, -106 + bounce);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(14, -104 + bounce);
    ctx.quadraticCurveTo(40, -132 + bounce, 22, -144 + bounce);
    ctx.quadraticCurveTo(24, -118 + bounce, 8, -106 + bounce);
    ctx.fill();
    ctx.stroke();

    // Blazing Crimson Eyes
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(10, -101 + bounce, 7, 4.5);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(13, -100 + bounce, 3, 2.5);

    // Golden Nose Ring
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(23, -82 + bounce, 6, 0, Math.PI * 2);
    ctx.stroke();

    // Animated Steam / Ember Breath from Nostrils!
    const puff = (time * 3) % 1;
    ctx.fillStyle = `rgba(251, 146, 60, ${0.65 * (1 - puff)})`;
    ctx.beginPath();
    ctx.arc(27 + puff * 18, -89 + bounce - puff * 12, 4 + puff * 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // =================================================================
    // LEVELS 1–7: 7 COMPLETELY UNIQUE STAGE BOSSES
    // =================================================================
    switch (levelBossKind) {
      case 'don_fedora': {
        // NIVEL 1: DON FEDORA — Wide-Shouldered Fur-Coat Godfather + Drum Tommy Gun + Cigar!
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(-16, -36, 13, 36, 2);
        ctx.roundRect(3, -36, 13, 36, 2);
        ctx.fill();
        // White gangster spats
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(-16, -6, 15, 6);
        ctx.fillRect(3, -6, 15, 6);

        // Heavy double-breasted navy pinstripe Mafia overcoat
        const donCoat = ctx.createLinearGradient(-25, -84, 25, -24);
        donCoat.addColorStop(0, '#1E3A8A');
        donCoat.addColorStop(1, '#0F172A');
        ctx.fillStyle = donCoat;
        ctx.strokeStyle = '#EAB308';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-25, -84 + bounce, 50, 56, 8);
        ctx.fill();
        ctx.stroke();

        // Plush White Mink Fur Collar + Crimson Lapel Rose
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.ellipse(0, -80 + bounce, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(-11, -67 + bounce, 4.5, 0, Math.PI * 2);
        ctx.fill();
        // Gold silk tie
        ctx.fillStyle = '#EAB308';
        ctx.fillRect(-3, -74 + bounce, 6, 24);

        // Head + Gold-Tipped Cigar + Dark Shades
        ctx.fillStyle = '#E2A681';
        ctx.beginPath();
        ctx.arc(0, -96 + bounce, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#020617';
        ctx.fillRect(2, -99 + bounce, 11, 5);
        // Cigar & glowing ember
        ctx.fillStyle = '#78350F';
        ctx.fillRect(10, -89 + bounce, 11, 3);
        ctx.fillStyle = '#F97316';
        ctx.fillRect(20, -89 + bounce, 3, 3);

        // Godfather White-Banded Black Fedora
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.moveTo(-16, -104 + bounce);
        ctx.lineTo(-11, -118 + bounce);
        ctx.lineTo(11, -118 + bounce);
        ctx.lineTo(16, -104 + bounce);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(-15, -107 + bounce, 30, 4);
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.ellipse(2, -104 + bounce, 25, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Heavy Brass Drum-Fed Thompson Submachine Gun!
        ctx.fillStyle = '#334155';
        ctx.fillRect(8, -60 + bounce, 34, 7);
        ctx.fillStyle = '#EAB308';
        ctx.beginPath();
        ctx.arc(20, -51 + bounce, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350F';
        ctx.fillRect(-2, -60 + bounce, 12, 9);
        break;
      }

      case 'capo_scarface': {
        // NIVEL 2: CAPO SCARFACE — Long Rain Trenchcoat + Jagged Eye Scar + Sawed-off Shotgun!
        // Flaring trenchcoat hem
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-18, -78 + bounce);
        ctx.lineTo(18, -78 + bounce);
        ctx.lineTo(25, -12);
        ctx.lineTo(-23, -12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Combat boots
        ctx.fillStyle = '#020617';
        ctx.fillRect(-14, -14, 11, 14);
        ctx.fillRect(4, -14, 11, 14);

        // Popped High Trenchcoat Collar & Crimson Vest
        ctx.fillStyle = '#7F1D1D';
        ctx.fillRect(-9, -76 + bounce, 18, 36);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.moveTo(-18, -78 + bounce);
        ctx.lineTo(-22, -93 + bounce);
        ctx.lineTo(-6, -84 + bounce);
        ctx.lineTo(10, -84 + bounce);
        ctx.lineTo(20, -92 + bounce);
        ctx.lineTo(17, -78 + bounce);
        ctx.closePath();
        ctx.fill();

        // Scarred Grizzled Head & Slick Back Hair (No hat!)
        ctx.fillStyle = '#D49573';
        ctx.beginPath();
        ctx.arc(0, -95 + bounce, 13.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090D16';
        ctx.beginPath();
        ctx.arc(-2, -100 + bounce, 13, Math.PI, Math.PI * 2);
        ctx.fill();
        // Jagged Crimson Scar across eye
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(2, -103 + bounce);
        ctx.lineTo(9, -89 + bounce);
        ctx.stroke();
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(3, -97 + bounce, 7, 3);

        // Sawed-off Double-Barrel Shotgun
        ctx.fillStyle = '#78350F';
        ctx.fillRect(2, -57 + bounce, 14, 8);
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(14, -59 + bounce, 26, 6);
        ctx.fillStyle = '#475569';
        ctx.fillRect(14, -53 + bounce, 26, 4);
        break;
      }

      case 'lord_zombie': {
        // NIVEL 3: SEÑOR ZOMBIE — Towering Necromancer Zombie Colossus + Exposed Ribcage + Orbiting Skulls!
        const zLean = Math.sin(time * 5) * 0.08;
        ctx.rotate(zLean);

        // Decayed Legs
        ctx.fillStyle = '#14532D';
        ctx.fillRect(-13, -36, 10, 36);
        ctx.fillRect(3, -36, 10, 36);

        // Tattered Necromancer Tuxedo & Exposed Toxic Green Ribcage
        ctx.fillStyle = '#052E16';
        ctx.strokeStyle = '#22C55E';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-21, -86 + bounce, 42, 54, 6);
        ctx.fill();
        ctx.stroke();

        // Glowing Ectoplasm Spine/Ribs
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.ellipse(0, -60 + bounce, 11, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        for (let ry = -69; ry <= -51; ry += 6) {
          ctx.fillRect(-8, ry + bounce, 16, 2.5);
        }

        // Giant Monstrous Zombie Claws
        ctx.fillStyle = '#84CC16';
        ctx.beginPath();
        ctx.roundRect(14, -76 + bounce, 28, 10, 4);
        ctx.roundRect(-36, -68 + bounce, 24, 9, 4);
        ctx.fill();

        // Skull-Faced Zombie Head + Glowing Green Eyes
        ctx.fillStyle = '#84CC16';
        ctx.beginPath();
        ctx.arc(0, -98 + bounce, 14.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#020617';
        ctx.fillRect(2, -102 + bounce, 10, 6);
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(5, -101 + bounce, 4, 4);

        // Tall Crooked Baron Samedi Top Hat with Skull Emblem!
        ctx.save();
        ctx.translate(0, -110 + bounce);
        ctx.rotate(-0.14);
        ctx.fillStyle = '#090D16';
        ctx.fillRect(-13, -24, 26, 24);
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(-13, -6, 26, 4);
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(0, -14, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090D16';
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Orbiting Ectoplasm Wisps
        for (let orb = 0; orb < 3; orb++) {
          const ang = time * 4 + (orb * Math.PI * 2) / 3;
          ctx.fillStyle = '#4ADE80';
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * 34, -64 + Math.sin(ang) * 16, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'rail_baron': {
        // NIVEL 4: BARÓN DEL RAÍL — Hulking Steampunk Iron Juggernaut + Shoulder Tesla Coils + Wrench Hammer!
        // Heavy iron boots
        ctx.fillStyle = '#27272A';
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-18, -36, 15, 36);
        ctx.fillRect(4, -36, 15, 36);
        ctx.strokeRect(-18, -36, 15, 36);
        ctx.strokeRect(4, -36, 15, 36);

        // Bulky Riveted Iron Boiler Armor
        const mechGrad = ctx.createLinearGradient(-26, -88, 26, -32);
        mechGrad.addColorStop(0, '#52525B');
        mechGrad.addColorStop(1, '#18181B');
        ctx.fillStyle = mechGrad;
        ctx.beginPath();
        ctx.roundRect(-26, -88 + bounce, 52, 56, 8);
        ctx.fill();
        ctx.stroke();

        // Glowing Orange Furnace Grate in Chest
        ctx.fillStyle = '#09090B';
        ctx.fillRect(-12, -74 + bounce, 24, 24);
        ctx.fillStyle = '#F97316';
        for (let gy = -71; gy <= -54; gy += 6) {
          ctx.fillRect(-9, gy + bounce, 18, 3);
        }

        // Twin Shoulder-Mounted Crackling Tesla Coils!
        for (const sx of [-24, 24]) {
          ctx.fillStyle = '#B45309';
          ctx.fillRect(sx - 5, -104 + bounce, 10, 18);
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(sx, -107 + bounce, 6 + Math.sin(time * 24) * 1.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Copper Riveted Diving/Welder Helmet + Glowing Cyan Visor
        ctx.fillStyle = '#9A3412';
        ctx.beginPath();
        ctx.arc(0, -98 + bounce, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(-2, -103 + bounce, 13, 8, 3);
        ctx.fill();

        // Giant Electrified Railroad Hammer / Wrench
        ctx.save();
        ctx.translate(20, -56 + bounce);
        ctx.rotate(b.attackPhase === 'EXECUTING' ? 0.6 : -0.3);
        ctx.fillStyle = '#71717A';
        ctx.fillRect(-3, -36, 7, 50);
        ctx.fillStyle = '#F97316';
        ctx.fillRect(-12, -46, 26, 14);
        ctx.restore();
        break;
      }

      case 'phantom_maestro': {
        // NIVEL 5: MAESTRO FANTASMA — Aristocratic Opera Phantom + Flowing Crimson Cape + Baton!
        // Sweeping Crimson-Lined Opera Cloak
        ctx.fillStyle = '#7F1D1D';
        ctx.beginPath();
        ctx.moveTo(-16, -80 + bounce);
        ctx.quadraticCurveTo(-44, -40 + Math.sin(time * 7) * 7, -36, -2);
        ctx.lineTo(14, -10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Slender Formal Tailcoat Legs
        ctx.fillStyle = '#090D16';
        ctx.fillRect(-10, -38, 8, 38);
        ctx.fillRect(3, -38, 8, 38);

        // Tailored Black-and-Gold Opera Tuxedo
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.roundRect(-16, -82 + bounce, 32, 46, 5);
        ctx.fill();
        ctx.strokeStyle = '#FACC15';
        ctx.stroke();
        // Crimson Cravat
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.moveTo(-4, -80 + bounce);
        ctx.lineTo(5, -80 + bounce);
        ctx.lineTo(1, -56 + bounce);
        ctx.closePath();
        ctx.fill();

        // Porcelain White Half-Mask + Flowing Silver Hair
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(0, -95 + bounce, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(-5, -96 + bounce, 11, Math.PI * 0.4, Math.PI * 1.6);
        ctx.fill();
        ctx.fillStyle = '#020617';
        ctx.fillRect(2, -98 + bounce, 7, 3.5);

        // Tall Gold-Banded Opera Top Hat
        ctx.fillStyle = '#090D16';
        ctx.fillRect(-12, -124 + bounce, 24, 20);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(-12, -108 + bounce, 24, 3);
        ctx.fillStyle = '#090D16';
        ctx.beginPath();
        ctx.ellipse(0, -104 + bounce, 20, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Glowing Golden Conductor's Baton & Musical Note Aura
        ctx.save();
        ctx.translate(15, -66 + bounce);
        ctx.rotate(-0.5 + Math.sin(time * 8) * 0.35);
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(34, -20);
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(34, -20, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'queen_viper': {
        // NIVEL 6: REINA VIPER — Sleek Casino Queen + Emerald Slit Gown + Feathered Boa + Serpent Whip!
        // Sculpted Legs & Gold Stilettos
        ctx.fillStyle = '#E5B293';
        ctx.fillRect(-8, -36, 7, 34);
        ctx.fillRect(3, -36, 7, 34);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(-8, -5, 11, 5);
        ctx.fillRect(3, -5, 11, 5);

        // Flowing Emerald-and-Gold Evening Gown
        const vipGrad = ctx.createLinearGradient(-15, -80, 15, -10);
        vipGrad.addColorStop(0, '#065F46');
        vipGrad.addColorStop(1, '#022C22');
        ctx.fillStyle = vipGrad;
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-12, -80 + bounce);
        ctx.lineTo(12, -80 + bounce);
        ctx.lineTo(18, -14 + bounce * 0.5);
        ctx.lineTo(4, -24 + bounce * 0.5);
        ctx.lineTo(-16, -14 + bounce * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Dramatic High Feathered Gold/Purple Collar
        ctx.fillStyle = '#7E22CE';
        ctx.beginPath();
        ctx.moveTo(-16, -80 + bounce);
        ctx.lineTo(-24, -104 + bounce);
        ctx.lineTo(-8, -92 + bounce);
        ctx.lineTo(8, -92 + bounce);
        ctx.lineTo(20, -102 + bounce);
        ctx.lineTo(14, -80 + bounce);
        ctx.closePath();
        ctx.fill();

        // Face, Flowing Emerald Hair & Golden Serpent Tiara
        ctx.fillStyle = '#E5B293';
        ctx.beginPath();
        ctx.arc(0, -94 + bounce, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(-5, -94 + bounce, 11, Math.PI * 0.4, Math.PI * 1.5);
        ctx.fill();
        // Golden Serpent Crown
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(-10, -103 + bounce);
        ctx.lineTo(-6, -116 + bounce);
        ctx.lineTo(0, -108 + bounce);
        ctx.lineTo(6, -116 + bounce);
        ctx.lineTo(10, -103 + bounce);
        ctx.closePath();
        ctx.fill();

        // Glowing Golden Serpent Whip / Razor Card Fan
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(12, -62 + bounce);
        ctx.bezierCurveTo(32, -74, 42, -40 + Math.sin(time * 12) * 14, 56, -54);
        ctx.stroke();
        break;
      }

      case 'count_nosferatu':
      default: {
        // NIVEL 7: CONDE NOSFERATU — Levitating Vampire Lord + Bat-Winged High Cape + Shadow Bats!
        const hover = Math.sin(time * 4) * 7;

        // Colossal Bat-Winged Vampire Cape
        ctx.fillStyle = '#1E1B4B';
        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-26, -108 + hover);
        ctx.lineTo(0, -82 + hover);
        ctx.lineTo(26, -106 + hover);
        ctx.lineTo(32, -16 + hover);
        ctx.lineTo(16, -24 + hover);
        ctx.lineTo(0, -12 + hover);
        ctx.lineTo(-16, -24 + hover);
        ctx.lineTo(-34, -16 + hover);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crimson Vampire Waistcoat
        ctx.fillStyle = '#7F1D1D';
        ctx.beginPath();
        ctx.roundRect(-14, -80 + hover, 28, 48, 5);
        ctx.fill();

        // Pale Gaunt Vampire Head, Pointed Ears, Red Eyes & Fangs
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.arc(0, -94 + hover, 13.5, 0, Math.PI * 2);
        ctx.fill();
        // Pointed Ear
        ctx.beginPath();
        ctx.moveTo(-11, -96 + hover);
        ctx.lineTo(-20, -104 + hover);
        ctx.lineTo(-10, -88 + hover);
        ctx.fill();
        // Widow's peak dark hair
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.arc(0, -99 + hover, 13, Math.PI, Math.PI * 2);
        ctx.fill();
        // Glowing Blood-Red Eyes & White Fangs
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(3, -97 + hover, 7, 3.5);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(4, -87 + hover);
        ctx.lineTo(6, -82 + hover);
        ctx.lineTo(8, -87 + hover);
        ctx.fill();

        // Outstretched Vampire Razor Talons
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.roundRect(10, -70 + hover, 26, 7, 3);
        ctx.fill();

        // Animated Flapping Shadow Bats orbiting Nosferatu!
        for (let bat = 0; bat < 3; bat++) {
          const ang = time * 3.5 + (bat * Math.PI * 2) / 3;
          const bx = Math.cos(ang) * 40;
          const by = -76 + Math.sin(ang) * 20 + hover;
          const wingY = Math.sin(time * 24 + bat) * 5;
          ctx.strokeStyle = '#A855F7';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(bx - 8, by + wingY);
          ctx.lineTo(bx, by);
          ctx.lineTo(bx + 8, by + wingY);
          ctx.stroke();
        }
        break;
      }
    }
  }

  ctx.restore();
}

function drawEnemyProjectile(
  ctx: CanvasRenderingContext2D,
  p: EnemyProjectile,
  time: number
) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.kind === 'bullet') {
    ctx.fillStyle = p.reflected ? '#38BDF8' : '#FACC15';
    ctx.fillRect(-11, -2.5, 22, 5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(4, -1.5, 6, 3);
  } else if (p.kind === 'orb') {
    ctx.fillStyle = p.reflected ? '#38BDF8' : '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    // Crimson-Violet Crescent Slash from El Asesino Sombrío!
    ctx.rotate(Math.atan2(p.vy, p.vx) + Math.sin(time * 20) * 0.1);
    ctx.strokeStyle = p.reflected ? '#38BDF8' : '#E879F9';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 4, -1.05, 1.05);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(2, 0, p.radius + 2, -0.85, 0.85);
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
    beam.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    beam.addColorStop(1, 'rgba(250, 204, 21, 0.28)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(410, 0);
    ctx.lineTo(550, 0);
    ctx.lineTo(680, CANVAS_HEIGHT);
    ctx.lineTo(280, CANVAS_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Dramatic energy shockwaves connecting MJ to both final monsters during Beat Climax
    if (finale.phase === 'EXPLOSION') {
      drawCyanStarMagic(ctx, 480, 320, 120, time);
    }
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
