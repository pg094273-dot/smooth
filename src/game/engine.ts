import { arcadeAudio } from './audio';
import { InputSnapshot } from './input';
import { LEVELS } from './levels';
import { CANVAS_HEIGHT, CANVAS_WIDTH, FLOOR_BOTTOM, FLOOR_TOP, RenderScenePayload } from './renderer';
import {
  BossEntity,
  DanceChallengeState,
  DirectionKey,
  EnemyEntity,
  EnemyKind,
  EnemyProjectile,
  FinaleCinematicState,
  FloatingText,
  GameHUDState,
  GameScreenState,
  HatProjectile,
  LevelConfig,
  Particle,
  PlayerEntity,
} from './types';

const HI_SCORE_KEY = 'smooth_criminal_arcade_hiscore';
const UNLOCKED_LVL_KEY = 'smooth_criminal_arcade_unlocked';

export class SmoothCriminalEngine {
  public screen: GameScreenState = 'TITLE_MENU';
  public levelIndex = 0; // 0..7
  public unlockedLevel = 1;
  public score = 0;
  public hiScore = 0;
  public lives = 3;
  public wave = 1;
  public time = 0;
  public cameraShake = 0;
  public stageTimer = 0;

  public player: PlayerEntity;
  public hat: HatProjectile;
  public enemies: EnemyEntity[] = [];
  public bosses: BossEntity[] = [];
  public projectiles: EnemyProjectile[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public dance: DanceChallengeState;
  public finale: FinaleCinematicState | null = null;

  private nextEntityId = 1;
  private beatAccumulator = 0;
  private onHudUpdate: (hud: GameHUDState) => void;
  private hudSyncCounter = 0;

  constructor(onHudUpdate: (hud: GameHUDState) => void) {
    this.onHudUpdate = onHudUpdate;
    try {
      const savedHi = localStorage.getItem(HI_SCORE_KEY);
      if (savedHi) this.hiScore = parseInt(savedHi, 10) || 0;
      const savedLvl = localStorage.getItem(UNLOCKED_LVL_KEY);
      if (savedLvl) this.unlockedLevel = Math.max(1, Math.min(8, parseInt(savedLvl, 10) || 1));
    } catch {
      // ignore storage errors
    }

    this.player = this.createInitialPlayer();
    this.hat = this.createInitialHat();
    this.dance = this.createInitialDanceState('LEAN_DEFLECT');
    this.emitHud();
  }

  private createInitialPlayer(): PlayerEntity {
    return {
      x: 160,
      y: 415,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: 100,
      maxHp: 100,
      groove: 35,
      hasHat: true,
      action: 'IDLE',
      actionTimer: 0,
      comboStep: 0,
      invulnTimer: 0,
      animPhase: 0,
      leanAngle: 0,
    };
  }

  private createInitialHat(): HatProjectile {
    return {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      returning: false,
      rotation: 0,
      ricochetBoosted: false,
      hitIds: new Set<number>(),
    };
  }

  private createInitialDanceState(mechanic: DanceChallengeState['mechanic']): DanceChallengeState {
    return {
      active: false,
      mechanic,
      beatPhase: 0,
      perfectWindow: false,
      progress: 0,
      sequence: ['UP', 'RIGHT', 'DOWN', 'LEFT'],
      sequenceIndex: 0,
      spotlightX: 480,
      spotlightY: 420,
      tiles: [],
      mirrorX: 850,
      mirrorY: 410,
      promptLabel: '',
      feedbackText: '',
      feedbackTimer: 0,
    };
  }

  public getCurrentLevel(): LevelConfig {
    return LEVELS[this.levelIndex] ?? LEVELS[0];
  }

  public startNewGame(startLevelIdx = 0) {
    arcadeAudio.unlock();
    this.score = 0;
    this.lives = 3;
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, startLevelIdx));
    this.loadLevel(this.levelIndex);
  }

  public loadLevel(idx: number) {
    this.levelIndex = idx;
    if (idx + 1 > this.unlockedLevel) {
      this.unlockedLevel = idx + 1;
      try {
        localStorage.setItem(UNLOCKED_LVL_KEY, String(this.unlockedLevel));
      } catch {
        // ignore
      }
    }

    const level = this.getCurrentLevel();
    this.player = this.createInitialPlayer();
    this.hat = this.createInitialHat();
    this.enemies = [];
    this.bosses = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.finale = null;
    this.wave = 1;
    this.dance = this.createInitialDanceState(level.boss.danceMechanic);
    this.screen = 'STAGE_INTRO';
    this.stageTimer = 2.1;

    arcadeAudio.startMusic(level.bpm, false, false, level.themeKey);
    this.emitHud();
  }

  public togglePause() {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      arcadeAudio.stopMusic();
      this.emitHud();
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      const level = this.getCurrentLevel();
      arcadeAudio.startMusic(level.bpm, this.bosses.length > 0, false, level.themeKey);
      this.emitHud();
    }
  }

  public returnToTitle() {
    this.screen = 'TITLE_MENU';
    arcadeAudio.stopMusic();
    this.emitHud();
  }

  public advanceFromStageClear() {
    if (this.levelIndex < LEVELS.length - 1) {
      this.loadLevel(this.levelIndex + 1);
    } else {
      this.screen = 'VICTORY';
      this.emitHud();
    }
  }

  private spawnWave() {
    const level = this.getCurrentLevel();
    this.enemies = [];
    const count = level.enemiesPerWave + this.wave + Math.floor(this.levelIndex * 0.6);
    const personalities: EnemyEntity['personality'][] = [
      'rusher',
      'flanker_top',
      'flanker_bottom',
      'sniper',
    ];

    for (let i = 0; i < count; i++) {
      // Randomized entry vectors (left edge, right edge, or upper ambush drop-in — never neat rows!)
      const spawnRoll = Math.random();
      let x: number;
      let y: number;
      if (spawnRoll < 0.38) {
        x = -35 - Math.random() * 210;
        y = FLOOR_TOP + 22 + Math.random() * (FLOOR_BOTTOM - FLOOR_TOP - 32);
      } else if (spawnRoll < 0.76) {
        x = CANVAS_WIDTH + 35 + Math.random() * 210;
        y = FLOOR_TOP + 22 + Math.random() * (FLOOR_BOTTOM - FLOOR_TOP - 32);
      } else {
        // Ambush from background doorways / shadows at random X
        x = 90 + Math.random() * (CANVAS_WIDTH - 180);
        y = FLOOR_TOP + 12 + Math.random() * 28;
      }

      // Avoid stacking two enemies right on top of each other
      for (let attempts = 0; attempts < 5; attempts++) {
        const tooClose = this.enemies.some(
          (other) => Math.hypot(other.x - x, other.y - y) < 48
        );
        if (!tooClose) break;
        x += (Math.random() - 0.5) * 90;
        y = Math.max(
          FLOOR_TOP + 20,
          Math.min(FLOOR_BOTTOM - 10, y + (Math.random() - 0.5) * 70)
        );
      }

      const kind: EnemyKind =
        level.secondaryEnemy && Math.random() < 0.48
          ? level.secondaryEnemy
          : level.primaryEnemy;

      const variantRoll = Math.random();
      const variant =
        kind === 'gangster' && variantRoll < 0.36
          ? 'shooter'
          : variantRoll > 0.74
            ? 'brute'
            : 'normal';

      const personality =
        variant === 'shooter'
          ? 'sniper'
          : personalities[Math.floor(Math.random() * 3)];

      const baseHp = variant === 'brute' ? 92 : variant === 'shooter' ? 56 : 62;
      const totalHp = baseHp + this.levelIndex * 9;

      this.enemies.push({
        id: this.nextEntityId++,
        kind,
        variant,
        personality,
        x,
        y,
        vx: 0,
        vy: 0,
        facing: x > this.player.x ? -1 : 1,
        hp: totalHp,
        maxHp: totalHp,
        speedMult: 0.92 + Math.random() * 0.42,
        state: 'CHASE',
        stateTimer: 0,
        animPhase: Math.random() * 6,
        attackCooldown: 0.55 + Math.random() * 0.9,
        lungeCooldown: 1.5 + Math.random() * 2.5,
      });
    }
  }

  private spawnBossEncounter() {
    const level = this.getCurrentLevel();
    this.enemies = [];
    this.projectiles = [];
    this.bosses = [];
    this.screen = 'BOSS_CUTSCENE';
    this.stageTimer = 2.0;

    // Primary Boss
    this.bosses.push({
      id: this.nextEntityId++,
      role: 'primary',
      name: level.boss.name,
      title: level.boss.title,
      x: 780,
      y: 415,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: level.boss.maxHp,
      maxHp: level.boss.maxHp,
      shielded: true,
      stunTimer: 0,
      hurtTimer: 0,
      attackTimer: 1.4,
      attackPhase: 'IDLE',
      animPhase: 0,
      teleportAlpha: 1,
    });

    // Level 8: Dual Monsters! El Toro Infernal + El Asesino Sombrío!
    if (level.id === 8 && level.boss.secondBossName) {
      this.bosses.push({
        id: this.nextEntityId++,
        role: 'assassin',
        name: level.boss.secondBossName,
        title: level.boss.secondBossTitle ?? 'Filo de la Oscuridad',
        x: 840,
        y: 360,
        vx: 0,
        vy: 0,
        facing: -1,
        hp: 420,
        maxHp: 420,
        shielded: true,
        stunTimer: 0,
        hurtTimer: 0,
        attackTimer: 2.0,
        attackPhase: 'IDLE',
        animPhase: 0,
        teleportAlpha: 1,
      });
    }

    this.setupDanceChallenge(level);
    arcadeAudio.startMusic(level.bpm + 6, true, false, level.themeKey);
    this.emitHud();
  }

  private setupDanceChallenge(level: LevelConfig) {
    this.dance = this.createInitialDanceState(level.boss.danceMechanic);
    this.dance.active = true;

    if (level.boss.danceMechanic === 'MOONWALK_STATIC') {
      this.dance.tiles = [
        { x: 240, y: 400, lit: true, stepped: false },
        { x: 380, y: 430, lit: true, stepped: false },
        { x: 520, y: 400, lit: true, stepped: false },
        { x: 660, y: 435, lit: true, stepped: false },
      ];
    } else if (level.boss.danceMechanic === 'FLOOR_TILES') {
      this.dance.tiles = [
        { x: 200, y: 380, lit: true, stepped: false },
        { x: 340, y: 460, lit: true, stepped: false },
        { x: 480, y: 380, lit: true, stepped: false },
        { x: 620, y: 460, lit: true, stepped: false },
        { x: 760, y: 390, lit: true, stepped: false },
      ];
    } else if (level.boss.danceMechanic === 'THRILLER_SEQUENCE') {
      this.dance.sequence = this.randomSequence();
      this.dance.sequenceIndex = 0;
    }
  }

  private randomSequence(): DirectionKey[] {
    const dirs: DirectionKey[] = ['UP', 'RIGHT', 'DOWN', 'LEFT'];
    return Array.from({ length: 4 }, () => dirs[Math.floor(Math.random() * dirs.length)]);
  }

  public update(dt: number, input: InputSnapshot) {
    const clampedDt = Math.min(0.05, dt);
    this.time += clampedDt;
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - clampedDt * 28);
    }

    if (input.pausePressed) {
      if (this.screen === 'PLAYING' || this.screen === 'PAUSED') {
        this.togglePause();
        return;
      }
    }

    if (this.screen === 'TITLE_MENU' || this.screen === 'PAUSED' || this.screen === 'GAME_OVER' || this.screen === 'VICTORY' || this.screen === 'STAGE_CLEAR') {
      return;
    }

    if (this.screen === 'STAGE_INTRO') {
      this.stageTimer -= clampedDt;
      if (this.stageTimer <= 0) {
        this.screen = 'PLAYING';
        this.spawnWave();
        this.emitHud();
      }
      return;
    }

    if (this.screen === 'BOSS_CUTSCENE') {
      this.stageTimer -= clampedDt;
      if (this.stageTimer <= 0) {
        this.screen = 'PLAYING';
        this.emitHud();
      }
      return;
    }

    if (this.screen === 'FINALE_CINEMATIC') {
      this.updateFinaleCinematic(clampedDt, input);
      this.updateParticles(clampedDt);
      this.updateFloatingTexts(clampedDt);
      this.hudSyncCounter++;
      if (this.hudSyncCounter % 3 === 0) this.emitHud();
      return;
    }

    // Active PLAYING loop
    const level = this.getCurrentLevel();
    this.updateBeatClock(clampedDt, level.bpm);
    this.updatePlayer(clampedDt, input);
    this.updateHat(clampedDt);
    this.updateEnemies(clampedDt);
    this.updateBosses(clampedDt, level);
    this.updateProjectiles(clampedDt);
    this.updateDanceMechanic(clampedDt, input, level);
    this.updateParticles(clampedDt);
    this.updateFloatingTexts(clampedDt);
    this.checkWaveOrStageProgression(level);

    this.hudSyncCounter++;
    if (this.hudSyncCounter % 3 === 0) {
      this.emitHud();
    }
  }

  private updateBeatClock(dt: number, bpm: number) {
    const beatDur = 60 / bpm;
    this.beatAccumulator = (this.beatAccumulator + dt) % beatDur;
    this.dance.beatPhase = this.beatAccumulator / beatDur;
    this.dance.perfectWindow = this.dance.beatPhase < 0.22 || this.dance.beatPhase > 0.78;
    if (this.dance.feedbackTimer > 0) {
      this.dance.feedbackTimer -= dt;
    }
  }

  private updatePlayer(dt: number, input: InputSnapshot) {
    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.actionTimer > 0) {
      p.actionTimer -= dt;
      if (p.actionTimer <= 0) {
        p.action = 'IDLE';
      }
    }

    const moveSpeed = 240;
    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (dx !== 0 && dy !== 0) {
      dx *= 0.7071;
      dy *= 0.7071;
    }

    // Smooth Criminal 45° Lean & Moonwalk Dodge
    if (input.lean && p.action !== 'PUNCH' && p.action !== 'KICK' && p.action !== 'SPIN') {
      if (input.leanPressed) {
        arcadeAudio.playLean();
      }
      // If moving backward relative to facing direction, perform iconic Moonwalk!
      if (dx !== 0 && Math.sign(dx) !== p.facing) {
        p.action = 'MOONWALK';
        p.leanAngle = Math.max(0, p.leanAngle - dt * 6);
        p.x += dx * moveSpeed * 1.15 * dt;
        p.y += dy * moveSpeed * 0.75 * dt;
        p.animPhase += dt * 4.5;
        if (Math.random() < 0.45) {
          this.spawnParticle(p.x, p.y, -dx * 35, -15, '#FACC15', 'spark', 3.5, 0.35);
        }
      } else {
        p.action = 'LEAN';
        p.leanAngle = Math.min(0.78, p.leanAngle + dt * 8); // 45 deg lean!
      }
      p.actionTimer = 0.08;
    } else {
      p.leanAngle = Math.max(0, p.leanAngle - dt * 9);
    }

    // Standard Attacks
    if (input.attackPressed && p.action !== 'HURT') {
      p.comboStep = (p.comboStep + 1) % 2;
      p.action = p.comboStep === 0 ? 'PUNCH' : 'KICK';
      p.actionTimer = 0.22;
      arcadeAudio.playHit();
      this.performMeleeHit(p.action === 'KICK' ? 28 : 20, 74);
    }

    // Fedora Hat Throw!
    if (input.hatPressed && p.hasHat && !this.hat.active) {
      p.hasHat = false;
      p.action = 'HAT_THROW';
      p.actionTimer = 0.24;
      this.hat = {
        active: true,
        x: p.x + p.facing * 26,
        y: p.y - 68,
        vx: p.facing * 560,
        vy: 0,
        returning: false,
        rotation: 0,
        ricochetBoosted: false,
        hitIds: new Set<number>(),
      };
      arcadeAudio.playHatThrow();
    }

    // Spin Cyclone / Smooth Special
    if (input.dancePressed && p.action !== 'HURT') {
      if (p.groove >= 100) {
        p.groove = 0;
        p.action = 'SPIN';
        p.actionTimer = 0.55;
        p.invulnTimer = 0.65;
        this.cameraShake = 12;
        arcadeAudio.playDanceSpecial();
        this.spawnParticle(p.x, p.y - 20, 0, 0, '#FACC15', 'ring', 75, 0.5);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          this.spawnParticle(p.x, p.y - 40, Math.cos(a) * 200, Math.sin(a) * 120, '#FDE047', 'note', 18, 0.7);
        }
        this.addFloatingText(p.x, p.y - 115, '¡SMOOTH SUPER!', '#FACC15');
        this.performAreaDanceBlast(240, 52);
      } else {
        p.action = 'SPIN';
        p.actionTimer = 0.28;
        arcadeAudio.playSpinWhoosh();
        this.performMeleeHit(24, 88, true);
      }
    }

    // Movement when not locked in attack/lean
    if (p.action === 'IDLE' || p.action === 'WALK') {
      if (dx !== 0 || dy !== 0) {
        p.action = 'WALK';
        p.x += dx * moveSpeed * dt;
        p.y += dy * moveSpeed * 0.78 * dt;
        if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
        p.animPhase += dt * 4.5;
      } else {
        p.action = 'IDLE';
      }
    }

    // Clamp to playable floor
    p.x = Math.max(42, Math.min(CANVAS_WIDTH - 42, p.x));
    p.y = Math.max(FLOOR_TOP + 18, Math.min(FLOOR_BOTTOM, p.y));
  }

  private performMeleeHit(damage: number, range: number, radial = false) {
    const p = this.player;
    let hitSomething = false;

    for (const e of this.enemies) {
      if (e.state === 'DEAD') continue;
      const dx = e.x - p.x;
      const dy = Math.abs(e.y - p.y);
      const inFront = radial || Math.sign(dx || p.facing) === p.facing;
      if (inFront && Math.abs(dx) <= range && dy <= 42) {
        this.damageEnemy(e, damage, p.facing);
        hitSomething = true;
      }
    }

    for (const b of this.bosses) {
      if (b.hp <= 0) continue;
      const dx = b.x - p.x;
      const dy = Math.abs(b.y - p.y);
      const inFront = radial || Math.sign(dx || p.facing) === p.facing;
      if (inFront && Math.abs(dx) <= range + 22 && dy <= 52) {
        this.damageBoss(b, damage, false);
        hitSomething = true;
      }
    }

    if (hitSomething) {
      p.groove = Math.min(100, p.groove + 12);
      this.cameraShake = Math.max(this.cameraShake, 4);
    }
  }

  private performAreaDanceBlast(radius: number, damage: number) {
    for (const e of this.enemies) {
      if (e.state === 'DEAD') continue;
      if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= radius) {
        this.damageEnemy(e, damage, Math.sign(e.x - this.player.x) || 1);
        e.state = 'STUNNED';
        e.stateTimer = 2.5;
      }
    }
    for (const b of this.bosses) {
      if (b.hp <= 0) continue;
      if (Math.hypot(b.x - this.player.x, b.y - this.player.y) <= radius + 40) {
        this.damageBoss(b, damage, true);
      }
    }
  }

  private updateHat(dt: number) {
    if (!this.hat.active) return;
    const h = this.hat;
    h.rotation += dt * 22;

    if (!h.returning) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;

      // Level 6 Casino Mirror Ricochet check
      if (this.dance.active && this.dance.mechanic === 'HAT_RICOCHET' && !h.ricochetBoosted) {
        if (Math.hypot(h.x - this.dance.mirrorX, h.y - (this.dance.mirrorY - 38)) < 54) {
          h.ricochetBoosted = true;
          h.hitIds.clear();
          const targetBoss = this.bosses[0];
          if (targetBoss) {
            const angle = Math.atan2(targetBoss.y - 55 - h.y, targetBoss.x - h.x);
            h.vx = Math.cos(angle) * 650;
            h.vy = Math.sin(angle) * 650;
          } else {
            h.returning = true;
          }
          arcadeAudio.playPerfectBeat();
          this.addFloatingText(h.x, h.y - 30, '¡REBOTE DORADO!', '#FACC15');
        }
      }

      if (
        Math.abs(h.x - this.player.x) > 440 ||
        h.x < 16 ||
        h.x > CANVAS_WIDTH - 16
      ) {
        h.returning = true;
        h.hitIds.clear();
      }
    } else {
      const tx = this.player.x;
      const ty = this.player.y - 68;
      const angle = Math.atan2(ty - h.y, tx - h.x);
      h.x += Math.cos(angle) * 620 * dt;
      h.y += Math.sin(angle) * 620 * dt;
      if (Math.hypot(tx - h.x, ty - h.y) < 28) {
        h.active = false;
        this.player.hasHat = true;
        return;
      }
    }

    // Hat collision with enemies
    for (const e of this.enemies) {
      if (e.state === 'DEAD' || h.hitIds.has(e.id)) continue;
      if (Math.abs(h.x - e.x) < 34 && Math.abs(h.y - (e.y - 52)) < 48) {
        h.hitIds.add(e.id);
        arcadeAudio.playHatHit();
        this.damageEnemy(e, 26, Math.sign(h.vx) || 1);
        this.player.groove = Math.min(100, this.player.groove + 8);
      }
    }

    // Hat collision with bosses
    for (const b of this.bosses) {
      if (b.hp <= 0 || h.hitIds.has(b.id)) continue;
      if (Math.abs(h.x - b.x) < 46 && Math.abs(h.y - (b.y - 60)) < 68) {
        h.hitIds.add(b.id);
        arcadeAudio.playHatHit();

        // Level 6 Hat Ricochet Shield Break!
        if (h.ricochetBoosted && this.dance.mechanic === 'HAT_RICOCHET') {
          this.breakBossShield(b, '¡IMPACTO POR LA ESPALDA!');
          this.damageBoss(b, 55, true);
          h.returning = true;
        } else if (b.role === 'assassin' && b.shielded) {
          // Level 8: Hat Throw reveals El Asesino Sombrío!
          this.breakBossShield(b, '¡SOMBRA REVELADA!');
          this.damageBoss(b, 42, true);
          h.returning = true;
        } else {
          this.damageBoss(b, 22, false);
        }
      }
    }
  }

  private damageEnemy(e: EnemyEntity, dmg: number, dir: number) {
    e.hp -= dmg;
    e.x += dir * 16;
    e.state = 'HURT';
    e.stateTimer = 0.18;
    this.spawnParticle(e.x, e.y - 50, dir * 80, -40, '#FACC15', 'spark', 4, 0.3);
    this.addFloatingText(e.x, e.y - 95, `-${dmg}`, '#F8FAFC');

    if (e.hp <= 0) {
      e.state = 'DEAD';
      this.addScore(e.kind === 'gangster' ? 150 : 120);
      for (let i = 0; i < 6; i++) {
        this.spawnParticle(
          e.x,
          e.y - 45,
          (Math.random() - 0.5) * 180,
          (Math.random() - 0.5) * 140,
          e.kind === 'zombie' ? '#22C55E' : '#FACC15',
          'spark',
          4.5,
          0.45
        );
      }
    }
  }

  private damageBoss(b: BossEntity, baseDmg: number, bypassShield: boolean) {
    const stunned = b.stunTimer > 0;
    const mult = stunned ? 1.85 : b.shielded && !bypassShield ? 0.3 : 1.0;
    const dmg = Math.max(4, Math.round(baseDmg * mult));
    b.hp = Math.max(0, b.hp - dmg);
    b.hurtTimer = 0.15;

    const color = stunned ? '#FACC15' : b.shielded && !bypassShield ? '#94A3B8' : '#F87171';
    this.addFloatingText(
      b.x,
      b.y - 128,
      b.shielded && !bypassShield && !stunned ? `-${dmg} (ESCUDO)` : `-${dmg}!`,
      color
    );
    this.spawnParticle(b.x, b.y - 60, (Math.random() - 0.5) * 120, -60, color, 'spark', 5, 0.35);
    this.addScore(dmg * 3);

    // Level 8 Dual Bosses -> Trigger High-Impact Musical Finale!
    if (this.levelIndex === 7) {
      const aliveSum = this.bosses.reduce((acc, boss) => acc + boss.hp, 0);
      const maxSum = this.bosses.reduce((acc, boss) => acc + boss.maxHp, 0);
      if (aliveSum <= maxSum * 0.14 || this.bosses.every((boss) => boss.hp <= 35)) {
        this.triggerMusicalFinale();
      }
    }
  }

  private breakBossShield(b: BossEntity, bannerText: string) {
    b.shielded = false;
    b.stunTimer = 4.6;
    b.attackPhase = 'IDLE';
    this.cameraShake = 9;
    arcadeAudio.playPerfectBeat();
    this.dance.feedbackText = bannerText;
    this.dance.feedbackTimer = 1.6;
    this.spawnParticle(b.x, b.y - 40, 0, 0, '#FACC15', 'ring', 65, 0.45);
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    const lvlScale = 1 + this.levelIndex * 0.045;

    for (const e of this.enemies) {
      if (e.state === 'DEAD') continue;
      e.animPhase += dt * (e.kind === 'zombie' ? 3.0 : 4.4) * e.speedMult;

      if (e.stateTimer > 0) {
        e.stateTimer -= dt;
        if (e.state === 'ATTACK') {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (Math.hypot(e.x - p.x, e.y - p.y) < 46 && e.attackCooldown <= 0) {
            e.attackCooldown = 0.95;
            this.damagePlayer(e.variant === 'brute' ? 16 : 11);
          }
        }
        if (e.stateTimer <= 0 && (e.state === 'HURT' || e.state === 'STUNNED' || e.state === 'ATTACK')) {
          e.vx = 0;
          e.vy = 0;
          e.state = 'CHASE';
        }
        continue;
      }

      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.lungeCooldown > 0) e.lungeCooldown -= dt;

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      e.facing = dx >= 0 ? 1 : -1;

      if (e.variant === 'shooter' && dist < 500) {
        // Gangster Shooter: strafes vertically to line up shots and fires brisk bursts
        if (Math.abs(dy) < 28 && dist > 120) {
          if (e.attackCooldown <= 0) {
            e.attackCooldown = Math.max(1.25, 1.95 - this.levelIndex * 0.08);
            arcadeAudio.playGunshot();
            this.projectiles.push({
              id: this.nextEntityId++,
              x: e.x + e.facing * 28,
              y: e.y - 56,
              vx: e.facing * (340 + this.levelIndex * 14),
              vy: (Math.random() - 0.5) * 35,
              kind: 'bullet',
              reflected: false,
              radius: 8,
            });
          } else if (dist < 190) {
            e.x -= e.facing * 105 * e.speedMult * dt;
          }
        } else {
          const targetY = p.y + (Math.random() < 0.02 ? (Math.random() - 0.5) * 40 : 0);
          e.y += Math.sign(targetY - e.y) * 115 * e.speedMult * dt;
          if (dist > 360) e.x += e.facing * 95 * e.speedMult * dt;
        }
      } else {
        // Flanking offsets so enemies surround MJ instead of lining up in a row!
        let targetOffsetX = 0;
        let targetOffsetY = 0;
        if (dist > 105) {
          if (e.personality === 'flanker_top') {
            targetOffsetX = -e.facing * 45;
            targetOffsetY = -58;
          } else if (e.personality === 'flanker_bottom') {
            targetOffsetX = -e.facing * 45;
            targetOffsetY = 58;
          }
        }

        const tx = p.x + targetOffsetX - e.x;
        const ty = p.y + targetOffsetY - e.y;
        const tDist = Math.hypot(tx, ty);

        // Zombie / Mobster sudden aggressive lunge when mid-range!
        if (dist > 95 && dist < 210 && Math.abs(dy) < 38 && e.lungeCooldown <= 0) {
          e.lungeCooldown = 2.6 + Math.random() * 1.8;
          e.state = 'ATTACK';
          e.stateTimer = 0.28;
          const angle = Math.atan2(dy, dx);
          e.vx = Math.cos(angle) * 290 * lvlScale;
          e.vy = Math.sin(angle) * 200 * lvlScale;
        } else if (dist > 56 || Math.abs(dy) > 24) {
          const baseSpeed = e.kind === 'zombie' ? 105 : 138;
          const speed = baseSpeed * e.speedMult * lvlScale;
          if (tDist > 1) {
            e.x += (tx / tDist) * speed * dt;
            e.y += (ty / tDist) * speed * 0.85 * dt;
          }
        } else if (e.attackCooldown <= 0) {
          e.attackCooldown = Math.max(0.85, 1.25 - this.levelIndex * 0.04);
          this.damagePlayer(e.variant === 'brute' ? 16 : 11);
        }
      }

      e.y = Math.max(FLOOR_TOP + 18, Math.min(FLOOR_BOTTOM, e.y));
    }
  }

  private updateBosses(dt: number, level: LevelConfig) {
    const p = this.player;
    for (const b of this.bosses) {
      if (b.hp <= 0) continue;
      if (b.hurtTimer > 0) b.hurtTimer -= dt;
      if (b.stunTimer > 0) {
        b.stunTimer -= dt;
        if (b.stunTimer <= 0) {
          b.shielded = true;
        }
        continue;
      }

      const dx = p.x - b.x;
      const dy = p.y - b.y;
      b.facing = dx >= 0 ? 1 : -1;

      if (b.attackPhase === 'IDLE') {
        const speed = b.role === 'assassin' ? 170 : 118;
        if (Math.hypot(dx, dy) > 130) {
          b.x += Math.sign(dx) * speed * dt;
          b.y += Math.sign(dy) * speed * 0.78 * dt;
        }
        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          b.attackPhase = 'TELEGRAPH';
          b.attackTimer = 0.62;
        }
      } else if (b.attackPhase === 'TELEGRAPH') {
        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          b.attackPhase = 'EXECUTING';
          b.attackTimer = 0.56;
          this.executeBossAttack(b, level);
        }
      } else if (b.attackPhase === 'EXECUTING') {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (Math.abs(b.vx) > 200 && Math.hypot(b.x - p.x, b.y - p.y) < 60) {
          if (p.action === 'LEAN') {
            this.breakBossShield(b, '¡ESQUIVA 45° PERFECTA!');
            b.vx = 0;
            b.vy = 0;
          } else {
            this.damagePlayer(18);
          }
        }
        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          b.vx = 0;
          b.vy = 0;
          b.attackPhase = 'RECOVER';
          b.attackTimer = 0.72;
        }
      } else {
        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          b.attackPhase = 'IDLE';
          b.attackTimer = 1.15;
        }
      }

      b.x = Math.max(70, Math.min(CANVAS_WIDTH - 70, b.x));
      b.y = Math.max(FLOOR_TOP + 22, Math.min(FLOOR_BOTTOM, b.y));
    }
  }

  private executeBossAttack(b: BossEntity, level: LevelConfig) {
    const p = this.player;
    const angle = Math.atan2(p.y - b.y, p.x - b.x);

    if (b.role === 'assassin') {
      // El Asesino Sombrío teleports behind/near player and slashes
      b.teleportAlpha = 0.35;
      setTimeout(() => {
        b.teleportAlpha = 1;
      }, 220);
      b.vx = Math.cos(angle) * 420;
      b.vy = Math.sin(angle) * 260;
      this.projectiles.push({
        id: this.nextEntityId++,
        x: b.x + b.facing * 26,
        y: b.y - 54,
        vx: Math.cos(angle) * 340,
        vy: Math.sin(angle) * 340,
        kind: 'slash',
        reflected: false,
        radius: 16,
      });
      return;
    }

    switch (level.boss.kind) {
      case 'don_fedora':
        // Don Fedora fires 3-round tommy-gun burst
        arcadeAudio.playGunshot();
        for (let i = -1; i <= 1; i++) {
          this.projectiles.push({
            id: this.nextEntityId++,
            x: b.x + b.facing * 28,
            y: b.y - 58 + i * 16,
            vx: b.facing * 350,
            vy: i * 35,
            kind: 'bullet',
            reflected: false,
            radius: 9,
          });
        }
        break;
      case 'capo_scarface':
        // Capo Scarface fires twin street bullets + heavy alley tackle
        arcadeAudio.playGunshot();
        for (let i = -1; i <= 1; i += 2) {
          this.projectiles.push({
            id: this.nextEntityId++,
            x: b.x + b.facing * 26,
            y: b.y - 54,
            vx: Math.cos(angle + i * 0.14) * 340,
            vy: Math.sin(angle + i * 0.14) * 340,
            kind: 'bullet',
            reflected: false,
            radius: 9,
          });
        }
        b.vx = Math.cos(angle) * 300;
        b.vy = Math.sin(angle) * 180;
        break;
      case 'lord_zombie':
        // Señor Zombie hurls cursed green/orange necrotic orbs + lunge
        for (let i = -1; i <= 1; i += 2) {
          this.projectiles.push({
            id: this.nextEntityId++,
            x: b.x + b.facing * 20,
            y: b.y - 62,
            vx: Math.cos(angle + i * 0.22) * 250,
            vy: Math.sin(angle + i * 0.22) * 250,
            kind: 'orb',
            reflected: false,
            radius: 13,
          });
        }
        b.vx = Math.cos(angle) * 260;
        b.vy = Math.sin(angle) * 160;
        break;
      case 'rail_baron':
        // Barón del Raíl launches electric rail orbs (reflect with Spin!)
        for (let i = -1; i <= 1; i += 2) {
          this.projectiles.push({
            id: this.nextEntityId++,
            x: b.x,
            y: b.y - 50,
            vx: Math.cos(angle + i * 0.16) * 290,
            vy: Math.sin(angle + i * 0.16) * 290,
            kind: 'orb',
            reflected: false,
            radius: 14,
          });
        }
        break;
      case 'phantom_maestro':
        // Maestro Fantasma sends sweeping opera baton slash waves
        this.projectiles.push({
          id: this.nextEntityId++,
          x: b.x + b.facing * 24,
          y: b.y - 58,
          vx: Math.cos(angle) * 350,
          vy: Math.sin(angle) * 350,
          kind: 'slash',
          reflected: false,
          radius: 18,
        });
        b.vx = Math.cos(angle) * 280;
        b.vy = Math.sin(angle) * 175;
        break;
      case 'queen_viper':
        // Reina Viper throws a 3-way fan of golden razor cards / orbs
        for (let i = -1; i <= 1; i++) {
          this.projectiles.push({
            id: this.nextEntityId++,
            x: b.x + b.facing * 20,
            y: b.y - 60,
            vx: Math.cos(angle + i * 0.24) * 320,
            vy: Math.sin(angle + i * 0.24) * 320,
            kind: 'slash',
            reflected: false,
            radius: 13,
          });
        }
        break;
      case 'count_nosferatu':
        // Conde Nosferatu vanishes into shadow bats and fires dark orbs
        b.teleportAlpha = 0.35;
        setTimeout(() => {
          b.teleportAlpha = 1;
        }, 260);
        for (let i = -1; i <= 1; i += 2) {
          this.projectiles.push({
            id: this.nextEntityId++,
            x: b.x,
            y: b.y - 66,
            vx: Math.cos(angle + i * 0.18) * 310,
            vy: Math.sin(angle + i * 0.18) * 310,
            kind: 'orb',
            reflected: false,
            radius: 13,
          });
        }
        b.vx = Math.cos(angle) * 330;
        b.vy = Math.sin(angle) * 210;
        break;
      case 'el_toro':
      default:
        // El Toro Infernal charges across the cathedral!
        b.vx = Math.cos(angle) * 430;
        b.vy = Math.sin(angle) * 220;
        this.cameraShake = 6;
        break;
    }
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    const kept: EnemyProjectile[] = [];

    for (const proj of this.projectiles) {
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.x < -30 || proj.x > CANVAS_WIDTH + 30 || proj.y < FLOOR_TOP - 80 || proj.y > CANVAS_HEIGHT + 30) {
        continue;
      }

      if (!proj.reflected) {
        const hitPlayer =
          Math.abs(proj.x - p.x) < 28 + proj.radius &&
          Math.abs(proj.y - (p.y - 48)) < 44;

        if (hitPlayer) {
          // 45° Lean deflects bullets in Level 1 & general play!
          if (p.action === 'LEAN' && proj.kind === 'bullet') {
            proj.reflected = true;
            proj.vx = -proj.vx * 1.4;
            proj.vy = -proj.vy;
            arcadeAudio.playPerfectBeat();
            this.addFloatingText(p.x, p.y - 105, '¡DESVÍO 45°!', '#FACC15');
            if (this.dance.mechanic === 'LEAN_DEFLECT') {
              this.dance.progress = Math.min(100, this.dance.progress + 34);
              if (this.dance.progress >= 100 && this.bosses[0]) {
                this.dance.progress = 0;
                this.breakBossShield(this.bosses[0], '¡RITMO 45° PERFECTO!');
              }
            }
            kept.push(proj);
            continue;
          }

          // Spin Cyclone reflects Electric Orbs in Level 4!
          if (p.action === 'SPIN' && proj.kind === 'orb') {
            proj.reflected = true;
            proj.vx = -proj.vx * 1.5;
            proj.vy = -proj.vy;
            arcadeAudio.playPerfectBeat();
            this.addFloatingText(p.x, p.y - 105, '¡GIRO REFLECTOR!', '#FACC15');
            kept.push(proj);
            continue;
          }

          this.damagePlayer(11);
          continue;
        }
      } else {
        // Reflected projectile hits Boss!
        let hitBoss = false;
        for (const b of this.bosses) {
          if (b.hp <= 0) continue;
          if (Math.abs(proj.x - b.x) < 48 && Math.abs(proj.y - (b.y - 54)) < 64) {
            this.breakBossShield(b, '¡CONTRAATAQUE RÍTMICO!');
            this.damageBoss(b, 48, true);
            hitBoss = true;
            break;
          }
        }
        if (hitBoss) continue;
      }

      kept.push(proj);
    }

    this.projectiles = kept;
  }

  private updateDanceMechanic(dt: number, input: InputSnapshot, level: LevelConfig) {
    if (!this.dance.active) return;
    const b = this.bosses[0];
    if (!b || b.hp <= 0) return;

    const mech = level.boss.danceMechanic;

    // 1. Level 1: Lean Deflect also charges on rhythmic 45° Lean near Beat
    if (mech === 'LEAN_DEFLECT' && input.leanPressed && this.dance.perfectWindow && b.shielded) {
      this.dance.progress = Math.min(100, this.dance.progress + 35);
      arcadeAudio.playPerfectBeat();
      this.dance.feedbackText = '¡COMPÁS 45°!';
      this.dance.feedbackTimer = 0.8;
      if (this.dance.progress >= 100) {
        this.dance.progress = 0;
        this.breakBossShield(b, '¡GUARDIA ROTA!');
      }
    }

    // 2. Level 2: Moonwalk across illuminated tiles
    if (mech === 'MOONWALK_STATIC' && this.player.action === 'MOONWALK') {
      for (const tile of this.dance.tiles) {
        if (!tile.stepped && Math.hypot(this.player.x - tile.x, this.player.y - tile.y) < 42) {
          tile.stepped = true;
          arcadeAudio.playPerfectBeat();
          this.dance.progress = (this.dance.tiles.filter((t) => t.stepped).length / this.dance.tiles.length) * 100;
          this.addFloatingText(tile.x, tile.y - 40, '¡ESTÁTICA!', '#38BDF8');
          if (this.dance.tiles.every((t) => t.stepped)) {
            this.breakBossShield(b, '¡DESCARGA MOONWALK!');
            this.damageBoss(b, 45, true);
            this.dance.tiles.forEach((t) => (t.stepped = false));
            this.dance.progress = 0;
          }
        }
      }
    }

    // 3. Level 3: Thriller 4-Direction Choreography
    if (mech === 'THRILLER_SEQUENCE' && b.shielded) {
      let pressedDir: DirectionKey | null = null;
      if (input.upPressed) pressedDir = 'UP';
      else if (input.rightPressed) pressedDir = 'RIGHT';
      else if (input.downPressed) pressedDir = 'DOWN';
      else if (input.leftPressed) pressedDir = 'LEFT';

      if (pressedDir) {
        const expected = this.dance.sequence[this.dance.sequenceIndex];
        if (pressedDir === expected) {
          this.dance.sequenceIndex++;
          arcadeAudio.playHatHit();
          this.dance.progress = (this.dance.sequenceIndex / this.dance.sequence.length) * 100;
          if (this.dance.sequenceIndex >= this.dance.sequence.length) {
            this.breakBossShield(b, '¡COREOGRAFÍA THRILLER!');
            this.damageBoss(b, 50, true);
            this.dance.sequence = this.randomSequence();
            this.dance.sequenceIndex = 0;
            this.dance.progress = 0;
          }
        } else {
          this.dance.sequenceIndex = 0;
          this.dance.progress = 0;
        }
      }
    }

    // 4. Level 4: Spin Reflect (bonus progress when spinning on beat)
    if (mech === 'SPIN_REFLECT' && input.dancePressed && this.dance.perfectWindow && b.shielded) {
      this.dance.progress = Math.min(100, this.dance.progress + 34);
      arcadeAudio.playPerfectBeat();
      if (this.dance.progress >= 100) {
        this.dance.progress = 0;
        this.breakBossShield(b, '¡CICLÓN ELÉCTRICO!');
        this.damageBoss(b, 40, true);
      }
    }

    // 5. Level 5: Spotlight Freeze Pose
    if (mech === 'SPOTLIGHT_FREEZE') {
      this.dance.spotlightX = 480 + Math.sin(this.time * 1.15) * 280;
      this.dance.spotlightY = 415 + Math.cos(this.time * 0.85) * 45;
      const inLight =
        Math.hypot(this.player.x - this.dance.spotlightX, this.player.y - this.dance.spotlightY) < 68;
      if (inLight && input.dancePressed) {
        this.player.action = 'POSE';
        this.player.actionTimer = 0.45;
        this.dance.progress = Math.min(100, this.dance.progress + 50);
        arcadeAudio.playPerfectBeat();
        this.addFloatingText(this.player.x, this.player.y - 115, '¡POSE ESTELAR!', '#FACC15');
        if (this.dance.progress >= 100) {
          this.dance.progress = 0;
          this.breakBossShield(b, '¡FOCO DORADO!');
          this.damageBoss(b, 55, true);
        }
      }
    }

    // 6. Level 6: Casino Mirror moves vertically
    if (mech === 'HAT_RICOCHET') {
      this.dance.mirrorX = 850;
      this.dance.mirrorY = 415 + Math.sin(this.time * 1.4) * 65;
    }

    // 7. Level 7: Billie Jean Illuminated Floor Tiles
    if (mech === 'FLOOR_TILES') {
      for (const tile of this.dance.tiles) {
        if (!tile.stepped && Math.hypot(this.player.x - tile.x, this.player.y - tile.y) < 42) {
          tile.stepped = true;
          arcadeAudio.playPerfectBeat();
          this.dance.progress = (this.dance.tiles.filter((t) => t.stepped).length / this.dance.tiles.length) * 100;
          this.spawnParticle(tile.x, tile.y, 0, -40, '#A855F7', 'note', 18, 0.5);
          if (this.dance.tiles.every((t) => t.stepped)) {
            this.breakBossShield(b, '¡BALDOSAS DE LUZ!');
            this.damageBoss(b, 60, true);
            this.dance.tiles.forEach((t) => (t.stepped = false));
            this.dance.progress = 0;
          }
        }
      }
    }
  }

  private damagePlayer(dmg: number) {
    const p = this.player;
    if (p.invulnTimer > 0 || p.action === 'LEAN') {
      if (p.action === 'LEAN') {
        this.addFloatingText(p.x, p.y - 105, '¡ESQUIVA!', '#FACC15');
      }
      return;
    }
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.85;
    p.action = 'HURT';
    p.actionTimer = 0.25;
    this.cameraShake = 8;
    arcadeAudio.playPlayerHurt();
    this.addFloatingText(p.x, p.y - 98, `-${dmg}`, '#EF4444');

    if (p.hp <= 0) {
      this.lives--;
      if (this.lives > 0) {
        p.hp = p.maxHp;
        p.invulnTimer = 2.0;
        this.addFloatingText(p.x, p.y - 125, '¡OTRA OPORTUNIDAD!', '#FACC15');
      } else {
        this.screen = 'GAME_OVER';
        arcadeAudio.stopMusic();
      }
      this.emitHud();
    }
  }

  private checkWaveOrStageProgression(level: LevelConfig) {
    if (this.bosses.length === 0) {
      const aliveEnemies = this.enemies.some((e) => e.state !== 'DEAD');
      if (!aliveEnemies) {
        if (this.wave < level.wavesCount) {
          this.wave++;
          this.spawnWave();
          this.addFloatingText(CANVAS_WIDTH / 2, 220, `OLEADA ${this.wave}/${level.wavesCount}`, '#FACC15');
          this.emitHud();
        } else {
          this.spawnBossEncounter();
        }
      }
    } else if (this.levelIndex < 7) {
      const allDead = this.bosses.every((b) => b.hp <= 0);
      if (allDead) {
        this.addScore(1000 * level.id);
        this.screen = 'STAGE_CLEAR';
        arcadeAudio.stopMusic();
        arcadeAudio.playStageClear();
        this.emitHud();
      }
    }
  }

  private triggerMusicalFinale() {
    if (this.finale) return;
    this.projectiles = [];
    this.screen = 'FINALE_CINEMATIC';
    this.player.x = 310;
    this.player.y = 420;
    this.player.facing = 1;
    this.player.hasHat = true;
    this.player.invulnTimer = 10;

    if (this.bosses[0]) {
      this.bosses[0].x = 670;
      this.bosses[0].y = 435;
      this.bosses[0].facing = -1;
      this.bosses[0].stunTimer = 10;
    }
    if (this.bosses[1]) {
      this.bosses[1].x = 760;
      this.bosses[1].y = 385;
      this.bosses[1].facing = -1;
      this.bosses[1].stunTimer = 10;
    }

    this.finale = {
      phase: 'INTRO_CLASH',
      timer: 1.8,
      beatsHit: 0,
      flashAlpha: 0.7,
      promptText: '¡CLÍMAX MUSICAL FINAL!',
      subText: 'El Toro Infernal y El Asesino Sombrío acorralados...',
      beatWindowOpen: false,
    };

    arcadeAudio.startMusic(136, true, true, 'cathedral');
    this.emitHud();
  }

  private updateFinaleCinematic(dt: number, input: InputSnapshot) {
    if (!this.finale) return;
    const f = this.finale;
    f.timer -= dt;
    if (f.flashAlpha > 0) f.flashAlpha = Math.max(0, f.flashAlpha - dt * 1.4);

    const anyAction =
      input.attackPressed || input.hatPressed || input.leanPressed || input.dancePressed;

    if (f.phase === 'INTRO_CLASH') {
      if (f.timer <= 0) {
        f.phase = 'BEAT_1';
        f.timer = 2.6;
        f.beatWindowOpen = true;
        f.promptText = 'COMPÁS 1: ¡MOONWALK DE PODER!';
        f.subText = 'Pulsa cualquier botón de acción o [45° LEAN] al ritmo';
      }
    } else if (f.phase === 'BEAT_1') {
      if (anyAction || f.timer <= 0) {
        if (anyAction) f.beatsHit++;
        this.player.action = 'MOONWALK';
        this.player.x = 410;
        f.flashAlpha = 0.45;
        this.cameraShake = 8;
        arcadeAudio.playPerfectBeat();
        this.spawnParticle(this.player.x, this.player.y - 30, 0, 0, '#FACC15', 'ring', 70, 0.5);
        f.phase = 'BEAT_2';
        f.timer = 2.6;
        f.promptText = 'COMPÁS 2: ¡INCLINACIÓN 45° ANTIGRAVEDAD!';
        f.subText = 'Pulsa cualquier botón para cargar la onda dorada';
      }
    } else if (f.phase === 'BEAT_2') {
      if (anyAction || f.timer <= 0) {
        if (anyAction) f.beatsHit++;
        this.player.action = 'LEAN';
        this.player.leanAngle = 0.78;
        f.flashAlpha = 0.55;
        this.cameraShake = 11;
        arcadeAudio.playDanceSpecial();
        this.spawnParticle(this.player.x, this.player.y - 40, 0, 0, '#FDE047', 'ring', 95, 0.6);
        f.phase = 'BEAT_3';
        f.timer = 2.8;
        f.promptText = 'COMPÁS 3: ¡SOMBRERO & GOLPE SINFÓNICO!';
        f.subText = 'Pulsa [SOMBRERO] o cualquier botón para derrotar a ambos monstruos';
      }
    } else if (f.phase === 'BEAT_3') {
      if (anyAction || f.timer <= 0) {
        if (anyAction) f.beatsHit++;
        this.player.leanAngle = 0;
        this.player.action = 'POSE';
        this.player.hasHat = false;
        this.hat = {
          active: true,
          x: this.player.x + 25,
          y: this.player.y - 68,
          vx: 520,
          vy: -20,
          returning: false,
          rotation: 0,
          ricochetBoosted: true,
          hitIds: new Set<number>(),
        };
        f.beatWindowOpen = false;
        f.phase = 'EXPLOSION';
        f.timer = 2.6;
        f.flashAlpha = 1.0;
        this.cameraShake = 20;
        arcadeAudio.playFinaleBoom();
        for (const b of this.bosses) {
          b.hp = 0;
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            this.spawnParticle(
              b.x,
              b.y - 60,
              Math.cos(a) * 260,
              Math.sin(a) * 180,
              i % 2 === 0 ? '#FACC15' : '#EF4444',
              i % 3 === 0 ? 'note' : 'spark',
              i % 3 === 0 ? 22 : 6,
              1.1
            );
          }
        }
        f.promptText = '¡SMOOTH FINALE!';
        f.subText = 'El Toro Infernal y El Asesino Sombrío han sido derrotados por la música';
        this.addScore(5000 + f.beatsHit * 1000);
      }
    } else if (f.phase === 'EXPLOSION') {
      if (f.timer <= 0) {
        this.screen = 'VICTORY';
        arcadeAudio.playStageClear();
        this.emitHud();
      }
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    kind: Particle['kind'],
    size: number,
    maxLife: number
  ) {
    this.particles.push({
      x,
      y,
      vx,
      vy,
      life: maxLife,
      maxLife,
      size,
      color,
      kind,
    });
  }

  private updateParticles(dt: number) {
    this.particles = this.particles.filter((pt) => {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      return pt.life > 0;
    });
  }

  private addFloatingText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private updateFloatingTexts(dt: number) {
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.y -= 32 * dt;
      ft.life -= dt;
      return ft.life > 0;
    });
  }

  private addScore(points: number) {
    this.score += points;
    if (this.score > this.hiScore) {
      this.hiScore = this.score;
      try {
        localStorage.setItem(HI_SCORE_KEY, String(this.hiScore));
      } catch {
        // ignore
      }
    }
  }

  public getRenderPayload(): RenderScenePayload {
    return {
      level: this.getCurrentLevel(),
      time: this.time,
      cameraShake: this.cameraShake,
      score: this.score,
      hiScore: Math.max(50000, this.hiScore),
      lives: this.lives,
      wave: this.wave,
      player: this.player,
      hat: this.hat,
      enemies: this.enemies,
      bosses: this.bosses,
      projectiles: this.projectiles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      dance: this.dance,
      finale: this.finale,
    };
  }

  public emitHud() {
    const level = this.getCurrentLevel();
    const b1 = this.bosses[0];
    const b2 = this.bosses[1];

    this.onHudUpdate({
      screen: this.screen,
      levelIndex: this.levelIndex,
      levelTitle: level.title,
      levelSetting: level.settingType,
      score: this.score,
      hiScore: this.hiScore,
      lives: this.lives,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      groove: this.player.groove,
      hasHat: this.player.hasHat,
      wave: this.wave,
      totalWaves: level.wavesCount,
      bossActive: this.bosses.length > 0,
      bossName: b1 ? b1.name : level.boss.name,
      bossTitle: b1 ? b1.title : level.boss.title,
      bossHp: b1 ? b1.hp : 0,
      bossMaxHp: b1 ? b1.maxHp : level.boss.maxHp,
      bossShielded: b1 ? b1.shielded : false,
      secondBossName: b2 ? b2.name : null,
      secondBossHp: b2 ? b2.hp : 0,
      secondBossMaxHp: b2 ? b2.maxHp : 0,
      mechanicName: level.boss.mechanicName,
      mechanicHint: level.boss.mechanicHint,
      danceProgress: Math.round(this.dance.progress),
      feedbackText: this.dance.feedbackTimer > 0 ? this.dance.feedbackText : '',
      finalePrompt: this.finale?.promptText ?? '',
      finaleSubText: this.finale?.subText ?? '',
      finalePhase: this.finale?.phase ?? '',
      finaleBeatsHit: this.finale?.beatsHit ?? 0,
      unlockedLevel: this.unlockedLevel,
    });
  }
}
