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
export const FLOOR_TOP = 310;
export const FLOOR_BOTTOM = 515;

export interface RenderScenePayload {
  level: LevelConfig;
  time: number;
  cameraShake: number;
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

  // 1. Background & Stage Environment
  drawStageBackground(ctx, scene.level, scene.time, scene.finale !== null);

  // 2. Floor Mechanics (Billie Jean tiles / Moonwalk electric tiles / Spotlight cone)
  drawDanceFloorElements(ctx, scene);

  // 3. Depth-sorted Actors (Y-sorted for classic 2.5D beat-'em-up perspective)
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

  // 7. In-canvas Boss Dance Mechanic HUD Cue
  if (scene.dance.active && !scene.finale) {
    drawDanceMechanicOverlay(ctx, scene.dance, scene.level.accentColor, scene.time);
  }

  // 8. Level 8 High-Impact Musical Finale Overlay
  if (scene.finale) {
    drawFinaleOverlay(ctx, scene.finale, scene.time);
  }

  ctx.restore();
}

function drawStageBackground(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  time: number,
  isFinale: boolean
) {
  // Sky / Backdrop gradient
  const grad = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
  grad.addColorStop(0, level.skyTop);
  grad.addColorStop(1, level.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_TOP);

  // Theme-specific architectural backdrop
  switch (level.themeKey) {
    case 'club30': {
      // Art deco arches, warm spotlight cones, cabaret silhouettes
      ctx.fillStyle = '#1E1B4B';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(i * 180 + 20, 40, 26, FLOOR_TOP - 40);
      }
      // Neon club sign
      ctx.save();
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 3;
      ctx.strokeRect(340, 42, 280, 56);
      ctx.fillStyle = '#FDE047';
      ctx.font = 'bold 28px "Big Shoulders Display", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText("CLUB 30'S · SMOOTH", 480, 80);
      ctx.restore();

      // Sweeping golden spotlights
      for (let i = 0; i < 2; i++) {
        const sway = Math.sin(time * 1.4 + i * 2) * 80;
        const baseX = i === 0 ? 220 : 740;
        const beam = ctx.createLinearGradient(baseX, 0, baseX + sway, FLOOR_TOP);
        beam.addColorStop(0, 'rgba(250, 204, 21, 0.25)');
        beam.addColorStop(1, 'rgba(250, 204, 21, 0.02)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(baseX - 18, 0);
        ctx.lineTo(baseX + 18, 0);
        ctx.lineTo(baseX + sway + 120, FLOOR_TOP);
        ctx.lineTo(baseX + sway - 120, FLOOR_TOP);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'alley': {
      // Urban brick buildings + fire escapes + rain
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 60, 240, FLOOR_TOP - 60);
      ctx.fillRect(280, 30, 320, FLOOR_TOP - 30);
      ctx.fillRect(650, 50, 310, FLOOR_TOP - 50);

      // Lit apartment windows
      ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 8; c++) {
          if ((r + c) % 2 === 0) {
            ctx.fillRect(45 + c * 115, 85 + r * 60, 28, 34);
          }
        }
      }
      // Streetlamp glow
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.arc(480, 140, 110, 0, Math.PI * 2);
      ctx.fill();

      // Rain streaks
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 40; i++) {
        const rx = ((i * 73 + time * 190) % CANVAS_WIDTH);
        const ry = ((i * 97 + time * 540) % FLOOR_TOP);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 18);
        ctx.stroke();
      }
      break;
    }

    case 'cemetery': {
      // Full Thriller moon
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(760, 88, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.12)';
      ctx.beginPath();
      ctx.arc(760, 88, 90, 0, Math.PI * 2);
      ctx.fill();

      // Iron fence & tombstones
      ctx.fillStyle = '#0B1914';
      for (let i = 0; i < 6; i++) {
        const tx = 80 + i * 165;
        ctx.beginPath();
        ctx.roundRect(tx, FLOOR_TOP - 82, 46, 82, [22, 22, 0, 0]);
        ctx.fill();
      }
      ctx.strokeStyle = '#1E3A2F';
      ctx.lineWidth = 3;
      for (let x = 0; x < CANVAS_WIDTH; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, FLOOR_TOP - 65);
        ctx.lineTo(x, FLOOR_TOP);
        ctx.stroke();
      }
      // Mist
      ctx.fillStyle = 'rgba(34, 197, 94, 0.08)';
      ctx.fillRect(0, FLOOR_TOP - 32, CANVAS_WIDTH, 48);
      break;
    }

    case 'subway': {
      // Arched tiled metro wall
      ctx.fillStyle = '#18181B';
      ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_TOP);
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = '#3F3F46';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(100 + i * 190, FLOOR_TOP, 85, Math.PI, 0);
        ctx.stroke();
      }
      // Passing subway train lights effect
      const trainX = ((time * 420) % 1600) - 350;
      ctx.fillStyle = '#27272A';
      ctx.fillRect(trainX, 150, 320, 145);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
      for (let w = 0; w < 4; w++) {
        ctx.fillRect(trainX + 24 + w * 74, 178, 52, 46);
      }
      // Third rail glow
      ctx.fillStyle = 'rgba(249, 115, 22, 0.5)';
      ctx.fillRect(0, FLOOR_TOP - 6, CANVAS_WIDTH, 4);
      break;
    }

    case 'opera': {
      // Grand crimson velvet curtains & chandelier
      ctx.fillStyle = '#7F1D1D';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(60 + i * 120, 0, 75, 0, Math.PI);
        ctx.fill();
      }
      ctx.fillRect(0, 0, 70, FLOOR_TOP);
      ctx.fillRect(CANVAS_WIDTH - 70, 0, 70, FLOOR_TOP);

      // Chandelier
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(480, 70, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.16)';
      ctx.beginPath();
      ctx.arc(480, 70, 120, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'casino': {
      // Golden art-deco pillars & giant roulette wheel motif
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(480, 175, 110, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + time * 0.4;
        ctx.beginPath();
        ctx.moveTo(480, 175);
        ctx.lineTo(480 + Math.cos(a) * 110, 175 + Math.sin(a) * 110);
        ctx.stroke();
      }
      ctx.fillStyle = '#78350F';
      ctx.fillRect(110, 20, 44, FLOOR_TOP - 20);
      ctx.fillRect(806, 20, 44, FLOOR_TOP - 20);
      break;
    }

    case 'manor': {
      // Gothic mansion stained glass & grand staircase silhouette
      ctx.fillStyle = '#1E1B4B';
      ctx.beginPath();
      ctx.roundRect(380, 36, 200, 220, [100, 100, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 4;
      ctx.stroke();
      // Candelabra flames
      for (const cx of [180, 780]) {
        ctx.fillStyle = '#71717A';
        ctx.fillRect(cx - 6, 150, 12, 160);
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(cx, 142 + Math.sin(time * 8 + cx) * 2, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'cathedral': {
      // Final Arena: Shattered Gothic Cathedral & Giant Eclipse Moon
      const moonColor = isFinale ? '#FACC15' : '#DC2626';
      ctx.fillStyle = 'rgba(220, 38, 38, 0.2)';
      ctx.beginPath();
      ctx.arc(480, 120, 130, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(480, 120, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09050F';
      ctx.beginPath();
      ctx.arc(480 + Math.sin(time * 0.5) * 4, 120, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = moonColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(480, 120, 70, 0, Math.PI * 2);
      ctx.stroke();

      // Gothic pillars
      ctx.fillStyle = '#181020';
      for (const px of [60, 220, 700, 860]) {
        ctx.fillRect(px, 0, 38, FLOOR_TOP);
      }
      break;
    }
  }

  // Horizon divider
  ctx.fillStyle = level.accentColor;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(0, FLOOR_TOP - 3, CANVAS_WIDTH, 3);
  ctx.globalAlpha = 1;

  // Floor surface with perspective grid lines
  const floorGrad = ctx.createLinearGradient(0, FLOOR_TOP, 0, CANVAS_HEIGHT);
  floorGrad.addColorStop(0, level.floorColor);
  floorGrad.addColorStop(1, '#07090F');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, FLOOR_TOP, CANVAS_WIDTH, CANVAS_HEIGHT - FLOOR_TOP);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let y = FLOOR_TOP + 28; y < CANVAS_HEIGHT; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_WIDTH, y);
    ctx.stroke();
  }
  for (let i = -4; i <= 12; i++) {
    const topX = i * 90;
    const botX = 480 + (topX - 480) * 1.65;
    ctx.beginPath();
    ctx.moveTo(topX, FLOOR_TOP);
    ctx.lineTo(botX, CANVAS_HEIGHT);
    ctx.stroke();
  }
}

function drawDanceFloorElements(
  ctx: CanvasRenderingContext2D,
  scene: RenderScenePayload
) {
  const { dance, time } = scene;
  if (!dance.active) return;

  // Level 2 & Level 7: Illuminated floor tiles
  if (
    dance.mechanic === 'MOONWALK_STATIC' ||
    dance.mechanic === 'FLOOR_TILES'
  ) {
    for (const tile of dance.tiles) {
      ctx.save();
      const pulse = 0.7 + 0.3 * Math.sin(time * 8);
      ctx.fillStyle = tile.stepped
        ? 'rgba(16, 185, 129, 0.55)'
        : tile.lit
          ? `rgba(250, 204, 21, ${0.45 * pulse})`
          : 'rgba(255, 255, 255, 0.08)';
      ctx.strokeStyle = tile.stepped
        ? '#10B981'
        : tile.lit
          ? '#FACC15'
          : 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(tile.x - 36, tile.y - 18, 72, 36, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Level 5: Moving golden theater spotlight cone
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

  // Level 6: Casino Mirror Ricochet Target
  if (dance.mechanic === 'HAT_RICOCHET') {
    ctx.save();
    const glow = 0.65 + 0.35 * Math.sin(time * 7);
    ctx.translate(dance.mirrorX, dance.mirrorY - 38);
    ctx.fillStyle = `rgba(250, 204, 21, ${0.25 * glow})`;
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
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ESPEJO', 0, 48);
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

  // Invulnerability flicker
  if (p.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0 && p.action !== 'LEAN') {
    ctx.globalAlpha = 0.55;
  }

  // Dynamic spotlight floor pool beneath MJ
  const poolGrad = ctx.createRadialGradient(0, 2, 4, 0, 2, 34);
  poolGrad.addColorStop(0, 'rgba(250, 204, 21, 0.25)');
  poolGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.ellipse(0, 3, 36, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Floor shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 25, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Moonwalk floor sparkle ring
  if (p.action === 'MOONWALK') {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 2, 36, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Spin cyclone motion blur rings
  if (p.action === 'SPIN') {
    for (let r = 0; r < 2; r++) {
      ctx.strokeStyle = r === 0 ? '#FACC15' : '#F8FAFC';
      ctx.lineWidth = r === 0 ? 3.5 : 2;
      ctx.beginPath();
      ctx.ellipse(0, -38 - r * 18, 52 - r * 8, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Flip based on facing direction
  ctx.scale(p.facing, 1);

  // Apply 45° Anti-Gravity Lean rotation from ankles
  if (p.leanAngle > 0.02) {
    ctx.rotate(p.leanAngle);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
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

  // Back arm silhouette for depth
  ctx.save();
  ctx.translate(-8, -68 - bob);
  ctx.rotate(p.action === 'POSE' ? -2.2 : -0.25);
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.roundRect(-4, 0, 9, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 27, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Back leg (shaded white pinstripe trouser + white sock + black/white spats)
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.roundRect(-10 - legSwing * 0.4, -36 - bob * 0.3, 11, 31, 3);
  ctx.fill();
  // White sock glint
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-9 - legSwing * 0.4, -9, 9, 4);
  // Spats loafer
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(-11 - legSwing * 0.4, -6, 17, 6.5, 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-9 - legSwing * 0.4, -6, 7, 2.5);

  // Front leg
  if (p.action === 'KICK') {
    ctx.save();
    ctx.translate(4, -34);
    ctx.rotate(-1.05);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(-5, 0, 12, 34, 3);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-4, 31, 10, 4);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-6, 34, 17, 7, 2);
    ctx.fill();
    // Kick impact arc
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 22, 22, 0.4, 1.4);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(-1 + legSwing * 0.4, -36 - bob * 0.3, 11.5, 31, 3);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0 + legSwing * 0.4, -9, 10, 4);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-1 + legSwing * 0.4, -6, 18, 6.5, 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0 + legSwing * 0.4, -6, 8, 2.5);
  }

  // Flowing tail of white Smooth Criminal jacket
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(-15, -42 - bob);
  ctx.lineTo(-21, -24 - bob * 0.6);
  ctx.lineTo(-8, -28 - bob * 0.6);
  ctx.closePath();
  ctx.fill();

  // Torso: Tailored White Double-Breasted Pinstripe Jacket
  const suitGrad = ctx.createLinearGradient(-15, -74 - bob, 15, -30 - bob);
  suitGrad.addColorStop(0, '#FFFFFF');
  suitGrad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = suitGrad;
  ctx.beginPath();
  ctx.roundRect(-15, -75 - bob, 30, 45, 5);
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Pinstripe details
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.28)';
  ctx.lineWidth = 1;
  for (let px = -10; px <= 10; px += 5) {
    ctx.beginPath();
    ctx.moveTo(px, -73 - bob);
    ctx.lineTo(px, -32 - bob);
    ctx.stroke();
  }

  // Blue Dress Shirt V-Neck, Crisp Lapels & Knotted White Tie
  ctx.fillStyle = '#1D4ED8';
  ctx.beginPath();
  ctx.moveTo(-6, -75 - bob);
  ctx.lineTo(9, -75 - bob);
  ctx.lineTo(3, -53 - bob);
  ctx.closePath();
  ctx.fill();

  // Jacket Lapels
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(-8, -75 - bob);
  ctx.lineTo(-2, -55 - bob);
  ctx.lineTo(-10, -56 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, -75 - bob);
  ctx.lineTo(5, -55 - bob);
  ctx.lineTo(12, -56 - bob);
  ctx.closePath();
  ctx.fill();

  // White Tie & Blue Pocket Square
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, -74 - bob);
  ctx.lineTo(4, -74 - bob);
  ctx.lineTo(4.5, -55 - bob);
  ctx.lineTo(2, -51 - bob);
  ctx.lineTo(-0.5, -55 - bob);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(6, -63 - bob, 5, 3);

  // Double-breasted buttons
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-4, -46 - bob, 2.5, 2.5);
  ctx.fillRect(4, -46 - bob, 2.5, 2.5);
  ctx.fillRect(-4, -39 - bob, 2.5, 2.5);
  ctx.fillRect(4, -39 - bob, 2.5, 2.5);

  // Head & sculpted jawline
  ctx.fillStyle = '#D99B72';
  ctx.beginPath();
  ctx.arc(1, -86 - bob, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Nose & sharp brow shadow
  ctx.fillStyle = '#B87A54';
  ctx.beginPath();
  ctx.moveTo(11, -87 - bob);
  ctx.lineTo(14, -84 - bob);
  ctx.lineTo(11, -83 - bob);
  ctx.closePath();
  ctx.fill();

  // Iconic dark curly hair locks framing neck and temple
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(-5, -86 - bob, 9, Math.PI * 0.45, Math.PI * 1.55);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-10, -79 - bob, 4, 0, Math.PI * 2);
  ctx.arc(-7, -76 - bob, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Dramatic dark shadow across eyes under fedora brim
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(1, -90 - bob, 10, 4.5);

  // Attacking / Action Front Arm + Blue Armband + White Taped Fingers
  ctx.save();
  ctx.translate(4, -68 - bob);
  if (p.action === 'PUNCH') {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(0, -5, 32, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(8, -5, 6, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(34, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Speed lines
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(38, -6);
    ctx.lineTo(50, -3);
    ctx.moveTo(38, 6);
    ctx.lineTo(50, 3);
    ctx.stroke();
  } else if (p.action === 'POSE') {
    ctx.rotate(-1.15);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 30, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(7, -4.5, 6, 9);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(31, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.action === 'HAT_THROW') {
    ctx.rotate(-0.35);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 28, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(7, -4.5, 6, 9);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(29, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.rotate(0.32);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(0, -4.5, 22, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(6, -4.5, 5, 9);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(23, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Iconic Tilted White Fedora (only shown when MJ is wearing it!)
  if (p.hasHat) {
    ctx.save();
    ctx.translate(2, -95 - bob);
    ctx.rotate(-0.2);
    // Crown with pinched top shading
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-10, -15);
    ctx.quadraticCurveTo(0, -12, 10, -15);
    ctx.lineTo(14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Black silk hatband
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-13, -4.5, 26, 4.5);
    // Crisp white brim
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(2, 0, 23, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawFlyingFedora(ctx: CanvasRenderingContext2D, hat: HatProjectile) {
  ctx.save();
  ctx.translate(hat.x, hat.y);
  ctx.fillStyle = hat.ricochetBoosted
    ? 'rgba(250, 204, 21, 0.4)'
    : 'rgba(248, 250, 252, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 10, 0, 0, Math.PI * 2);
  ctx.fill();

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

  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 4, e.variant === 'brute' ? 27 : 22, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (e.state === 'STUNNED') {
    ctx.fillStyle = '#FACC15';
    for (let s = 0; s < 3; s++) {
      const a = time * 5 + (s * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 18, -108 + Math.sin(a) * 5, 3.5, 0, Math.PI * 2);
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
    // Detailed Zombie: eerie green rim aura, tattered suit, crooked ribs, glowing eyes & claws
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-10, -35, 8.5, 35, 2);
    ctx.roundRect(2, -35, 8.5, 35, 2);
    ctx.fill();

    // Tattered crypt suit
    const zSuit = ctx.createLinearGradient(-14, -72, 14, -34);
    zSuit.addColorStop(0, e.variant === 'brute' ? '#365314' : '#334155');
    zSuit.addColorStop(1, '#1E293B');
    ctx.fillStyle = zSuit;
    ctx.beginPath();
    ctx.roundRect(-14, -72 + shamble * 0.4, 28, 40, 4);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Exposed tattered shirt & stitches
    ctx.fillStyle = '#A3E635';
    ctx.beginPath();
    ctx.moveTo(-5, -70 + shamble * 0.4);
    ctx.lineTo(6, -70 + shamble * 0.4);
    ctx.lineTo(1, -48 + shamble * 0.4);
    ctx.closePath();
    ctx.fill();

    // Outstretched clawed arms
    ctx.fillStyle = '#65A30D';
    ctx.beginPath();
    ctx.roundRect(7, -66 + shamble, 26, 7.5, 3);
    ctx.roundRect(5, -55 - shamble * 0.5, 23, 6.5, 3);
    ctx.fill();
    // Sharp claws
    ctx.fillStyle = '#ECFCCB';
    ctx.fillRect(31, -66 + shamble, 5, 2);
    ctx.fillRect(31, -61 + shamble, 5, 2);

    // Zombie skull-shaped head
    ctx.fillStyle = '#84CC16';
    ctx.beginPath();
    ctx.arc(1, -83 + shamble * 0.3, 11.5, 0, Math.PI * 2);
    ctx.fill();
    // Sunken shadow & glowing undead eyes
    ctx.fillStyle = '#1A2E05';
    ctx.fillRect(1, -86 + shamble * 0.3, 9, 5);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(4, -85 + shamble * 0.3, 3.5, 3);
    // Scowl mouth
    ctx.fillStyle = '#3F6212';
    ctx.fillRect(2, -78 + shamble * 0.3, 7, 2.5);
  } else {
    // Detailed 1930s Syndicate Gangster: double-breasted trench coat, crimson tie, fedora, shades, tommy gun/baton
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-10, -35, 9, 35, 2);
    ctx.roundRect(2, -35, 9, 35, 2);
    ctx.fill();

    const gCoat = ctx.createLinearGradient(-15, -74, 15, -30);
    gCoat.addColorStop(0, e.variant === 'shooter' ? '#312E81' : '#1E293B');
    gCoat.addColorStop(1, '#090D16');
    ctx.fillStyle = gCoat;
    ctx.beginPath();
    ctx.roundRect(-15, -74 + shamble * 0.3, 30, 44, 5);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Pinstripes & crimson tie
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7, -70 + shamble * 0.3);
    ctx.lineTo(-7, -34 + shamble * 0.3);
    ctx.moveTo(7, -70 + shamble * 0.3);
    ctx.lineTo(7, -34 + shamble * 0.3);
    ctx.stroke();

    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-1, -70 + shamble * 0.3, 4.5, 19);

    // Head & dark sunglasses
    ctx.fillStyle = '#E2A681';
    ctx.beginPath();
    ctx.arc(0, -84 + shamble * 0.3, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.fillRect(1, -87 + shamble * 0.3, 10, 4.5);

    // Dark Gangster Fedora with crimson band
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(-12, -91 + shamble * 0.3);
    ctx.lineTo(-9, -104 + shamble * 0.3);
    ctx.lineTo(9, -104 + shamble * 0.3);
    ctx.lineTo(12, -91 + shamble * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-11, -94 + shamble * 0.3, 22, 3);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(2, -91 + shamble * 0.3, 19, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tommy Gun (drum magazine!) or Steel Baton
    if (e.variant === 'shooter') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(6, -61 + shamble * 0.2, 29, 6);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(18, -53 + shamble * 0.2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.fillRect(2, -57 + shamble * 0.2, 7, 7);
    } else {
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.roundRect(7, -63 + shamble * 0.4, 22, 6, 2);
      ctx.fill();
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(25, -64 + shamble * 0.4, 5, 8);
    }
  }

  ctx.restore();

  if (e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.fillRect(e.x - 19, e.y - 116 * bruteScale, 38, 5);
    ctx.fillStyle = e.kind === 'zombie' ? '#22C55E' : '#EF4444';
    ctx.fillRect(
      e.x - 19,
      e.y - 116 * bruteScale,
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

  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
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
    // EL ASESINO SOMBRÍO: Layered shadow cloak, glowing crimson visor, twin curved katanas
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-16, -78 + bounce);
    ctx.lineTo(16, -78 + bounce);
    ctx.lineTo(24, 0);
    ctx.closePath();
    ctx.fill();

    // Flowing shadow cloak wisps
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.moveTo(-16, -74 + bounce);
    ctx.lineTo(-28, -28 + Math.sin(time * 8) * 6);
    ctx.lineTo(-10, -34);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-13, -48 + bounce, 26, 7);

    // Horned assassin cowl
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(0, -88 + bounce, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(3, -91 + bounce, 6, 3.5);

    // Twin gleaming curved blades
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
    // EL TORO INFERNAL: Massive horned obsidian minotaur-bull beast with shoulder armor & magma veins
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.roundRect(-18, -36, 13, 36, 3);
    ctx.roundRect(5, -36, 13, 36, 3);
    ctx.fill();
    // Cloven hooves
    ctx.fillStyle = '#09090B';
    ctx.fillRect(-19, -6, 15, 6);
    ctx.fillRect(4, -6, 15, 6);

    // Muscular armored torso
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

    // Spiked shoulder pauldron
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

    // Magma chest veins
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-10, -74 + bounce);
    ctx.lineTo(3, -55 + bounce);
    ctx.lineTo(16, -68 + bounce);
    ctx.stroke();

    // Bull head, snout, nose ring & sweeping horns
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
      don_fedora: { coat: '#1E1B4B', accent: '#EAB308', skin: '#E2A681' },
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

    // Flowing boss cape/trench
    ctx.fillStyle = palette.coat;
    ctx.beginPath();
    ctx.roundRect(-19, -82 + bounce, 38, 50, 6);
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.fillRect(-4, -78 + bounce, 8, 24);

    // Boss Head
    ctx.fillStyle = palette.skin;
    ctx.beginPath();
    ctx.arc(0, -94 + bounce, 13.5, 0, Math.PI * 2);
    ctx.fill();

    // Shades / menacing eyes
    ctx.fillStyle = '#020617';
    ctx.fillRect(2, -97 + bounce, 10, 4.5);

    // Boss Fedora / Crown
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
    ctx.fillStyle = p.reflected ? '#FACC15' : '#F87171';
    ctx.fillRect(-10, -2.5, 20, 5);
  } else if (p.kind === 'orb') {
    ctx.fillStyle = p.reflected ? '#FACC15' : '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.strokeStyle = p.reflected ? '#FACC15' : '#EF4444';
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
    ctx.font = '900 22px "Big Shoulders Display", sans-serif';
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
  // Top-center rhythmic beat pulse indicator
  ctx.save();
  const cx = CANVAS_WIDTH / 2;
  const cy = 62;

  // Rhythm Ring
  const ringR = 24 + (1 - dance.beatPhase) * 26;
  ctx.strokeStyle = dance.perfectWindow ? '#FACC15' : accentColor;
  ctx.lineWidth = dance.perfectWindow ? 4 : 2;
  ctx.globalAlpha = dance.perfectWindow ? 0.95 : 0.45;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = dance.perfectWindow ? '#FACC15' : '#1E293B';
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = dance.perfectWindow ? '#0F172A' : '#F8FAFC';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BEAT', cx, cy + 4);

  // Level 3 Thriller Directional Sequence Display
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
      const by = 112;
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

  // Feedback banner
  if (dance.feedbackTimer > 0 && dance.feedbackText) {
    ctx.font = '900 26px "Big Shoulders Display", sans-serif';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 4;
    ctx.strokeText(dance.feedbackText, cx, 150 + Math.sin(time * 20) * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fillText(dance.feedbackText, cx, 150 + Math.sin(time * 20) * 2);
  }
  ctx.restore();
}

function drawFinaleOverlay(
  ctx: CanvasRenderingContext2D,
  finale: FinaleCinematicState,
  time: number
) {
  ctx.save();
  // Dramatic cinematic letterbox bars
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 48);
  ctx.fillRect(0, CANVAS_HEIGHT - 48, CANVAS_WIDTH, 48);

  // Golden climax spotlight on hero
  if (finale.phase !== 'EPILOGUE') {
    const beam = ctx.createLinearGradient(480, 0, 480, CANVAS_HEIGHT);
    beam.addColorStop(0, 'rgba(250, 204, 21, 0.08)');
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

  // Prompt callout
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

  // White/Gold impact flash
  if (finale.flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(254, 240, 138, ${finale.flashAlpha})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
  ctx.restore();
}
