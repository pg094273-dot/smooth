export type GameScreenState =
  | 'TITLE_MENU'
  | 'STAGE_INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'BOSS_CUTSCENE'
  | 'FINALE_CINEMATIC'
  | 'STAGE_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type EnemyKind = 'zombie' | 'gangster';

export type DanceMechanicId =
  | 'LEAN_DEFLECT'       // Level 1: 45-degree Anti-Gravity Lean on beat to deflect gunfire
  | 'MOONWALK_STATIC'    // Level 2: Moonwalk across highlighted tiles in rhythm to shock shield
  | 'THRILLER_SEQUENCE'  // Level 3: Match 4-beat directional dance combo to stun horde + boss
  | 'SPIN_REFLECT'       // Level 4: Timed Spin attack to reflect electric rail orbs
  | 'SPOTLIGHT_FREEZE'   // Level 5: Stand in moving spotlight & strike Pose on music drop
  | 'HAT_RICOCHET'       // Level 6: Throw Fedora on golden beat to ricochet off casino mirrors
  | 'FLOOR_TILES'        // Level 7: Step/Moonwalk across 5 glowing Billie Jean tiles before timer
  | 'DUAL_MONSTER_FINALE'; // Level 8: Toro Infernal + Asesino Sombrío -> High-impact Musical Finale

export type PlayerActionState =
  | 'IDLE'
  | 'WALK'
  | 'PUNCH'
  | 'KICK'
  | 'HAT_THROW'
  | 'LEAN'
  | 'MOONWALK'
  | 'SPIN'
  | 'POSE'
  | 'HURT';

export type DirectionKey = 'UP' | 'RIGHT' | 'DOWN' | 'LEFT';

export interface LevelConfig {
  id: number;
  title: string;
  subtitle: string;
  settingType: 'URBANO' | 'CLÁSICO';
  themeKey:
    | 'club30'
    | 'alley'
    | 'cemetery'
    | 'subway'
    | 'opera'
    | 'casino'
    | 'manor'
    | 'cathedral';
  primaryEnemy: EnemyKind;
  secondaryEnemy: EnemyKind | null;
  wavesCount: number;
  enemiesPerWave: number;
  bpm: number;
  accentColor: string;
  skyTop: string;
  skyBottom: string;
  floorColor: string;
  boss: {
    name: string;
    title: string;
    kind:
      | 'don_fedora'
      | 'capo_scarface'
      | 'lord_zombie'
      | 'rail_baron'
      | 'phantom_maestro'
      | 'queen_viper'
      | 'count_nosferatu'
      | 'el_toro';
    secondBossName?: string;
    secondBossTitle?: string;
    maxHp: number;
    danceMechanic: DanceMechanicId;
    mechanicName: string;
    mechanicHint: string;
  };
}

export interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  groove: number; // 0-100 dance special energy
  hasHat: boolean;
  action: PlayerActionState;
  actionTimer: number;
  comboStep: number;
  invulnTimer: number;
  animPhase: number;
  leanAngle: number; // 0 to 0.78 rad (45 degrees)
}

export interface HatProjectile {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  returning: boolean;
  rotation: number;
  ricochetBoosted: boolean;
  hitIds: Set<number>;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  variant: 'normal' | 'brute' | 'shooter';
  personality: 'rusher' | 'flanker_top' | 'flanker_bottom' | 'sniper';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  speedMult: number;
  state: 'PATROL' | 'CHASE' | 'WINDUP' | 'ATTACK' | 'STUNNED' | 'HURT' | 'DEAD';
  stateTimer: number;
  animPhase: number;
  attackCooldown: number;
  lungeCooldown: number;
}

export interface BossEntity {
  id: number;
  role: 'primary' | 'assassin';
  name: string;
  title: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  shielded: boolean;
  stunTimer: number;
  hurtTimer: number;
  attackTimer: number;
  attackPhase: 'IDLE' | 'TELEGRAPH' | 'EXECUTING' | 'RECOVER';
  animPhase: number;
  teleportAlpha: number;
}

export interface EnemyProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'bullet' | 'orb' | 'slash' | 'shockwave';
  reflected: boolean;
  radius: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'dust' | 'ring' | 'note' | 'blood' | 'beam';
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface DanceChallengeState {
  active: boolean;
  mechanic: DanceMechanicId;
  beatPhase: number; // 0..1 rhythmic pulse
  perfectWindow: boolean;
  progress: number; // 0..100 toward breaking boss guard / triggering stun
  sequence: DirectionKey[];
  sequenceIndex: number;
  spotlightX: number;
  spotlightY: number;
  tiles: { x: number; y: number; lit: boolean; stepped: boolean }[];
  mirrorX: number;
  mirrorY: number;
  promptLabel: string;
  feedbackText: string;
  feedbackTimer: number;
}

export interface FinaleCinematicState {
  phase: 'INTRO_CLASH' | 'BEAT_1' | 'BEAT_2' | 'BEAT_3' | 'EXPLOSION' | 'EPILOGUE';
  timer: number;
  beatsHit: number;
  flashAlpha: number;
  promptText: string;
  subText: string;
  beatWindowOpen: boolean;
}

export interface GameHUDState {
  screen: GameScreenState;
  levelIndex: number;
  levelTitle: string;
  levelSetting: string;
  score: number;
  hiScore: number;
  lives: number;
  hp: number;
  maxHp: number;
  groove: number;
  hasHat: boolean;
  wave: number;
  totalWaves: number;
  bossActive: boolean;
  bossName: string;
  bossTitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossShielded: boolean;
  secondBossName: string | null;
  secondBossHp: number;
  secondBossMaxHp: number;
  mechanicName: string;
  mechanicHint: string;
  danceProgress: number;
  feedbackText: string;
  finalePrompt: string;
  finaleSubText: string;
  finalePhase: string;
  finaleBeatsHit: number;
  unlockedLevel: number;
}
