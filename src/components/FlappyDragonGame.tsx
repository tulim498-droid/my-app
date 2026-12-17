import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  CollectibleCoin,
  DIFFICULTY_CONFIGS,
  Difficulty,
  Dragon,
  FireProjectile,
  FloatingText,
  GameState,
  PLAYABLE_HEIGHT,
  Particle,
  RunStats,
  ShadowImp,
  Star,
  TowerObstacle,
  TowerStyle,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../types/game';
import { renderGame } from '../game/renderer';
import { soundEngine } from '../utils/sound';

const BEST_SCORE_KEY = 'flappy_dragon_best_score_v1';
const TOTAL_COINS_KEY = 'flappy_dragon_total_coins_v1';

function createStars(): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < 65; i++) {
    stars.push({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * (PLAYABLE_HEIGHT * 0.72),
      size: 0.8 + Math.random() * 1.6,
      twinkleSpeed: 1.5 + Math.random() * 3,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return stars;
}

function createInitialDragon(): Dragon {
  return {
    x: 205,
    y: PLAYABLE_HEIGHT * 0.46,
    vy: 0,
    radius: 17,
    rotation: 0,
    wingPhase: 0,
    flapTimer: 0,
    fireFuel: 100,
    isBreathingFire: false,
    fireCooldown: 0,
    invulnerableTimer: 0,
  };
}

function readStoredInt(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredInt(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage quota errors
  }
}

export const FlappyDragonGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('standard');
  const [muted, setMuted] = useState(false);

  const [hudStats, setHudStats] = useState<RunStats>({
    score: 0,
    coins: 0,
    towersPassed: 0,
    obstaclesBurned: 0,
  });
  const [fireFuelHud, setFireFuelHud] = useState(100);
  const [bestScore, setBestScore] = useState<number>(() => readStoredInt(BEST_SCORE_KEY));
  const [totalHoardCoins, setTotalHoardCoins] = useState<number>(() => readStoredInt(TOTAL_COINS_KEY));
  const [isNewBest, setIsNewBest] = useState(false);

  // Mutable simulation refs for 60fps loop without React re-render lag
  const stateRef = useRef<GameState>('TITLE_MENU');
  const difficultyRef = useRef<Difficulty>('standard');
  const bestScoreRef = useRef<number>(bestScore);
  const totalHoardRef = useRef<number>(totalHoardCoins);

  const simRef = useRef({
    time: 0,
    scrollX: 0,
    spawnTimer: 0.7,
    nextId: 1,
    screenShake: 0,
    gameOverTimestamp: 0,
    stars: createStars(),
    dragon: createInitialDragon(),
    towers: [] as TowerObstacle[],
    imps: [] as ShadowImp[],
    coins: [] as CollectibleCoin[],
    projectiles: [] as FireProjectile[],
    particles: [] as Particle[],
    floatingTexts: [] as FloatingText[],
    stats: { score: 0, coins: 0, towersPassed: 0, obstaclesBurned: 0 } as RunStats,
  });

  const fireInputRef = useRef(false);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  const syncHudFromSim = useCallback(() => {
    const s = simRef.current;
    setHudStats({ ...s.stats });
    setFireFuelHud(Math.round(s.dragon.fireFuel));
  }, []);

  const resetWorld = useCallback(() => {
    const s = simRef.current;
    s.scrollX = 0;
    s.spawnTimer = 0.65;
    s.screenShake = 0;
    s.dragon = createInitialDragon();
    s.towers = [];
    s.imps = [];
    s.coins = [];
    s.projectiles = [];
    s.particles = [];
    s.floatingTexts = [];
    s.stats = { score: 0, coins: 0, towersPassed: 0, obstaclesBurned: 0 };
    fireInputRef.current = false;
    setIsNewBest(false);
    syncHudFromSim();
  }, [syncHudFromSim]);

  const startNewGame = useCallback(() => {
    resetWorld();
    const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
    simRef.current.dragon.vy = cfg.flapVelocity * 0.78;
    simRef.current.dragon.flapTimer = 0.2;
    soundEngine.playFlap();
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetWorld]);

  const triggerGameOver = useCallback(() => {
    if (stateRef.current === 'GAME_OVER') return;
    const s = simRef.current;
    s.screenShake = 14;
    s.gameOverTimestamp = performance.now();
    s.dragon.isBreathingFire = false;
    fireInputRef.current = false;

    // Burst of impact sparks
    for (let i = 0; i < 24; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 210;
      s.particles.push({
        x: s.dragon.x,
        y: s.dragon.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 5,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: i % 2 === 0 ? '#F97316' : '#FEF08A',
        kind: 'spark',
      });
    }

    soundEngine.playGameOver();

    const finalScore = s.stats.score;
    if (finalScore > bestScoreRef.current) {
      bestScoreRef.current = finalScore;
      setBestScore(finalScore);
      writeStoredInt(BEST_SCORE_KEY, finalScore);
      setIsNewBest(true);
    }

    if (s.stats.coins > 0) {
      const updatedHoard = totalHoardRef.current + s.stats.coins;
      totalHoardRef.current = updatedHoard;
      setTotalHoardCoins(updatedHoard);
      writeStoredInt(TOTAL_COINS_KEY, updatedHoard);
    }

    syncHudFromSim();
    stateRef.current = 'GAME_OVER';
    setGameState('GAME_OVER');
  }, [syncHudFromSim]);

  const performFlap = useCallback(() => {
    if (stateRef.current === 'TITLE_MENU') {
      startNewGame();
      return;
    }
    if (stateRef.current !== 'PLAYING') return;

    const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
    const d = simRef.current.dragon;
    d.vy = cfg.flapVelocity;
    d.flapTimer = 0.22;
    d.wingPhase = 0.3;

    // Wing gust particles
    for (let i = 0; i < 4; i++) {
      simRef.current.particles.push({
        x: d.x - 10 + (Math.random() - 0.5) * 8,
        y: d.y + 8,
        vx: -60 - Math.random() * 60,
        vy: 35 + Math.random() * 45,
        size: 2.5 + Math.random() * 2.5,
        life: 0.28,
        maxLife: 0.28,
        color: 'rgba(226, 232, 240, 0.7)',
        kind: 'smoke',
      });
    }

    soundEngine.playFlap();
  }, [startNewGame]);

  const togglePause = useCallback(() => {
    if (stateRef.current === 'PLAYING') {
      fireInputRef.current = false;
      simRef.current.dragon.isBreathingFire = false;
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const returnToTitle = useCallback(() => {
    resetWorld();
    stateRef.current = 'TITLE_MENU';
    setGameState('TITLE_MENU');
  }, [resetWorld]);

  // Keyboard Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) {
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (stateRef.current === 'GAME_OVER') {
          if (performance.now() - simRef.current.gameOverTimestamp > 380) {
            startNewGame();
          }
          return;
        }
        performFlap();
      } else if (
        e.code === 'KeyF' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyJ' ||
        e.code === 'KeyK'
      ) {
        e.preventDefault();
        fireInputRef.current = true;
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        togglePause();
      } else if (e.code === 'Enter' && stateRef.current === 'GAME_OVER') {
        e.preventDefault();
        if (performance.now() - simRef.current.gameOverTimestamp > 380) {
          startNewGame();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (
        e.code === 'KeyF' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyJ' ||
        e.code === 'KeyK'
      ) {
        fireInputRef.current = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [performFlap, startNewGame, togglePause]);

  // Main 60fps Game Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const spawnTowerSet = () => {
      const s = simRef.current;
      const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
      const styles: TowerStyle[] = ['obsidian', 'citadel', 'crystal'];
      const style = styles[Math.floor(Math.random() * styles.length)];

      // Decide if this tower has a burnable briar barrier inside a slightly wider gap
      const hasBriar = s.stats.towersPassed >= 1 && Math.random() < cfg.briarChance;
      const gapHeight = hasBriar ? cfg.gapHeight + 28 : cfg.gapHeight;

      const minMargin = 58;
      const maxTop = PLAYABLE_HEIGHT - gapHeight - minMargin;
      const gapTop = minMargin + Math.random() * Math.max(20, maxTop - minMargin);
      const towerWidth = 74;
      const spawnX = WORLD_WIDTH + 30;

      const tower: TowerObstacle = {
        id: s.nextId++,
        x: spawnX,
        width: towerWidth,
        gapTop,
        gapHeight,
        passed: false,
        style,
        briar: hasBriar
          ? {
              y: gapTop + gapHeight * 0.18,
              height: gapHeight * 0.64,
              hp: 2,
              maxHp: 2,
              destroyed: false,
              burnFlash: 0,
            }
          : null,
      };
      s.towers.push(tower);

      // Spawn collectible coins inside or after the tower gap
      const gapCenterY = gapTop + gapHeight * 0.5;
      if (hasBriar) {
        // Rewarding Ruby Gem or Gold Coin trio tucked just behind the briar gate
        s.coins.push({
          id: s.nextId++,
          x: spawnX + towerWidth + 46,
          y: gapCenterY,
          baseY: gapCenterY,
          radius: 13,
          kind: Math.random() < 0.45 ? 'ruby' : 'gold',
          phase: Math.random() * Math.PI * 2,
          collected: false,
        });
      } else {
        // Arc of 2-3 gold coins between towers
        const arcCount = Math.random() < 0.65 ? 3 : 2;
        for (let i = 0; i < arcCount; i++) {
          const cx = spawnX + towerWidth + 68 + i * 38;
          const cy = Math.max(55, Math.min(PLAYABLE_HEIGHT - 55, gapCenterY + (i - 1) * 18));
          s.coins.push({
            id: s.nextId++,
            x: cx,
            y: cy,
            baseY: cy,
            radius: 12,
            kind: i === 1 && Math.random() < 0.16 ? 'ruby' : 'gold',
            phase: i * 0.7,
            collected: false,
          });
        }
      }

      // Optionally spawn a hovering Shadow Imp between this tower and the next
      if (s.stats.towersPassed >= 2 && Math.random() < cfg.impChance) {
        const impX = spawnX + towerWidth + 135;
        const impY = 110 + Math.random() * (PLAYABLE_HEIGHT - 220);
        s.imps.push({
          id: s.nextId++,
          x: impX,
          y: impY,
          baseY: impY,
          radius: 17,
          phase: Math.random() * Math.PI * 2,
          hp: 2,
          maxHp: 2,
          destroyed: false,
          hitFlash: 0,
        });
      }
    };

    const spawnFireBreath = (dt: number) => {
      const s = simRef.current;
      const d = s.dragon;

      if (fireInputRef.current && d.fireFuel > 2) {
        d.isBreathingFire = true;
        d.fireFuel = Math.max(0, d.fireFuel - 36 * dt);
        d.fireCooldown -= dt;

        soundEngine.playFireBurst();

        if (d.fireCooldown <= 0) {
          d.fireCooldown = 0.048;
          const mouthX = d.x + Math.cos(d.rotation) * 28;
          const mouthY = d.y + Math.sin(d.rotation) * 28 - 2;

          // Emit 2 overlapping flame bolts for a lush fire stream
          for (let i = 0; i < 2; i++) {
            const spread = (Math.random() - 0.5) * 0.18 + d.rotation * 0.45;
            const speed = 560 + Math.random() * 110;
            s.projectiles.push({
              x: mouthX,
              y: mouthY,
              vx: Math.cos(spread) * speed,
              vy: Math.sin(spread) * speed,
              radius: 11 + Math.random() * 5,
              life: 0.46,
              maxLife: 0.46,
            });
          }

          // Ember sparks
          s.particles.push({
            x: mouthX,
            y: mouthY,
            vx: 260 + Math.random() * 180,
            vy: (Math.random() - 0.5) * 140,
            size: 2.5 + Math.random() * 2.5,
            life: 0.35,
            maxLife: 0.35,
            color: Math.random() < 0.5 ? '#FEF08A' : '#FB923C',
            kind: 'ember',
          });
        }
      } else {
        d.isBreathingFire = false;
        d.fireCooldown = 0;
        d.fireFuel = Math.min(100, d.fireFuel + 22 * dt);
      }
    };

    const stepSimulation = (dt: number) => {
      const s = simRef.current;
      const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
      s.time += dt;
      if (s.screenShake > 0) {
        s.screenShake = Math.max(0, s.screenShake - dt * 36);
      }

      const mode = stateRef.current;

      if (mode === 'TITLE_MENU') {
        s.scrollX += 90 * dt;
        s.dragon.y = PLAYABLE_HEIGHT * 0.46 + Math.sin(s.time * 2.6) * 14;
        s.dragon.rotation = Math.sin(s.time * 2.6) * 0.08;
        s.dragon.wingPhase += dt * 11;
        return;
      }

      if (mode === 'PAUSED') {
        return;
      }

      if (mode === 'GAME_OVER') {
        // Keep particles & falling dragon settling cleanly
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const p = s.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) s.particles.splice(i, 1);
        }
        if (s.dragon.y + s.dragon.radius < PLAYABLE_HEIGHT) {
          s.dragon.vy = Math.min(620, s.dragon.vy + cfg.gravity * dt);
          s.dragon.y = Math.min(PLAYABLE_HEIGHT - s.dragon.radius, s.dragon.y + s.dragon.vy * dt);
          s.dragon.rotation = Math.min(Math.PI * 0.42, s.dragon.rotation + dt * 3.5);
        }
        return;
      }

      // --- PLAYING STATE ---
      s.scrollX += cfg.speed * dt;

      // Dragon Physics
      const d = s.dragon;
      d.vy = Math.min(580, d.vy + cfg.gravity * dt);
      d.y += d.vy * dt;

      const targetRot = Math.max(-0.48, Math.min(0.75, d.vy / 460));
      d.rotation += (targetRot - d.rotation) * Math.min(1, dt * 12);
      d.wingPhase += dt * (d.flapTimer > 0 ? 22 : 11);
      if (d.flapTimer > 0) d.flapTimer -= dt;

      // Ceiling & Ground Bounds
      if (d.y - d.radius < 0) {
        d.y = d.radius;
        d.vy = Math.max(0, d.vy);
      }
      if (d.y + d.radius >= PLAYABLE_HEIGHT) {
        d.y = PLAYABLE_HEIGHT - d.radius;
        triggerGameOver();
        return;
      }

      // Fire Breath
      spawnFireBreath(dt);

      // Spawning Obstacles
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        spawnTowerSet();
        s.spawnTimer = cfg.spawnInterval;
      }

      // Update Projectiles & Check Fire Collisions
      for (let i = s.projectiles.length - 1; i >= 0; i--) {
        const p = s.projectiles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;

        let consumed = p.life <= 0 || p.x > WORLD_WIDTH + 40;

        // Check Briar Barriers
        if (!consumed) {
          for (const tower of s.towers) {
            const b = tower.briar;
            if (!b || b.destroyed) continue;
            const bx = tower.x + 12;
            const bw = tower.width - 24;
            if (
              p.x + p.radius > bx &&
              p.x - p.radius < bx + bw &&
              p.y + p.radius > b.y &&
              p.y - p.radius < b.y + b.height
            ) {
              b.hp -= 1;
              b.burnFlash = 0.14;
              consumed = true;
              if (b.hp <= 0) {
                b.destroyed = true;
                s.stats.score += 2;
                s.stats.obstaclesBurned += 1;
                soundEngine.playBurnObstacle();
                s.floatingTexts.push({
                  x: bx + bw * 0.5,
                  y: b.y + b.height * 0.5,
                  vy: -48,
                  text: '+2',
                  color: '#FB923C',
                  life: 0.85,
                  maxLife: 0.85,
                });
                for (let k = 0; k < 16; k++) {
                  const ang = Math.random() * Math.PI * 2;
                  const spd = 60 + Math.random() * 140;
                  s.particles.push({
                    x: bx + bw * 0.5,
                    y: b.y + Math.random() * b.height,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd,
                    size: 3 + Math.random() * 4,
                    life: 0.5,
                    maxLife: 0.5,
                    color: k % 2 === 0 ? '#F97316' : '#FEF08A',
                    kind: 'flame',
                  });
                }
              }
              break;
            }
          }
        }

        // Check Shadow Imps
        if (!consumed) {
          for (const imp of s.imps) {
            if (imp.destroyed) continue;
            const dx = p.x - imp.x;
            const dy = p.y - imp.y;
            const hitDist = p.radius + imp.radius + 4;
            if (dx * dx + dy * dy <= hitDist * hitDist) {
              imp.hp -= 1;
              imp.hitFlash = 0.14;
              consumed = true;
              if (imp.hp <= 0) {
                imp.destroyed = true;
                s.stats.score += 3;
                s.stats.obstaclesBurned += 1;
                soundEngine.playBurnObstacle();
                s.floatingTexts.push({
                  x: imp.x,
                  y: imp.y - 12,
                  vy: -52,
                  text: '+3',
                  color: '#FACC15',
                  life: 0.9,
                  maxLife: 0.9,
                });
                for (let k = 0; k < 18; k++) {
                  const ang = Math.random() * Math.PI * 2;
                  const spd = 70 + Math.random() * 160;
                  s.particles.push({
                    x: imp.x,
                    y: imp.y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd,
                    size: 3 + Math.random() * 4,
                    life: 0.55,
                    maxLife: 0.55,
                    color: k % 2 === 0 ? '#C084FC' : '#F97316',
                    kind: 'spark',
                  });
                }
              }
              break;
            }
          }
        }

        if (consumed) {
          s.projectiles.splice(i, 1);
        }
      }

      // Update Towers & Collision
      for (let i = s.towers.length - 1; i >= 0; i--) {
        const tower = s.towers[i];
        tower.x -= cfg.speed * dt;
        if (tower.briar && tower.briar.burnFlash > 0) {
          tower.briar.burnFlash = Math.max(0, tower.briar.burnFlash - dt);
        }

        // Score when dragon clears center of tower
        if (!tower.passed && tower.x + tower.width < d.x) {
          tower.passed = true;
          s.stats.score += 1;
          s.stats.towersPassed += 1;
          soundEngine.playScore();
        }

        // Collision with top or bottom stone tower
        const hitX = d.x + d.radius - 3 > tower.x && d.x - d.radius + 3 < tower.x + tower.width;
        if (hitX) {
          if (d.y - d.radius + 3 < tower.gapTop || d.y + d.radius - 3 > tower.gapTop + tower.gapHeight) {
            triggerGameOver();
            return;
          }
          // Collision with unburned Briar Barrier
          if (tower.briar && !tower.briar.destroyed) {
            const bx = tower.x + 12;
            const bw = tower.width - 24;
            if (
              d.x + d.radius - 2 > bx &&
              d.x - d.radius + 2 < bx + bw &&
              d.y + d.radius - 2 > tower.briar.y &&
              d.y - d.radius + 2 < tower.briar.y + tower.briar.height
            ) {
              triggerGameOver();
              return;
            }
          }
        }

        if (tower.x + tower.width < -60) {
          s.towers.splice(i, 1);
        }
      }

      // Update Shadow Imps & Collision
      for (let i = s.imps.length - 1; i >= 0; i--) {
        const imp = s.imps[i];
        imp.x -= (cfg.speed + 24) * dt;
        imp.y = imp.baseY + Math.sin(s.time * 4.2 + imp.phase) * 26;
        if (imp.hitFlash > 0) imp.hitFlash = Math.max(0, imp.hitFlash - dt);

        if (!imp.destroyed) {
          const dx = d.x - imp.x;
          const dy = d.y - imp.y;
          const hitDist = d.radius + imp.radius - 4;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            triggerGameOver();
            return;
          }
        }

        if (imp.x < -60 || imp.destroyed) {
          if (imp.destroyed || imp.x < -60) s.imps.splice(i, 1);
        }
      }

      // Update Collectible Coins
      for (let i = s.coins.length - 1; i >= 0; i--) {
        const coin = s.coins[i];
        coin.x -= cfg.speed * dt;
        coin.y = coin.baseY + Math.sin(s.time * 4 + coin.phase) * 6;

        // Gentle magnetic pull when close
        const dx = d.x - coin.x;
        const dy = d.y - coin.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 56 * 56 && distSq > 1) {
          const dist = Math.sqrt(distSq);
          coin.x += (dx / dist) * 210 * dt;
          coin.y += (dy / dist) * 210 * dt;
          coin.baseY = coin.y;
        }

        const pickupDist = d.radius + coin.radius + 4;
        if (distSq <= pickupDist * pickupDist) {
          coin.collected = true;
          const value = coin.kind === 'ruby' ? 3 : 1;
          s.stats.coins += value;
          s.stats.score += value;
          d.fireFuel = Math.min(100, d.fireFuel + (coin.kind === 'ruby' ? 24 : 10));
          soundEngine.playCoin(coin.kind === 'ruby');

          s.floatingTexts.push({
            x: coin.x,
            y: coin.y - 12,
            vy: -45,
            text: `+${value}`,
            color: coin.kind === 'ruby' ? '#FB7185' : '#FDE047',
            life: 0.75,
            maxLife: 0.75,
          });

          for (let k = 0; k < 10; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 45 + Math.random() * 110;
            s.particles.push({
              x: coin.x,
              y: coin.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 2.5 + Math.random() * 2.5,
              life: 0.42,
              maxLife: 0.42,
              color: coin.kind === 'ruby' ? '#FDA4AF' : '#FEF08A',
              kind: 'coin',
            });
          }
          s.coins.splice(i, 1);
          continue;
        }

        if (coin.x < -50) {
          s.coins.splice(i, 1);
        }
      }

      // Update Particles & Floating Texts
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }

      for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
        const ft = s.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) s.floatingTexts.splice(i, 1);
      }

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.08) {
        hudSyncAccum = 0;
        syncHudFromSim();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      stepSimulation(dt);
      const s = simRef.current;
      renderGame(ctx, {
        time: s.time,
        scrollX: s.scrollX,
        stars: s.stars,
        dragon: s.dragon,
        towers: s.towers,
        imps: s.imps,
        coins: s.coins,
        projectiles: s.projectiles,
        particles: s.particles,
        floatingTexts: s.floatingTexts,
        screenShake: s.screenShake,
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [syncHudFromSim, triggerGameOver]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) {
      e.preventDefault();
      fireInputRef.current = true;
      return;
    }
    if (stateRef.current === 'PLAYING') {
      performFlap();
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) {
      fireInputRef.current = false;
    }
  };

  const firePercent = Math.max(0, Math.min(100, fireFuelHud));

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center justify-center px-4 py-4 sm:px-6 sm:py-6">
      <div className="w-full max-w-5xl flex flex-col gap-3">
        {/* Top Game HUD */}
        <header className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 bg-slate-900/90 border border-slate-800 rounded-xl">
          <div className="flex items-center gap-4 shrink-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-amber-300 whitespace-nowrap">
              Flappy Dragon
            </h1>
          </div>

          {/* Unboxed Tabular Stats & Fire Meter */}
          <div className="flex flex-wrap items-center gap-5 sm:gap-7 text-sm">
            <div className="flex items-baseline gap-2">
              <span className="text-slate-400">Score</span>
              <span className="font-mono-num text-lg font-bold text-slate-50">{hudStats.score}</span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-slate-400">Coins</span>
              <span className="font-mono-num text-lg font-bold text-amber-400">{hudStats.coins}</span>
            </div>

            <div className="hidden sm:flex items-baseline gap-2">
              <span className="text-slate-400">Best</span>
              <span className="font-mono-num text-lg font-bold text-slate-200">{bestScore}</span>
            </div>

            {/* Fire Breath Meter with explicit label + percentage */}
            <div className="flex items-center gap-2.5 min-w-[148px]">
              <span className="text-slate-300 whitespace-nowrap">Fire</span>
              <div
                className="w-20 h-2.5 bg-slate-800 rounded-sm overflow-hidden border border-slate-700"
                role="progressbar"
                aria-valuenow={firePercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Dragon fire fuel"
              >
                <div
                  className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-300 transition-[width] duration-75"
                  style={{ width: `${firePercent}%` }}
                />
              </div>
              <span className="font-mono-num text-xs text-amber-300 w-9 text-right">{firePercent}%</span>
            </div>
          </div>

          {/* Functional Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="h-10 px-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden md:inline text-xs font-medium">{muted ? 'Muted' : 'Sound'}</span>
            </button>

            {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
              <button
                type="button"
                onClick={togglePause}
                aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="h-10 px-3.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                {gameState === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                <span className="text-xs font-medium">{gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Game Stage */}
        <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950 select-none">
          <canvas
            ref={canvasRef}
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
            onPointerDown={handleCanvasPointerDown}
            onPointerUp={handleCanvasPointerUp}
            onContextMenu={(e) => e.preventDefault()}
            className="w-full h-full block cursor-pointer touch-none"
          />

          {/* Title Menu Overlay */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="w-full max-w-lg bg-slate-900/95 border border-slate-700/80 rounded-xl p-6 sm:p-8 shadow-2xl text-center">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-amber-300 tracking-wide text-balance">
                  Flappy Dragon
                </h2>
                <p className="mt-2 text-sm sm:text-base text-slate-300">
                  Soar past enchanted castle towers, roast briar gates and shadow imps with fire breath, and gather gold coins.
                </p>

                {/* Difficulty Selector */}
                <div className="mt-5 flex flex-col items-center gap-2">
                  <span className="text-xs font-medium text-slate-400">Flight Difficulty</span>
                  <div className="inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                    {(['gentle', 'standard', 'inferno'] as Difficulty[]).map((level) => {
                      const active = difficulty === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setDifficulty(level)}
                          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                            active
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-300 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          {DIFFICULTY_CONFIGS[level].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Concise Controls Reference */}
                <div className="mt-5 py-3 border-y border-slate-800 text-xs sm:text-sm text-slate-300 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
                  <span>Flap: Space / Click</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>Fire Breath: F / Shift / Right-Click</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>Pause: P</span>
                </div>

                {/* Unboxed Lifetime Stats */}
                <div className="mt-4 flex items-center justify-center gap-4 text-xs sm:text-sm text-slate-400">
                  <span>
                    Best Score: <strong className="font-mono-num text-slate-100">{bestScore}</strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    Total Hoard: <strong className="font-mono-num text-amber-400">{totalHoardCoins}</strong> coins
                  </span>
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="w-full sm:w-auto min-w-[200px] h-11 px-8 bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-base rounded-lg transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    Start Game
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Pause Overlay */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-xl p-6 text-center shadow-2xl">
                <h2 className="font-display text-2xl font-bold text-amber-300">Game Paused</h2>
                <p className="mt-2 text-sm text-slate-300">
                  Score: <span className="font-mono-num font-bold text-white">{hudStats.score}</span>
                  <span className="mx-2 text-slate-600">·</span>
                  Coins: <span className="font-mono-num font-bold text-amber-400">{hudStats.coins}</span>
                </p>
                <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="w-full sm:w-auto h-11 px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="w-full sm:w-auto h-11 px-5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm rounded-lg border border-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    Restart
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-slate-900/95 border border-slate-700 rounded-xl p-6 sm:p-7 text-center shadow-2xl">
                <h2 className="font-display text-3xl font-bold text-amber-300">Flight Ended</h2>
                {isNewBest && (
                  <p className="mt-1 text-sm font-semibold text-emerald-400">New High Score</p>
                )}

                <div className="mt-5 grid grid-cols-2 gap-4 py-4 border-y border-slate-800">
                  <div>
                    <div className="text-xs text-slate-400">Final Score</div>
                    <div className="mt-1 font-mono-num text-3xl font-bold text-white">{hudStats.score}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Best Score</div>
                    <div className="mt-1 font-mono-num text-3xl font-bold text-amber-300">{bestScore}</div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm text-slate-300">
                  <span>
                    Coins: <strong className="font-mono-num text-amber-400">{hudStats.coins}</strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    Towers Cleared: <strong className="font-mono-num text-slate-100">{hudStats.towersPassed}</strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    Burned: <strong className="font-mono-num text-orange-400">{hudStats.obstaclesBurned}</strong>
                  </span>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="w-full sm:w-auto min-w-[160px] h-11 px-6 inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={returnToTitle}
                    className="w-full sm:w-auto h-11 px-5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm rounded-lg border border-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    Main Menu
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Touch & Pointer Action Controls Below Canvas */}
        <div className="flex items-center justify-between gap-4 px-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              performFlap();
            }}
            className="flex-1 sm:flex-none sm:min-w-[180px] h-12 px-6 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-slate-100 font-semibold text-sm rounded-lg transition-colors whitespace-nowrap select-none touch-none focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            Flap Wings (Space)
          </button>

          <p className="hidden md:block text-xs text-slate-400 text-center">
            Burn thorny briar gates and shadow imps with fire for bonus points
          </p>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              fireInputRef.current = true;
            }}
            onPointerUp={() => {
              fireInputRef.current = false;
            }}
            onPointerLeave={() => {
              fireInputRef.current = false;
            }}
            onPointerCancel={() => {
              fireInputRef.current = false;
            }}
            className="flex-1 sm:flex-none sm:min-w-[190px] h-12 px-6 inline-flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white font-semibold text-sm rounded-lg transition-colors whitespace-nowrap select-none touch-none focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Flame className="w-4 h-4" />
            <span>Breathe Fire (Hold F)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
