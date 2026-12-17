export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Difficulty = 'gentle' | 'standard' | 'inferno';

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  speed: number; // horizontal scroll px/s
  gravity: number; // px/s^2
  flapVelocity: number; // px/s (negative)
  gapHeight: number; // px
  spawnInterval: number; // seconds between tower pairs
  briarChance: number; // probability a tower pair has a burnable briar barrier
  impChance: number; // probability a hovering shadow imp spawns between towers
}

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 540;
export const GROUND_HEIGHT = 56;
export const PLAYABLE_HEIGHT = WORLD_HEIGHT - GROUND_HEIGHT;

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  gentle: {
    id: 'gentle',
    label: 'Gentle',
    speed: 205,
    gravity: 1020,
    flapVelocity: -360,
    gapHeight: 196,
    spawnInterval: 2.05,
    briarChance: 0.3,
    impChance: 0.25,
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    speed: 245,
    gravity: 1180,
    flapVelocity: -395,
    gapHeight: 168,
    spawnInterval: 1.72,
    briarChance: 0.45,
    impChance: 0.4,
  },
  inferno: {
    id: 'inferno',
    label: 'Inferno',
    speed: 295,
    gravity: 1320,
    flapVelocity: -425,
    gapHeight: 148,
    spawnInterval: 1.42,
    briarChance: 0.55,
    impChance: 0.55,
  },
};

export interface Dragon {
  x: number;
  y: number;
  vy: number;
  radius: number;
  rotation: number;
  wingPhase: number;
  flapTimer: number;
  fireFuel: number; // 0..100
  isBreathingFire: boolean;
  fireCooldown: number;
  invulnerableTimer: number;
}

export interface BriarBarrier {
  y: number;
  height: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  burnFlash: number;
}

export type TowerStyle = 'obsidian' | 'citadel' | 'crystal';

export interface TowerObstacle {
  id: number;
  x: number;
  width: number;
  gapTop: number;
  gapHeight: number;
  passed: boolean;
  style: TowerStyle;
  briar: BriarBarrier | null;
}

export interface ShadowImp {
  id: number;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  phase: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  hitFlash: number;
}

export type CoinKind = 'gold' | 'ruby';

export interface CollectibleCoin {
  id: number;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  kind: CoinKind;
  phase: number;
  collected: boolean;
}

export interface FireProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

export type ParticleKind = 'flame' | 'spark' | 'smoke' | 'coin' | 'ember' | 'ash';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: ParticleKind;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface RunStats {
  score: number;
  coins: number;
  towersPassed: number;
  obstaclesBurned: number;
}

export interface Star {
  x: number;
  y: number;
  size: number;
  twinkleSpeed: number;
  phase: number;
}
