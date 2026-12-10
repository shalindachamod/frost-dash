// tslint:disable
/* eslint-disable */
import {
  Activity,
  Heart,
  HelpCircle,
  Home,
  Menu,
  Play,
  RotateCw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  getConfig,
  HIGH_SCORE_STORAGE_KEY,
  LEVEL_THRESHOLDS,
  SKY_THEME_STORAGE_KEY,
  THEME,
  TOTAL_CAMPAIGN_LEVELS,
} from './constants';
import {
  approach,
  createTouchState,
  FloatingStick,
  shapeStick,
  TapButton,
  useTouchMode,
  useTouchReset,
} from './TouchControls';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  clamp,
  createFixedStepper,
  drawAsset,
  gameAudio,
  GameState,
  MenuOverlay,
  prepareCanvas,
  useAssets,
  useInput,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

const BACKGROUND_MUSIC_URL = 'assets/audio/bgm_festive_chimes.mp3';

const ASSETS_MANIFEST: Record<string, string> = {
  bg_christmas_village: 'assets/images/bg_christmas_village.png',
  santa_sleigh: 'assets/images/santa_sleigh.png',
  frost_sprite: 'assets/images/frost_sprite.png',
  rolling_snowball: 'assets/images/rolling_snowball.png',
  falling_icicle: 'assets/images/falling_icicle.png',
  ice_pillar: 'assets/images/ice_pillar.png',
  wrapped_gift: 'assets/images/wrapped_gift.png',
  candy_cane: 'assets/images/candy_cane.png',
  golden_star: 'assets/images/golden_star.png',
  powerup_shield: 'assets/images/powerup_shield.png',
  powerup_magnet: 'assets/images/powerup_magnet.png',
  powerup_boost: 'assets/images/powerup_boost.png',
};

type SkyTheme = 'night' | 'aurora';
type CollectibleKind = 'wrapped_gift' | 'candy_cane' | 'golden_star';
type PowerUpKind = 'shield' | 'magnet' | 'boost';
type HazardKind =
  | 'ice_pillar'
  | 'rolling_snowball'
  | 'falling_icicle'
  | 'frost_sprite';

interface SleighSim {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  pitch: number;
  dashTimer: number;
  dashCooldown: number;
  mercyTimer: number;
  shieldTimer: number;
  magnetTimer: number;
  boostTimer: number;
  bobPhase: number;
}

interface HazardEntity {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  rotation: number;
  wavePhase: number;
  baseY: number;
  throwTimer: number;
  telegraphTimer: number;
  telegraphMax: number;
}

interface CollectibleEntity {
  id: number;
  kind: CollectibleKind;
  x: number;
  y: number;
  width: number;
  height: number;
  bobPhase: number;
  attracted: boolean;
}

interface PowerUpEntity {
  id: number;
  kind: PowerUpKind;
  x: number;
  y: number;
  width: number;
  height: number;
  bobPhase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'diamond' | 'confetti' | 'ring';
  rotation: number;
  vRot: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftX: number;
  phase: number;
  alpha: number;
  foreground: boolean;
}

interface StarTwinkle {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

interface SimState {
  sleigh: SleighSim;
  scrollX: number;
  elapsed: number;
  launchTimer: number;
  goBannerTimer: number;
  score: number;
  lives: number;
  level: number;
  endlessMode: boolean;
  comboCount: number;
  comboMultiplier: number;
  comboTimer: number;
  maxCombo: number;
  giftsCollected: number;
  newBestAchieved: boolean;
  hazards: HazardEntity[];
  collectibles: CollectibleEntity[];
  powerups: PowerUpEntity[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  snowflakes: Snowflake[];
  twinkles: StarTwinkle[];
  screenShakeIntensity: number;
  screenShakeTimer: number;
  starFlashAlpha: number;
  obstacleSpawnTimer: number;
  collectibleSpawnTimer: number;
  powerupSpawnTimer: number;
  nextEntityId: number;
  ambientTrailTimer: number;
}

interface HudSnapshot {
  highScore: number;
  comboMultiplier: number;
  comboCount: number;
  comboRatio: number;
  activePowerup: {
    kind: PowerUpKind;
    label: string;
    ratio: number;
    secondsLeft: number;
  } | null;
  dashReadyRatio: number;
  dashCooldownSec: number;
  launchLabel: string;
  maxCombo: number;
  giftsCollected: number;
  newBestAchieved: boolean;
  endlessMode: boolean;
}

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

function readStoredHighScore(): number {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredHighScore(score: number): void {
  try {
    window.localStorage.setItem(
      HIGH_SCORE_STORAGE_KEY,
      String(Math.floor(score)),
    );
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function readStoredTheme(): SkyTheme {
  try {
    const raw = window.localStorage.getItem(SKY_THEME_STORAGE_KEY);
    return raw === 'aurora' ? 'aurora' : 'night';
  } catch {
    return 'night';
  }
}

function writeStoredTheme(theme: SkyTheme): void {
  try {
    window.localStorage.setItem(SKY_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

function computeComboMultiplier(streak: number): number {
  const maxMult = getConfig('maxComboMultiplier');
  if (streak >= 15) return Math.min(maxMult, 5);
  if (streak >= 10) return Math.min(maxMult, 4);
  if (streak >= 6) return Math.min(maxMult, 3);
  if (streak >= 3) return Math.min(maxMult, 2);
  return 1;
}

function computeCampaignLevel(score: number, endless: boolean): number {
  if (endless) {
    return TOTAL_CAMPAIGN_LEVELS + 1 + Math.floor(Math.max(0, score - getConfig('victoryScore')) / 2500);
  }
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i -= 1) {
    if (score >= LEVEL_THRESHOLDS[i]) return i + 1;
  }
  return 1;
}

function createInitialSnowflakes(width: number, height: number): Snowflake[] {
  const flakes: Snowflake[] = [];
  for (let i = 0; i < 64; i += 1) {
    const foreground = i >= 44;
    flakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: foreground ? 2.4 + Math.random() * 2.8 : 1.1 + Math.random() * 1.9,
      speedY: foreground ? 52 + Math.random() * 44 : 20 + Math.random() * 26,
      driftX: foreground ? -45 - Math.random() * 35 : -18 - Math.random() * 22,
      phase: Math.random() * Math.PI * 2,
      alpha: foreground ? 0.65 + Math.random() * 0.3 : 0.32 + Math.random() * 0.35,
      foreground,
    });
  }
  return flakes;
}

function createInitialTwinkles(width: number, height: number): StarTwinkle[] {
  const stars: StarTwinkle[] = [];
  for (let i = 0; i < 36; i += 1) {
    stars.push({
      x: Math.random() * width,
      y: 18 + Math.random() * (height * 0.48),
      r: 1.0 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      speed: 1.4 + Math.random() * 2.6,
    });
  }
  return stars;
}

function createInitialSim(
  canvasWidth: number,
  canvasHeight: number,
  level: number,
  score: number,
): SimState {
  const sleighW = getConfig('assetSantaSleighWidth');
  const sleighH = getConfig('assetSantaSleighHeight');
  return {
    sleigh: {
      x: canvasWidth * 0.22,
      y: canvasHeight * 0.44,
      vx: 0,
      vy: 0,
      width: sleighW,
      height: sleighH,
      pitch: 0,
      dashTimer: 0,
      dashCooldown: 0,
      mercyTimer: 0,
      shieldTimer: 0,
      magnetTimer: 0,
      boostTimer: 0,
      bobPhase: 0,
    },
    scrollX: 0,
    elapsed: 0,
    launchTimer: getConfig('launchCountdownSeconds'),
    goBannerTimer: 0,
    score,
    lives: getConfig('startingLives'),
    level,
    endlessMode: false,
    comboCount: 0,
    comboMultiplier: 1,
    comboTimer: 0,
    maxCombo: 1,
    giftsCollected: 0,
    newBestAchieved: false,
    hazards: [],
    collectibles: [],
    powerups: [],
    particles: [],
    floatingTexts: [],
    snowflakes: createInitialSnowflakes(canvasWidth, canvasHeight),
    twinkles: createInitialTwinkles(canvasWidth, canvasHeight),
    screenShakeIntensity: 0,
    screenShakeTimer: 0,
    starFlashAlpha: 0,
    obstacleSpawnTimer: 1.4,
    collectibleSpawnTimer: 0.45,
    powerupSpawnTimer: 8.5,
    nextEntityId: 1,
    ambientTrailTimer: 0,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();

  const canvasWidth = getConfig('baseCanvasWidth');
  const canvasHeight = getConfig('baseCanvasHeight');

  if (!stepperRef.current) {
    stepperRef.current = createFixedStepper(
      getConfig('stepMs'),
      getConfig('maxSubSteps'),
    );
  }

  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- ASSETS ---
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);

  // --- TOUCH & ANALOG INPUT ---
  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);
  const inputRef = useInput(canvasRef, true, {
    width: canvasWidth,
    height: canvasHeight,
  });

  // --- UI & OVERLAY STATES ---
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [assistOn, setAssistOn] = useState(false);
  const [skyTheme, setSkyTheme] = useState<SkyTheme>(readStoredTheme);

  const isGameMenuOpenRef = useRef(isGameMenuOpen);
  isGameMenuOpenRef.current = isGameMenuOpen;
  const isHowToPlayOpenRef = useRef(isHowToPlayOpen);
  isHowToPlayOpenRef.current = isHowToPlayOpen;
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;
  const skyThemeRef = useRef(skyTheme);
  skyThemeRef.current = skyTheme;
  const highScoreRef = useRef<number>(readStoredHighScore());

  // --- GLOBAL PAUSE / KEY TRACKING REFS ---
  const lastCancelRef = useRef(false);
  const lastDashKeyRef = useRef(false);
  const dashShiftHeldRef = useRef(false);

  // --- SIMULATION REF ---
  const simRef = useRef<SimState>(
    createInitialSim(canvasWidth, canvasHeight, 1, 0),
  );

  // --- HUD REACT MIRROR ---
  const [hud, setHud] = useState<HudSnapshot>({
    highScore: highScoreRef.current,
    comboMultiplier: 1,
    comboCount: 0,
    comboRatio: 0,
    activePowerup: null,
    dashReadyRatio: 1,
    dashCooldownSec: 0,
    launchLabel: '',
    maxCombo: 1,
    giftsCollected: 0,
    newBestAchieved: false,
    endlessMode: false,
  });
  const lastHudSyncRef = useRef(0);

  // --- GOOGLE FONTS LOAD ---
  useEffect(() => {
    const id = 'frost-dash-google-fonts';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@600;700;800&display=swap';
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, []);

  // Configure initial SFX volume
  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
  }, []);

  const initGameRef = useRef<() => void>(() => {});
  const statusForResumeRef = useRef<GameState['status']>('START');

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (statusForResumeRef.current === 'START') {
          initGameRef.current();
        }
      },
    });

  const startLevel = Math.min(initialLevel, TOTAL_CAMPAIGN_LEVELS);
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
    lives: getConfig('startingLives'),
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  statusForResumeRef.current = gameState.status;

  // Placed strictly AFTER useState declarations (no TS2448)
  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
      gameAudio.playVictoryFanfare();
    } else if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey =
      gameState.status !== 'START' || isGameMenuOpen || isHowToPlayOpen;
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status, isGameMenuOpen, isHowToPlayOpen]);

  // --- CENTRALIZED LIFECYCLE RESET ---
  const seedWelcomingGifts = useCallback(
    (sim: SimState) => {
      const giftW = getConfig('assetWrappedGiftWidth');
      const giftH = getConfig('assetWrappedGiftHeight');
      const caneW = getConfig('assetCandyCaneWidth');
      const caneH = getConfig('assetCandyCaneHeight');
      const startX = canvasWidth * 0.62;
      const baseY = canvasHeight * 0.42;
      for (let i = 0; i < 4; i += 1) {
        const isCane = i === 3;
        sim.collectibles.push({
          id: sim.nextEntityId++,
          kind: isCane ? 'candy_cane' : 'wrapped_gift',
          x: startX + i * 95,
          y: baseY - Math.sin((i / 3) * Math.PI) * 58,
          width: isCane ? caneW : giftW,
          height: isCane ? caneH : giftH,
          bobPhase: i * 0.8,
          attracted: false,
        });
      }
    },
    [canvasWidth, canvasHeight],
  );

  const resetGameState = useCallback(
    (level: number, score: number) => {
      const fresh = createInitialSim(canvasWidth, canvasHeight, level, score);
      seedWelcomingGifts(fresh);
      simRef.current = fresh;
      lastDashKeyRef.current = false;
      dashShiftHeldRef.current = false;
      lastHudSyncRef.current = 0;
      setHud({
        highScore: highScoreRef.current,
        comboMultiplier: 1,
        comboCount: 0,
        comboRatio: 0,
        activePowerup: null,
        dashReadyRatio: 1,
        dashCooldownSec: 0,
        launchLabel: '3',
        maxCombo: 1,
        giftsCollected: 0,
        newBestAchieved: false,
        endlessMode: false,
      });
    },
    [canvasWidth, canvasHeight, seedWelcomingGifts],
  );

  // Starts a run. Resets all per-run entities, timers, particles, and combos.
  const startRun = useCallback(
    (level: number, score: number) => {
      const clampedLevel = Math.max(1, Math.min(level, TOTAL_CAMPAIGN_LEVELS));
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      resetGameState(clampedLevel, score);
      setGameState({
        status: 'PLAYING',
        level: clampedLevel,
        score,
        lives: getConfig('startingLives'),
      });
      gameAudio.playConfirmSelect();
      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk, resetGameState],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);
  initGameRef.current = initGame;

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  const continueEndless = useCallback(() => {
    const sim = simRef.current;
    sim.endlessMode = true;
    sim.launchTimer = 1.2;
    sim.goBannerTimer = 0;
    sim.hazards = [];
    sim.sleigh.mercyTimer = 1.2;
    const nextLevel = computeCampaignLevel(sim.score, true);
    sim.level = nextLevel;
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setGameState((prev) => ({
      ...prev,
      status: 'PLAYING',
      level: nextLevel,
    }));
    gameAudio.playPowerupChime();
  }, []);

  const quitToMainMenu = useCallback(() => {
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setGameState((prev) => ({
      ...prev,
      status: 'START',
    }));
    gameAudio.playCrispClick();
  }, []);

  const toggleSkyTheme = useCallback(() => {
    setSkyTheme((prev) => {
      const next: SkyTheme = prev === 'night' ? 'aurora' : 'night';
      writeStoredTheme(next);
      return next;
    });
    gameAudio.playCrispClick();
  }, []);

  const toggleSfxMute = useCallback(() => {
    const nextMuted = gameAudio.toggleMute();
    setSfxMuted(nextMuted);
    if (!nextMuted) gameAudio.playCrispClick();
  }, []);

  const toggleMusicMute = useCallback(() => {
    setMusicMuted((prev) => !prev);
    gameAudio.playCrispClick();
  }, []);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in the URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      assetsReady &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame, assetsReady]);

  // Extra keyboard shortcuts: P (pause), M (mute all audio), T (sky theme), Shift (dash)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('input, textarea, select')) return;

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        dashShiftHeldRef.current = true;
      } else if (e.code === 'KeyP') {
        if (gameStateRef.current.status === 'PLAYING') {
          if (isHowToPlayOpenRef.current) {
            setIsHowToPlayOpen(false);
          } else {
            setIsGameMenuOpen((prev) => !prev);
          }
          gameAudio.playCrispClick();
        }
      } else if (e.code === 'KeyM') {
        setMusicMuted((prevMusic) => {
          const next = !prevMusic;
          gameAudio.setMuted(next);
          setSfxMuted(next);
          return next;
        });
      } else if (e.code === 'KeyT') {
        setSkyTheme((prev) => {
          const next: SkyTheme = prev === 'night' ? 'aurora' : 'night';
          writeStoredTheme(next);
          return next;
        });
        gameAudio.playCrispClick();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        dashShiftHeldRef.current = false;
      }
    };

    const onBlur = () => {
      dashShiftHeldRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // --- PARTICLE & POPUP HELPERS ---
  const spawnBurst = (
    sim: SimState,
    x: number,
    y: number,
    colors: string[],
    count: number,
    speed: number,
    shape: Particle['shape'] = 'circle',
  ) => {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const mag = speed * (0.45 + Math.random() * 0.75);
      const maxLife = 0.38 + Math.random() * 0.35;
      sim.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        size: shape === 'confetti' ? 5 + Math.random() * 4 : 3 + Math.random() * 4,
        color: colors[i % colors.length],
        alpha: 1,
        life: maxLife,
        maxLife,
        shape,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
      });
    }
  };

  const spawnFloatingText = (
    sim: SimState,
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1,
  ) => {
    sim.floatingTexts.push({
      x,
      y,
      vy: -78,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  };

  // --- SPAWNERS ---
  const spawnCollectibleFormation = (sim: SimState) => {
    const giftW = getConfig('assetWrappedGiftWidth');
    const giftH = getConfig('assetWrappedGiftHeight');
    const caneW = getConfig('assetCandyCaneWidth');
    const caneH = getConfig('assetCandyCaneHeight');
    const starW = getConfig('assetGoldenStarWidth');
    const starH = getConfig('assetGoldenStarHeight');

    const topSafe = getConfig('flightTopMargin') + 48;
    const bottomSafe = canvasHeight - getConfig('flightBottomMargin') - 72;
    const laneY = topSafe + Math.random() * (bottomSafe - topSafe);
    const startX = canvasWidth + 60;

    const roll = Math.random();
    if (roll < 0.2) {
      // High-value Golden Star arc flanked by Wrapped Gifts
      const arcY = clamp(laneY, topSafe + 40, bottomSafe - 60);
      sim.collectibles.push({
        id: sim.nextEntityId++,
        kind: 'wrapped_gift',
        x: startX,
        y: arcY + 46,
        width: giftW,
        height: giftH,
        bobPhase: 0,
        attracted: false,
      });
      sim.collectibles.push({
        id: sim.nextEntityId++,
        kind: 'golden_star',
        x: startX + 86,
        y: arcY - 26,
        width: starW,
        height: starH,
        bobPhase: 1.2,
        attracted: false,
      });
      sim.collectibles.push({
        id: sim.nextEntityId++,
        kind: 'wrapped_gift',
        x: startX + 172,
        y: arcY + 46,
        width: giftW,
        height: giftH,
        bobPhase: 2.4,
        attracted: false,
      });
    } else if (roll < 0.56) {
      // Sweeping ribbon of 4 Gifts ending in a Candy Cane
      const count = 4;
      const dir = laneY > canvasHeight * 0.45 ? -1 : 1;
      for (let i = 0; i < count; i += 1) {
        const isCane = i === count - 1;
        sim.collectibles.push({
          id: sim.nextEntityId++,
          kind: isCane ? 'candy_cane' : 'wrapped_gift',
          x: startX + i * 74,
          y: clamp(
            laneY + dir * Math.sin((i / (count - 1)) * Math.PI) * 65,
            topSafe,
            bottomSafe,
          ),
          width: isCane ? caneW : giftW,
          height: isCane ? caneH : giftH,
          bobPhase: i * 0.65,
          attracted: false,
        });
      }
    } else if (roll < 0.82) {
      // Candy Cane pair
      for (let i = 0; i < 2; i += 1) {
        sim.collectibles.push({
          id: sim.nextEntityId++,
          kind: 'candy_cane',
          x: startX + i * 82,
          y: clamp(laneY + (i === 0 ? -24 : 24), topSafe, bottomSafe),
          width: caneW,
          height: caneH,
          bobPhase: i * 1.1,
          attracted: false,
        });
      }
    } else {
      // Cozy cluster of 3 Wrapped Gifts
      for (let i = 0; i < 3; i += 1) {
        sim.collectibles.push({
          id: sim.nextEntityId++,
          kind: 'wrapped_gift',
          x: startX + i * 68,
          y: laneY,
          width: giftW,
          height: giftH,
          bobPhase: i * 0.7,
          attracted: false,
        });
      }
    }
  };

  const spawnPowerUp = (sim: SimState) => {
    const topSafe = getConfig('flightTopMargin') + 68;
    const bottomSafe = canvasHeight - getConfig('flightBottomMargin') - 95;
    const y = topSafe + Math.random() * (bottomSafe - topSafe);

    // Slightly favor Snowflake Shield when player has lost a heart
    let kind: PowerUpKind;
    const r = Math.random();
    if (sim.lives < getConfig('startingLives') && r < 0.48) {
      kind = 'shield';
    } else if (r < 0.34) {
      kind = 'shield';
    } else if (r < 0.68) {
      kind = 'magnet';
    } else {
      kind = 'boost';
    }

    const width =
      kind === 'shield'
        ? getConfig('assetPowerupShieldWidth')
        : kind === 'magnet'
          ? getConfig('assetPowerupMagnetWidth')
          : getConfig('assetPowerupBoostWidth');
    const height =
      kind === 'shield'
        ? getConfig('assetPowerupShieldHeight')
        : kind === 'magnet'
          ? getConfig('assetPowerupMagnetHeight')
          : getConfig('assetPowerupBoostHeight');

    sim.powerups.push({
      id: sim.nextEntityId++,
      kind,
      x: canvasWidth + 70,
      y,
      width,
      height,
      bobPhase: Math.random() * Math.PI * 2,
    });
  };

  const spawnHazard = (sim: SimState, scrollSpeed: number) => {
    // Prevent unfair overlapping right-edge spawns
    const hasRecentRightHazard = sim.hazards.some(
      (h) => h.kind !== 'falling_icicle' && h.x > canvasWidth - 220,
    );
    const difficulty = clamp(sim.score / getConfig('victoryScore'), 0, 1.6);
    const hazardSpeedMult = assistOnRef.current
      ? getConfig('assistHazardSpeedFactor')
      : 1;

    const topSafe = getConfig('flightTopMargin') + 52;
    const bottomSafe = canvasHeight - getConfig('flightBottomMargin') - 52;

    const allowSprite = sim.elapsed >= 5.5 || sim.score >= 250;
    const allowIcicle = sim.elapsed >= 8.5 || sim.score >= 450;

    const roll = Math.random();
    if (allowIcicle && roll < 0.24) {
      // Falling Icicle with clear top-edge warning chevron ahead of sleigh
      const icicleW = getConfig('assetFallingIcicleWidth');
      const icicleH = getConfig('assetFallingIcicleHeight');
      const targetX = clamp(
        sim.sleigh.x + 140 + Math.random() * (canvasWidth * 0.48),
        140,
        canvasWidth - 110,
      );
      // Avoid stacking two icicles right on top of each other
      const tooClose = sim.hazards.some(
        (h) => h.kind === 'falling_icicle' && Math.abs(h.x - targetX) < 110,
      );
      if (tooClose) return;
      const telegraph = getConfig('icicleTelegraphSeconds');
      sim.hazards.push({
        id: sim.nextEntityId++,
        kind: 'falling_icicle',
        x: targetX,
        y: -icicleH * 0.55,
        vx: -scrollSpeed * 0.14 * hazardSpeedMult,
        vy: getConfig('icicleFallSpeed') * (1 + difficulty * 0.22) * hazardSpeedMult,
        width: icicleW,
        height: icicleH,
        rotation: 0,
        wavePhase: 0,
        baseY: 0,
        throwTimer: 0,
        telegraphTimer: telegraph,
        telegraphMax: telegraph,
      });
      return;
    }

    if (hasRecentRightHazard) return;

    if (allowSprite && roll < 0.52) {
      // Weaving crystalline Frost Sprite
      const spriteW = getConfig('assetFrostSpriteWidth');
      const spriteH = getConfig('assetFrostSpriteHeight');
      const baseY = clamp(
        topSafe + 70 + Math.random() * (bottomSafe - topSafe - 140),
        topSafe + 70,
        bottomSafe - 80,
      );
      sim.hazards.push({
        id: sim.nextEntityId++,
        kind: 'frost_sprite',
        x: canvasWidth + spriteW,
        y: baseY,
        vx: -scrollSpeed * getConfig('frostSpriteSpeedFactor') * hazardSpeedMult,
        vy: 0,
        width: spriteW,
        height: spriteH,
        rotation: 0,
        wavePhase: Math.random() * Math.PI * 2,
        baseY,
        throwTimer: 1.05 + Math.random() * 0.9,
        telegraphTimer: 0,
        telegraphMax: 0,
      });
    } else if (roll < 0.78) {
      // Frosted Ice Pillar rising from the snowy rooftop edge
      const ratio = getConfig('assetIcePillarAspectRatio');
      const baseH = getConfig('assetIcePillarHeight');
      const h = baseH * (0.78 + Math.random() * 0.34);
      const w = h * ratio;
      sim.hazards.push({
        id: sim.nextEntityId++,
        kind: 'ice_pillar',
        x: canvasWidth + w,
        y: canvasHeight - h * 0.5,
        vx: -scrollSpeed * hazardSpeedMult,
        vy: 0,
        width: w,
        height: h,
        rotation: 0,
        wavePhase: 0,
        baseY: canvasHeight - h * 0.5,
        throwTimer: 0,
        telegraphTimer: 0,
        telegraphMax: 0,
      });
    } else {
      // Rolling Snowball hurtling horizontally
      const ballW = getConfig('assetRollingSnowballWidth');
      const ballH = getConfig('assetRollingSnowballHeight');
      const y = topSafe + 25 + Math.random() * (bottomSafe - topSafe - 55);
      sim.hazards.push({
        id: sim.nextEntityId++,
        kind: 'rolling_snowball',
        x: canvasWidth + ballW,
        y,
        vx:
          -(scrollSpeed + getConfig('snowballSpeedExtra')) * hazardSpeedMult,
        vy: (Math.random() - 0.5) * 32,
        width: ballW,
        height: ballH,
        rotation: 0,
        wavePhase: 0,
        baseY: y,
        throwTimer: 0,
        telegraphTimer: 0,
        telegraphMax: 0,
      });
    }
  };

  // --- MAIN UPDATE LOOP ---
  const update = (dt: number) => {
    const sim = simRef.current;

    // Keep gentle background snow drifting on title/end screens
    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpenRef.current ||
      isHowToPlayOpenRef.current
    ) {
      if (gameStateRef.current.status === 'START') {
        sim.scrollX = (sim.scrollX + 42 * dt) % canvasWidth;
        sim.sleigh.bobPhase += dt * 2.4;
        for (let i = 0; i < sim.snowflakes.length; i += 1) {
          const f = sim.snowflakes[i];
          f.y += f.speedY * 0.65 * dt;
          f.x += (f.driftX * 0.5 + Math.sin(f.phase + sim.sleigh.bobPhase) * 14) * dt;
          if (f.y > canvasHeight + 10) {
            f.y = -10;
            f.x = Math.random() * canvasWidth;
          }
          if (f.x < -10) f.x = canvasWidth + 10;
        }
      }
      return;
    }

    const input = inputRef.current;
    const touch = touchRef.current;
    const sleigh = sim.sleigh;
    sleigh.bobPhase += dt * 4.2;

    // --- READ UNIFIED STEERING (Keyboard + Analog FloatingStick + Desktop Mouse Drag) ---
    let moveX = (input.actions.right ? 1 : 0) - (input.actions.left ? 1 : 0);
    let moveY = (input.actions.down ? 1 : 0) - (input.actions.up ? 1 : 0);
    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    if (touch.stickActive) {
      const shaped = shapeStick(
        touch.stickX,
        touch.stickY,
        getConfig('touchDeadZone'),
        getConfig('touchSteerExpo'),
      );
      moveX = shaped.x;
      moveY = shaped.y;
    } else if (!touch.usingTouch && input.pointer.down && moveX === 0 && moveY === 0) {
      const dx = input.pointer.x - sleigh.x;
      const dy = input.pointer.y - sleigh.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        const mag = Math.min(1, dist / 110);
        moveX = (dx / dist) * mag;
        moveY = (dy / dist) * mag;
      }
    }

    // --- READ DASH INPUT (Edge-triggered Spacebar/Shift OR right-thumb TapButton) ---
    const dashKeyNow = input.actions.confirm || dashShiftHeldRef.current;
    let dashTriggered = false;
    if (dashKeyNow && !lastDashKeyRef.current) {
      dashTriggered = true;
    }
    lastDashKeyRef.current = dashKeyNow;

    if ((touch.taps.dash ?? 0) > 0) {
      touch.taps.dash = 0;
      dashTriggered = true;
    }

    // --- LAUNCH COUNTDOWN BEAT (1.65s safe gap before scroll/hazards begin) ---
    if (sim.launchTimer > 0) {
      const elapsedLaunch = getConfig('launchCountdownSeconds') - sim.launchTimer;
      sim.launchTimer = Math.max(0, sim.launchTimer - dt);
      const hasEarlyInput =
        elapsedLaunch >= 0.5 &&
        (Math.hypot(moveX, moveY) > 0.25 || dashTriggered);
      if (hasEarlyInput) {
        sim.launchTimer = 0;
      }
      if (sim.launchTimer <= 0) {
        sim.goBannerTimer = 0.65;
        gameAudio.playConfirmSelect();
      }
      // Subtle ambient scroll & snowfall while ready
      sim.scrollX = (sim.scrollX + 65 * dt) % canvasWidth;
      for (let i = 0; i < sim.snowflakes.length; i += 1) {
        const f = sim.snowflakes[i];
        f.y += f.speedY * dt;
        f.x += f.driftX * dt;
        if (f.y > canvasHeight + 10) {
          f.y = -10;
          f.x = Math.random() * canvasWidth;
        }
        if (f.x < -10) f.x = canvasWidth + 10;
      }
      // Update HUD launch label
      const secLeft = sim.launchTimer;
      const label =
        secLeft > 1.1
          ? '3'
          : secLeft > 0.55
            ? '2'
            : secLeft > 0
              ? '1'
              : 'FLY!';
      if (hud.launchLabel !== label) {
        setHud((prev) =>
          prev.launchLabel === label ? prev : {...prev, launchLabel: label},
        );
      }
      return;
    }

    if (sim.goBannerTimer > 0) {
      sim.goBannerTimer = Math.max(0, sim.goBannerTimer - dt);
    }

    sim.elapsed += dt;

    // --- FROST DASH TRIGGER ---
    if (dashTriggered && sleigh.dashCooldown <= 0) {
      sleigh.dashTimer = getConfig('dashDurationSeconds');
      sleigh.dashCooldown = getConfig('dashCooldownSeconds');
      const dashSpeed = getConfig('dashSpeedBoost');
      const dx = Math.hypot(moveX, moveY) > 0.15 ? moveX : 1;
      const dy = Math.hypot(moveX, moveY) > 0.15 ? moveY : 0;
      const len = Math.hypot(dx, dy) || 1;
      sleigh.vx = (dx / len) * dashSpeed;
      sleigh.vy = (dy / len) * dashSpeed;
      gameAudio.playRetroJump();
      // Expanding wind ring + crisp frost sparks
      sim.particles.push({
        x: sleigh.x - sleigh.width * 0.25,
        y: sleigh.y,
        vx: -140,
        vy: 0,
        size: 16,
        color: THEME.colors.glacialCyan,
        alpha: 0.9,
        life: 0.36,
        maxLife: 0.36,
        shape: 'ring',
        rotation: 0,
        vRot: 0,
      });
      spawnBurst(
        sim,
        sleigh.x - sleigh.width * 0.3,
        sleigh.y,
        [THEME.colors.glacialCyan, THEME.colors.goldBright, '#ffffff'],
        10,
        210,
        'diamond',
      );
    }

    // --- UPDATE TIMERS ---
    if (sleigh.dashTimer > 0) sleigh.dashTimer = Math.max(0, sleigh.dashTimer - dt);
    if (sleigh.dashCooldown > 0)
      sleigh.dashCooldown = Math.max(0, sleigh.dashCooldown - dt);
    if (sleigh.mercyTimer > 0)
      sleigh.mercyTimer = Math.max(0, sleigh.mercyTimer - dt);
    if (sleigh.shieldTimer > 0)
      sleigh.shieldTimer = Math.max(0, sleigh.shieldTimer - dt);
    if (sleigh.magnetTimer > 0)
      sleigh.magnetTimer = Math.max(0, sleigh.magnetTimer - dt);
    if (sleigh.boostTimer > 0)
      sleigh.boostTimer = Math.max(0, sleigh.boostTimer - dt);
    if (sim.screenShakeTimer > 0)
      sim.screenShakeTimer = Math.max(0, sim.screenShakeTimer - dt);
    if (sim.starFlashAlpha > 0)
      sim.starFlashAlpha = Math.max(0, sim.starFlashAlpha - dt * 1.9);

    if (sim.comboTimer > 0) {
      sim.comboTimer = Math.max(0, sim.comboTimer - dt);
      if (sim.comboTimer === 0) {
        sim.comboCount = 0;
        sim.comboMultiplier = 1;
      }
    }

    // --- SLEIGH MOVEMENT PHYSICS ---
    const maxSpeed =
      getConfig('sleighMaxSpeed') * (sleigh.boostTimer > 0 ? 1.18 : 1);
    const targetVx = moveX * maxSpeed;
    const targetVy = moveY * maxSpeed;

    if (sleigh.dashTimer <= 0) {
      const rateX =
        Math.abs(targetVx) > 0.01
          ? getConfig('sleighAccelRate')
          : getConfig('sleighDampingRate');
      const rateY =
        Math.abs(targetVy) > 0.01
          ? getConfig('sleighAccelRate')
          : getConfig('sleighDampingRate');
      sleigh.vx = approach(sleigh.vx, targetVx, rateX, dt);
      sleigh.vy = approach(sleigh.vy, targetVy, rateY, dt);
    }

    sleigh.x += sleigh.vx * dt;
    sleigh.y += sleigh.vy * dt;

    const minX = sleigh.width * 0.56;
    const maxX = canvasWidth - sleigh.width * 0.58;
    const minY = getConfig('flightTopMargin') + sleigh.height * 0.35;
    const maxY = canvasHeight - getConfig('flightBottomMargin') - sleigh.height * 0.25;
    sleigh.x = clamp(sleigh.x, minX, maxX);
    sleigh.y = clamp(sleigh.y, minY, maxY);

    const targetPitch = clamp(
      (sleigh.vy / maxSpeed) * getConfig('sleighMaxPitchRad'),
      -getConfig('sleighMaxPitchRad'),
      getConfig('sleighMaxPitchRad'),
    );
    sleigh.pitch = approach(sleigh.pitch, targetPitch, 14, dt);

    // --- PROGRESSIVE SCROLL VELOCITY ---
    const progressRatio = clamp(
      sim.score / getConfig('victoryScore') + sim.elapsed / 160,
      0,
      1.35,
    );
    const baseScroll =
      getConfig('baseScrollSpeed') +
      (getConfig('maxScrollSpeed') - getConfig('baseScrollSpeed')) *
        clamp(progressRatio, 0, 1);
    const scrollSpeed =
      baseScroll *
      (sleigh.boostTimer > 0 ? getConfig('boostScrollMultiplier') : 1) *
      (sleigh.dashTimer > 0 ? 1.25 : 1);

    sim.scrollX = (sim.scrollX + scrollSpeed * dt) % canvasWidth;

    // --- AMBIENT SLEIGH SPARKLE / AURORA WAKE ---
    sim.ambientTrailTimer -= dt;
    if (sim.ambientTrailTimer <= 0) {
      sim.ambientTrailTimer = sleigh.boostTimer > 0 ? 0.025 : 0.055;
      const tailX = sleigh.x - sleigh.width * 0.42;
      const tailY = sleigh.y + sleigh.height * 0.14;
      sim.particles.push({
        x: tailX,
        y: tailY + (Math.random() - 0.5) * 16,
        vx: -scrollSpeed * 0.55 - Math.random() * 55,
        vy: (Math.random() - 0.5) * 28,
        size: sleigh.boostTimer > 0 ? 5.5 + Math.random() * 3.5 : 2.6 + Math.random() * 2.2,
        color:
          sleigh.boostTimer > 0
            ? Math.random() < 0.5
              ? THEME.colors.auroraEmerald
              : THEME.colors.goldBright
            : THEME.colors.goldBurnished,
        alpha: sleigh.boostTimer > 0 ? 0.95 : 0.65,
        life: sleigh.boostTimer > 0 ? 0.45 : 0.32,
        maxLife: sleigh.boostTimer > 0 ? 0.45 : 0.32,
        shape: 'diamond',
        rotation: Math.random() * Math.PI,
        vRot: 3.5,
      });
    }

    // --- SPAWNING TIMERS ---
    sim.collectibleSpawnTimer -= dt;
    if (sim.collectibleSpawnTimer <= 0) {
      spawnCollectibleFormation(sim);
      const baseCol = getConfig('collectibleSpawnInterval');
      sim.collectibleSpawnTimer = Math.max(
        0.58,
        baseCol - progressRatio * 0.18 + Math.random() * 0.32,
      );
    }

    sim.obstacleSpawnTimer -= dt;
    if (sim.obstacleSpawnTimer <= 0) {
      spawnHazard(sim, scrollSpeed);
      const baseObs = getConfig('obstacleSpawnInterval');
      const minObs = getConfig('minObstacleSpawnInterval');
      const openingGrace = sim.elapsed < 22 ? 0.42 : 0;
      sim.obstacleSpawnTimer =
        Math.max(
          minObs,
          baseObs - (baseObs - minObs) * clamp(progressRatio, 0, 1),
        ) +
        openingGrace +
        Math.random() * 0.35;
    }

    sim.powerupSpawnTimer -= dt;
    if (sim.powerupSpawnTimer <= 0) {
      spawnPowerUp(sim);
      sim.powerupSpawnTimer =
        getConfig('powerupSpawnInterval') + Math.random() * 4.5;
    }

    // --- UPDATE COLLECTIBLES & PICKUP ---
    const pickupScale =
      getConfig('pickupRadiusScale') *
      (assistOnRef.current ? getConfig('assistPickupBonusScale') : 1);
    const sleighPickupR = Math.min(sleigh.width, sleigh.height) * 0.52 * pickupScale;
    const magnetRadius = getConfig('magnetPullRadius');
    const magnetSpeed = getConfig('magnetPullSpeed');
    const touchSoftRadius = getConfig('touchSoftMagnetRadius');
    const comboWindow =
      getConfig('comboWindowSeconds') *
      (assistOnRef.current ? getConfig('assistComboBonusScale') : 1);

    let scoreChanged = false;
    for (let i = sim.collectibles.length - 1; i >= 0; i -= 1) {
      const c = sim.collectibles[i];
      c.bobPhase += dt * 3.6;
      c.attracted = false;

      const dx = sleigh.x - c.x;
      const dy = sleigh.y - c.y;
      const dist = Math.hypot(dx, dy);

      if (sleigh.magnetTimer > 0 && dist < magnetRadius && dist > 1) {
        c.attracted = true;
        const pull = magnetSpeed * (1.2 - dist / (magnetRadius * 1.4));
        c.x += (dx / dist) * pull * dt;
        c.y += (dy / dist) * pull * dt;
      } else {
        c.x -= scrollSpeed * dt;
        // Subtle ergonomic touch nudge when flying right beside a gift on touch
        if (touch.usingTouch && dist < touchSoftRadius && dist > 1) {
          c.x += (dx / dist) * 145 * dt;
          c.y += (dy / dist) * 145 * dt;
        }
      }

      const itemR = Math.max(c.width, c.height) * 0.42 * pickupScale;
      if (Math.hypot(sleigh.x - c.x, sleigh.y - c.y) < sleighPickupR + itemR) {
        // Collected!
        sim.comboCount += 1;
        sim.comboTimer = comboWindow;
        const prevMult = sim.comboMultiplier;
        sim.comboMultiplier = computeComboMultiplier(sim.comboCount);
        if (sim.comboMultiplier > sim.maxCombo) {
          sim.maxCombo = sim.comboMultiplier;
        }
        sim.giftsCollected += 1;

        const basePts =
          c.kind === 'golden_star'
            ? getConfig('goldenStarPoints')
            : c.kind === 'candy_cane'
              ? getConfig('candyCanePoints')
              : getConfig('giftPoints');
        const boostBonus =
          sleigh.boostTimer > 0 ? getConfig('boostScoreMultiplier') : 1;
        const gained = Math.round(basePts * sim.comboMultiplier * boostBonus);
        sim.score += gained;
        scoreChanged = true;

        if (sim.score > highScoreRef.current) {
          highScoreRef.current = sim.score;
          sim.newBestAchieved = true;
          writeStoredHighScore(sim.score);
        }

        if (c.kind === 'golden_star') {
          sim.starFlashAlpha = 0.34;
          gameAudio.playLevelUpStinger();
          spawnBurst(
            sim,
            c.x,
            c.y,
            [THEME.colors.goldBright, THEME.colors.goldBurnished, '#ffffff'],
            18,
            260,
            'diamond',
          );
          spawnFloatingText(
            sim,
            c.x,
            c.y - 16,
            `+${gained} ★`,
            THEME.colors.goldBright,
            1.28,
          );
        } else {
          gameAudio.playCoinPickup();
          spawnBurst(
            sim,
            c.x,
            c.y,
            c.kind === 'candy_cane'
              ? [THEME.colors.crimsonGlow, '#ffffff', THEME.colors.auroraEmerald]
              : [THEME.colors.auroraEmerald, THEME.colors.crimsonGlow, THEME.colors.goldBright],
            12,
            190,
            'confetti',
          );
          spawnFloatingText(
            sim,
            c.x,
            c.y - 12,
            `+${gained}`,
            c.kind === 'candy_cane' ? '#ffd6e0' : THEME.colors.goldBright,
            1.02,
          );
        }

        if (sim.comboMultiplier > prevMult) {
          spawnFloatingText(
            sim,
            sleigh.x,
            sleigh.y - sleigh.height * 0.65,
            `x${sim.comboMultiplier} COMBO!`,
            THEME.colors.goldBright,
            1.2,
          );
        }

        sim.collectibles.splice(i, 1);
        continue;
      }

      if (c.x < -100) {
        sim.collectibles.splice(i, 1);
      }
    }

    // --- UPDATE POWER-UPS ---
    for (let i = sim.powerups.length - 1; i >= 0; i -= 1) {
      const p = sim.powerups[i];
      p.bobPhase += dt * 3.2;
      p.x -= scrollSpeed * 0.92 * dt;

      const dist = Math.hypot(sleigh.x - p.x, sleigh.y - p.y);
      if (dist < sleighPickupR + Math.max(p.width, p.height) * 0.45) {
        gameAudio.playPowerupChime();
        if (p.kind === 'shield') {
          sleigh.shieldTimer = getConfig('shieldDurationSeconds');
          spawnFloatingText(
            sim,
            p.x,
            p.y - 14,
            'SNOWFLAKE SHIELD!',
            THEME.colors.glacialCyan,
            1.15,
          );
          spawnBurst(
            sim,
            p.x,
            p.y,
            [THEME.colors.glacialCyan, '#ffffff', '#bae6fd'],
            16,
            230,
            'diamond',
          );
        } else if (p.kind === 'magnet') {
          sleigh.magnetTimer = getConfig('magnetDurationSeconds');
          spawnFloatingText(
            sim,
            p.x,
            p.y - 14,
            'GIFT MAGNET!',
            THEME.colors.goldBright,
            1.15,
          );
          spawnBurst(
            sim,
            p.x,
            p.y,
            [THEME.colors.crimsonGlow, THEME.colors.goldBright, '#ffffff'],
            16,
            230,
            'diamond',
          );
        } else {
          sleigh.boostTimer = getConfig('boostDurationSeconds');
          spawnFloatingText(
            sim,
            p.x,
            p.y - 14,
            'SPEED BOOST!',
            THEME.colors.auroraEmerald,
            1.18,
          );
          spawnBurst(
            sim,
            p.x,
            p.y,
            [THEME.colors.auroraEmerald, THEME.colors.goldBright, THEME.colors.glacialCyan],
            20,
            270,
            'diamond',
          );
        }
        sim.powerups.splice(i, 1);
        continue;
      }

      if (p.x < -100) {
        sim.powerups.splice(i, 1);
      }
    }

    // --- UPDATE HAZARDS & COLLISIONS ---
    const hazardScale = getConfig('hazardHitboxScale');
    const sleighHitHalfW = sleigh.width * 0.34;
    const sleighHitHalfH = sleigh.height * 0.31;
    let livesChanged = false;

    for (let i = sim.hazards.length - 1; i >= 0; i -= 1) {
      const h = sim.hazards[i];

      if (h.kind === 'falling_icicle') {
        if (h.telegraphTimer > 0) {
          h.telegraphTimer = Math.max(0, h.telegraphTimer - dt);
          h.x += h.vx * 0.2 * dt;
          continue;
        }
        h.x += h.vx * dt;
        h.y += h.vy * dt;
      } else if (h.kind === 'frost_sprite') {
        h.wavePhase += dt * 3.1;
        h.x += h.vx * dt;
        h.y = h.baseY + Math.sin(h.wavePhase) * getConfig('frostSpriteWaveAmp');
        h.throwTimer -= dt;
        if (
          h.throwTimer <= 0 &&
          h.x > sleigh.x + 180 &&
          h.x < canvasWidth - 60
        ) {
          h.throwTimer = getConfig('frostSpriteThrowCooldown');
          const ballW = getConfig('assetRollingSnowballWidth') * 0.85;
          const ballH = getConfig('assetRollingSnowballHeight') * 0.85;
          const hazardMult = assistOnRef.current
            ? getConfig('assistHazardSpeedFactor')
            : 1;
          sim.hazards.push({
            id: sim.nextEntityId++,
            kind: 'rolling_snowball',
            x: h.x - h.width * 0.45,
            y: h.y,
            vx: -(scrollSpeed + getConfig('snowballSpeedExtra') * 1.1) * hazardMult,
            vy: clamp((sleigh.y - h.y) * 0.32, -85, 85),
            width: ballW,
            height: ballH,
            rotation: 0,
            wavePhase: 0,
            baseY: h.y,
            throwTimer: 0,
            telegraphTimer: 0,
            telegraphMax: 0,
          });
          spawnBurst(
            sim,
            h.x - h.width * 0.4,
            h.y,
            [THEME.colors.glacialCyan, '#e0f2fe'],
            7,
            130,
            'circle',
          );
        }
      } else if (h.kind === 'rolling_snowball') {
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rotation -= 6.5 * dt;
      } else {
        // ice_pillar
        h.x += h.vx * dt;
      }

      // Cull off-screen hazards
      if (
        h.x < -h.width - 120 ||
        h.y > canvasHeight + h.height + 80 ||
        h.y < -h.height - 160
      ) {
        sim.hazards.splice(i, 1);
        continue;
      }

      // Forgiving 75% trimmed AABB collision check
      const hHalfW = h.width * 0.5 * hazardScale;
      const hHalfH = h.height * 0.5 * hazardScale;
      const overlapped =
        Math.abs(sleigh.x - h.x) < sleighHitHalfW + hHalfW &&
        Math.abs(sleigh.y - h.y) < sleighHitHalfH + hHalfH;

      if (!overlapped) continue;

      // Sleigh Speed Boost obstacle-shattering aura!
      if (sleigh.boostTimer > 0) {
        const shatterPts = getConfig('shatterBonusPoints');
        sim.score += shatterPts;
        scoreChanged = true;
        if (sim.score > highScoreRef.current) {
          highScoreRef.current = sim.score;
          sim.newBestAchieved = true;
          writeStoredHighScore(sim.score);
        }
        gameAudio.playChiptuneExplosion();
        sim.screenShakeIntensity = 6;
        sim.screenShakeTimer = 0.16;
        spawnBurst(
          sim,
          h.x,
          h.y,
          [THEME.colors.glacialCyan, THEME.colors.auroraEmerald, '#ffffff'],
          16,
          290,
          'diamond',
        );
        spawnFloatingText(
          sim,
          h.x,
          h.y - 16,
          `SHATTER +${shatterPts}`,
          THEME.colors.auroraEmerald,
          1.12,
        );
        sim.hazards.splice(i, 1);
        continue;
      }

      // Frost Dash invulnerability or active Mercy Frames
      if (sleigh.dashTimer > 0 || sleigh.mercyTimer > 0) {
        continue;
      }

      // Snowflake Shield absorbs the hit cleanly!
      if (sleigh.shieldTimer > 0) {
        sleigh.shieldTimer = 0;
        sleigh.mercyTimer = 1.05;
        gameAudio.playShieldBlock();
        sim.screenShakeIntensity = 7;
        sim.screenShakeTimer = 0.2;
        spawnBurst(
          sim,
          sleigh.x,
          sleigh.y,
          [THEME.colors.glacialCyan, '#ffffff', '#bae6fd'],
          20,
          280,
          'diamond',
        );
        spawnFloatingText(
          sim,
          sleigh.x,
          sleigh.y - 26,
          'SHIELD BLOCKED!',
          THEME.colors.glacialCyan,
          1.15,
        );
        sim.hazards.splice(i, 1);
        continue;
      }

      // Take damage (lose 1 heart, reset combo, grant mercy frames, clear nearby overlapping projectiles)
      sim.lives = Math.max(0, sim.lives - 1);
      livesChanged = true;
      sim.comboCount = 0;
      sim.comboMultiplier = 1;
      sim.comboTimer = 0;
      sleigh.mercyTimer = getConfig('mercyFramesSeconds');
      sim.screenShakeIntensity = 12;
      sim.screenShakeTimer = 0.34;
      gameAudio.playGeneralDamage();

      spawnBurst(
        sim,
        h.x,
        h.y,
        [THEME.colors.glacialCyan, THEME.colors.crimsonGlow, '#ffffff'],
        22,
        290,
        'diamond',
      );
      spawnFloatingText(
        sim,
        sleigh.x,
        sleigh.y - 24,
        '-1 HEART',
        THEME.colors.crimsonGlow,
        1.18,
      );

      // Clear overlapping hazard & any immediate nearby projectiles so chain hits cannot occur
      sim.hazards.splice(i, 1);
      for (let j = sim.hazards.length - 1; j >= 0; j -= 1) {
        const other = sim.hazards[j];
        if (
          other.kind !== 'ice_pillar' &&
          Math.hypot(other.x - sleigh.x, other.y - sleigh.y) < 165
        ) {
          sim.hazards.splice(j, 1);
        }
      }

      if (sim.lives <= 0) {
        setGameState((prev) => ({
          ...prev,
          status: 'GAME_OVER',
          score: sim.score,
          lives: 0,
        }));
        setHud((prev) => ({
          ...prev,
          highScore: highScoreRef.current,
          maxCombo: sim.maxCombo,
          giftsCollected: sim.giftsCollected,
          newBestAchieved: sim.newBestAchieved,
          comboMultiplier: 1,
          comboCount: 0,
          comboRatio: 0,
          activePowerup: null,
        }));
        return;
      }
      break;
    }

    // --- UPDATE PARTICLES, FLOATING TEXTS & SNOW ---
    for (let i = sim.particles.length - 1; i >= 0; i -= 1) {
      const p = sim.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        sim.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.shape === 'confetti') {
        p.vy += 210 * dt;
      } else if (p.shape === 'ring') {
        p.size += 185 * dt;
      }
      p.rotation += p.vRot * dt;
      p.alpha = clamp(p.life / p.maxLife, 0, 1);
    }

    for (let i = sim.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = sim.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        sim.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.25, dt);
    }

    for (let i = 0; i < sim.snowflakes.length; i += 1) {
      const f = sim.snowflakes[i];
      const parallax = f.foreground ? 0.42 : 0.18;
      f.y += f.speedY * dt;
      f.x +=
        (f.driftX - scrollSpeed * parallax + Math.sin(f.phase + sim.elapsed * 2) * 16) *
        dt;
      if (f.y > canvasHeight + 10) {
        f.y = -10;
        f.x = Math.random() * canvasWidth;
      }
      if (f.x < -12) {
        f.x = canvasWidth + 12;
        f.y = Math.random() * canvasHeight;
      }
    }

    // --- CHECK VICTORY CONDITION (5,000 pts campaign completion -> direct VICTORY) ---
    if (!sim.endlessMode && sim.score >= getConfig('victoryScore')) {
      setGameState((prev) => ({
        ...prev,
        status: 'VICTORY',
        score: sim.score,
        level: TOTAL_CAMPAIGN_LEVELS,
        lives: sim.lives,
      }));
      setHud((prev) => ({
        ...prev,
        highScore: highScoreRef.current,
        maxCombo: sim.maxCombo,
        giftsCollected: sim.giftsCollected,
        newBestAchieved: sim.newBestAchieved,
        comboMultiplier: sim.comboMultiplier,
        comboCount: sim.comboCount,
        comboRatio: 0,
        launchLabel: '',
      }));
      return;
    }

    // --- SYNC DISCRETE GAMESTATE (SCORE / LIVES / LEVEL) ---
    const computedLevel = computeCampaignLevel(sim.score, sim.endlessMode);
    if (scoreChanged || livesChanged || computedLevel !== sim.level) {
      sim.level = computedLevel;
      setGameState((prev) => {
        if (
          prev.score === sim.score &&
          prev.lives === sim.lives &&
          prev.level === sim.level
        ) {
          return prev;
        }
        return {
          ...prev,
          score: sim.score,
          lives: sim.lives,
          level: sim.level,
        };
      });
    }

    // --- THROTTLED HUD SYNC (~12 Hz max for progress bars & cooldown ring) ---
    const now = performance.now();
    if (now - lastHudSyncRef.current >= 80) {
      lastHudSyncRef.current = now;
      let activePowerup: HudSnapshot['activePowerup'] = null;
      if (sleigh.boostTimer > 0) {
        activePowerup = {
          kind: 'boost',
          label: 'Boost',
          ratio: clamp(sleigh.boostTimer / getConfig('boostDurationSeconds'), 0, 1),
          secondsLeft: Math.ceil(sleigh.boostTimer),
        };
      } else if (sleigh.magnetTimer > 0) {
        activePowerup = {
          kind: 'magnet',
          label: 'Magnet',
          ratio: clamp(sleigh.magnetTimer / getConfig('magnetDurationSeconds'), 0, 1),
          secondsLeft: Math.ceil(sleigh.magnetTimer),
        };
      } else if (sleigh.shieldTimer > 0) {
        activePowerup = {
          kind: 'shield',
          label: 'Shield',
          ratio: clamp(sleigh.shieldTimer / getConfig('shieldDurationSeconds'), 0, 1),
          secondsLeft: Math.ceil(sleigh.shieldTimer),
        };
      }

      const dashMax = Math.max(0.01, getConfig('dashCooldownSeconds'));
      const dashReadyRatio = clamp(1 - sleigh.dashCooldown / dashMax, 0, 1);
      const launchLabel = sim.goBannerTimer > 0 ? 'FLY!' : '';

      setHud({
        highScore: highScoreRef.current,
        comboMultiplier: sim.comboMultiplier,
        comboCount: sim.comboCount,
        comboRatio: clamp(sim.comboTimer / Math.max(0.1, comboWindow), 0, 1),
        activePowerup,
        dashReadyRatio,
        dashCooldownSec: Number(sleigh.dashCooldown.toFixed(1)),
        launchLabel,
        maxCombo: sim.maxCombo,
        giftsCollected: sim.giftsCollected,
        newBestAchieved: sim.newBestAchieved,
        endlessMode: sim.endlessMode,
      });
    }
  };

  // --- CANVAS RENDERING ---
  const draw = (ctx: CanvasRenderingContext2D) => {
    prepareCanvas(ctx, canvasWidth, canvasHeight);
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const sim = simRef.current;
    if (!sim) return;

    ctx.save();
    if (sim.screenShakeTimer > 0) {
      const mag = sim.screenShakeIntensity * (sim.screenShakeTimer / 0.34);
      const sx = (Math.random() - 0.5) * mag * 2;
      const sy = (Math.random() - 0.5) * mag * 2;
      ctx.translate(sx, sy);
    }

    // 1. HORIZONTALLY SCROLLING VILLAGE BACKDROP (exact 1376x768 aspect ratio)
    const bgImg = assets['bg_christmas_village'];
    const bgW = getConfig('assetBgVillageWidth');
    const bgH = getConfig('assetBgVillageHeight');
    const bgOffset = (sim.scrollX * 0.48) % bgW;

    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.drawImage(bgImg, -bgOffset, 0, bgW, bgH);
      ctx.drawImage(bgImg, bgW - bgOffset, 0, bgW, bgH);
    } else {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
      skyGrad.addColorStop(0, THEME.colors.midnightDeep);
      skyGrad.addColorStop(0.65, THEME.colors.midnightMid);
      skyGrad.addColorStop(1, '#1e325c');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    // 2. DUAL FESTIVE SKY THEME OVERLAY (Shimmering Aurora ribbons vs Starlight twinkles)
    const timeSec = performance.now() * 0.001;
    if (skyThemeRef.current === 'aurora') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bands = [
        {yBase: 118, amp: 34, freq: 0.0042, speed: 0.75, color: 'rgba(52, 211, 153, 0.22)', h: 120},
        {yBase: 175, amp: 42, freq: 0.0033, speed: 0.55, color: 'rgba(111, 231, 255, 0.19)', h: 105},
        {yBase: 92, amp: 28, freq: 0.0051, speed: 0.92, color: 'rgba(129, 140, 248, 0.18)', h: 90},
      ];
      for (const band of bands) {
        const grad = ctx.createLinearGradient(
          0,
          band.yBase - band.h * 0.6,
          0,
          band.yBase + band.h,
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.45, band.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, band.yBase + band.h);
        for (let x = 0; x <= canvasWidth; x += 44) {
          const wave =
            Math.sin(x * band.freq + timeSec * band.speed) * band.amp +
            Math.cos(x * band.freq * 1.9 - timeSec * band.speed * 0.7) *
              (band.amp * 0.45);
          ctx.lineTo(x, band.yBase + wave);
        }
        ctx.lineTo(canvasWidth, band.yBase + band.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Twinkling storybook stars across upper sky
    for (let i = 0; i < sim.twinkles.length; i += 1) {
      const s = sim.twinkles[i];
      const twinkleAlpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * s.speed + s.phase));
      ctx.fillStyle = `rgba(255, 242, 200, ${twinkleAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(0.5, s.r), 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. BACKGROUND SNOWFLAKES
    for (let i = 0; i < sim.snowflakes.length; i += 1) {
      const f = sim.snowflakes[i];
      if (f.foreground) continue;
      ctx.fillStyle = `rgba(235, 246, 255, ${f.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, Math.max(0.5, f.r), 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. MAGNET GOLDEN TETHER ARCS (behind sleigh & collectibles)
    if (sim.sleigh.magnetTimer > 0) {
      ctx.save();
      for (let i = 0; i < sim.collectibles.length; i += 1) {
        const c = sim.collectibles[i];
        if (!c.attracted) continue;
        const midX = (sim.sleigh.x + c.x) * 0.5;
        const midY = (sim.sleigh.y + c.y) * 0.5 - 26;
        ctx.strokeStyle = 'rgba(255, 226, 138, 0.78)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(sim.sleigh.x, sim.sleigh.y);
        ctx.quadraticCurveTo(midX, midY, c.x, c.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. COLLECTIBLES (Wrapped Gift, Candy Cane, Golden Star)
    for (let i = 0; i < sim.collectibles.length; i += 1) {
      const c = sim.collectibles[i];
      const bobY = Math.sin(c.bobPhase) * 6;
      const cy = c.y + bobY;
      const glowR = Math.max(12, Math.max(c.width, c.height) * 0.72);

      // Luminous festive halo for instant contrast against night sky
      if (Number.isFinite(c.x) && Number.isFinite(cy)) {
        const halo = ctx.createRadialGradient(c.x, cy, 4, c.x, cy, glowR);
        if (c.kind === 'golden_star') {
          halo.addColorStop(0, 'rgba(255, 226, 138, 0.65)');
          halo.addColorStop(1, 'rgba(244, 190, 73, 0)');
        } else if (c.kind === 'candy_cane') {
          halo.addColorStop(0, 'rgba(255, 110, 130, 0.45)');
          halo.addColorStop(1, 'rgba(214, 40, 57, 0)');
        } else {
          halo.addColorStop(0, 'rgba(255, 215, 120, 0.42)');
          halo.addColorStop(1, 'rgba(52, 211, 153, 0)');
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(c.x, cy, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(c.x, cy);
      if (c.kind === 'candy_cane') {
        ctx.rotate(Math.sin(c.bobPhase * 0.8) * 0.14);
      } else if (c.kind === 'golden_star') {
        ctx.rotate(Math.sin(c.bobPhase * 0.6) * 0.12);
      }
      drawAsset(
        ctx,
        assets[c.kind],
        -c.width * 0.5,
        -c.height * 0.5,
        c.width,
        c.height,
        (fCtx) => {
          fCtx.fillStyle =
            c.kind === 'golden_star'
              ? THEME.colors.goldBright
              : c.kind === 'candy_cane'
                ? THEME.colors.crimsonGlow
                : THEME.colors.auroraEmerald;
          fCtx.beginPath();
          fCtx.arc(0, 0, Math.max(8, c.width * 0.4), 0, Math.PI * 2);
          fCtx.fill();
        },
      );
      ctx.restore();
    }

    // 6. POWER-UPS (Snowflake Shield, Gift Magnet, Sleigh Speed Boost)
    for (let i = 0; i < sim.powerups.length; i += 1) {
      const p = sim.powerups[i];
      const py = p.y + Math.sin(p.bobPhase) * 8;
      const pulse = 1 + Math.sin(p.bobPhase * 1.8) * 0.06;
      const glowR = Math.max(20, Math.max(p.width, p.height) * 0.88);
      const assetKey =
        p.kind === 'shield'
          ? 'powerup_shield'
          : p.kind === 'magnet'
            ? 'powerup_magnet'
            : 'powerup_boost';

      if (Number.isFinite(p.x) && Number.isFinite(py)) {
        const halo = ctx.createRadialGradient(p.x, py, 6, p.x, py, glowR);
        if (p.kind === 'shield') {
          halo.addColorStop(0, 'rgba(111, 231, 255, 0.72)');
          halo.addColorStop(1, 'rgba(111, 231, 255, 0)');
        } else if (p.kind === 'magnet') {
          halo.addColorStop(0, 'rgba(255, 200, 90, 0.68)');
          halo.addColorStop(1, 'rgba(214, 40, 57, 0)');
        } else {
          halo.addColorStop(0, 'rgba(52, 211, 153, 0.72)');
          halo.addColorStop(1, 'rgba(244, 190, 73, 0)');
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, py, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(p.x, py);
      ctx.scale(pulse, pulse);
      drawAsset(
        ctx,
        assets[assetKey],
        -p.width * 0.5,
        -p.height * 0.5,
        p.width,
        p.height,
        (fCtx) => {
          fCtx.fillStyle = THEME.colors.glacialCyan;
          fCtx.beginPath();
          fCtx.arc(0, 0, Math.max(10, p.width * 0.42), 0, Math.PI * 2);
          fCtx.fill();
        },
      );
      ctx.restore();
    }

    // 7. HAZARDS (Ice Pillar, Rolling Snowball, Falling Icicle + Telegraph, Frost Sprite)
    for (let i = 0; i < sim.hazards.length; i += 1) {
      const h = sim.hazards[i];

      if (h.kind === 'falling_icicle' && h.telegraphTimer > 0) {
        // Clear pulsing top-edge warning chevron telegraph (0.8s before drop)
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 22);
        ctx.save();
        // Faint vertical drop guide line
        ctx.strokeStyle = `rgba(111, 231, 255, ${(0.22 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(h.x, 42);
        ctx.lineTo(h.x, canvasHeight * 0.72);
        ctx.stroke();
        ctx.setLineDash([]);

        // Warning badge at top edge
        ctx.translate(h.x, 34);
        ctx.fillStyle = `rgba(214, 40, 57, ${(0.85 * pulse + 0.15).toFixed(2)})`;
        ctx.strokeStyle = THEME.colors.glacialCyan;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 22);
        ctx.lineTo(-20, -14);
        ctx.lineTo(20, -14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `700 18px ${THEME.fontDisplay}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, -1);
        ctx.restore();
        continue;
      }

      ctx.save();
      ctx.translate(h.x, h.y);

      // Subtle icy hazard glint halo for immediate visual affordance
      const auraR = Math.max(16, Math.min(h.width, h.height) * 0.65);
      if (Number.isFinite(h.x) && Number.isFinite(h.y)) {
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, auraR);
        aura.addColorStop(0, 'rgba(111, 231, 255, 0.32)');
        aura.addColorStop(1, 'rgba(46, 139, 192, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      if (h.kind === 'rolling_snowball') {
        ctx.rotate(h.rotation);
      } else if (h.kind === 'frost_sprite') {
        // Frost Sprite asset natively faces right (3 o'clock); flip horizontally to face left!
        ctx.scale(-1, 1);
      }

      drawAsset(
        ctx,
        assets[h.kind],
        -h.width * 0.5,
        -h.height * 0.5,
        h.width,
        h.height,
        (fCtx) => {
          fCtx.fillStyle = THEME.colors.glacialCyan;
          fCtx.strokeStyle = '#ffffff';
          fCtx.lineWidth = 2;
          if (h.kind === 'frost_sprite') {
            fCtx.beginPath();
            fCtx.moveTo(0, -h.height * 0.45);
            fCtx.lineTo(h.width * 0.45, 0);
            fCtx.lineTo(0, h.height * 0.45);
            fCtx.lineTo(-h.width * 0.45, 0);
            fCtx.closePath();
            fCtx.fill();
            fCtx.stroke();
          } else {
            fCtx.fillRect(-h.width * 0.4, -h.height * 0.45, h.width * 0.8, h.height * 0.9);
          }
        },
      );
      ctx.restore();
    }

    // 8. SANTA'S SLEIGH (with lantern glow, pitch tilt, Dash stretch, Shield halo, Boost aura)
    const sleigh = sim.sleigh;
    const isMercyBlink =
      sleigh.mercyTimer > 0 && Math.floor(sleigh.mercyTimer * 14) % 2 === 0;
    const sleighBobY =
      gameStateRef.current.status === 'START' || sim.launchTimer > 0
        ? Math.sin(sleigh.bobPhase) * 9
        : 0;
    const drawSleighY = sleigh.y + sleighBobY;

    ctx.save();
    ctx.translate(sleigh.x, drawSleighY);
    ctx.rotate(sleigh.pitch);

    if (sleigh.dashTimer > 0) {
      ctx.scale(1.18, 0.9);
    }

    if (isMercyBlink) {
      ctx.globalAlpha = 0.48;
    }

    // Warm golden brass lantern glow at the sleigh's front prow
    const lanternX = sleigh.width * 0.44;
    const lanternY = -sleigh.height * 0.04;
    const lanternGrad = ctx.createRadialGradient(
      lanternX,
      lanternY,
      2,
      lanternX,
      lanternY,
      58,
    );
    lanternGrad.addColorStop(0, 'rgba(255, 226, 138, 0.78)');
    lanternGrad.addColorStop(0.45, 'rgba(255, 183, 77, 0.28)');
    lanternGrad.addColorStop(1, 'rgba(255, 183, 77, 0)');
    ctx.fillStyle = lanternGrad;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 58, 0, Math.PI * 2);
    ctx.fill();

    // Sleigh Speed Boost radiant aurora aura
    if (sleigh.boostTimer > 0) {
      const boostR = sleigh.width * 0.68;
      const boostGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, boostR);
      boostGrad.addColorStop(0, 'rgba(52, 211, 153, 0.28)');
      boostGrad.addColorStop(0.7, 'rgba(244, 190, 73, 0.34)');
      boostGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = boostGrad;
      ctx.beginPath();
      ctx.arc(0, 0, boostR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gift Magnet pulsing ring
    if (sleigh.magnetTimer > 0) {
      const pulseR = sleigh.width * 0.58 + ((timeSec * 55) % 28);
      ctx.strokeStyle = 'rgba(255, 226, 138, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0, pulseR), 0, Math.PI * 2);
      ctx.stroke();
    }

    drawAsset(
      ctx,
      assets['santa_sleigh'],
      -sleigh.width * 0.5,
      -sleigh.height * 0.5,
      sleigh.width,
      sleigh.height,
      (fCtx) => {
        fCtx.fillStyle = THEME.colors.crimsonWarm;
        fCtx.strokeStyle = THEME.colors.goldBurnished;
        fCtx.lineWidth = 3;
        fCtx.fillRect(
          -sleigh.width * 0.45,
          -sleigh.height * 0.35,
          sleigh.width * 0.9,
          sleigh.height * 0.7,
        );
        fCtx.strokeRect(
          -sleigh.width * 0.45,
          -sleigh.height * 0.35,
          sleigh.width * 0.9,
          sleigh.height * 0.7,
        );
      },
    );

    // Snowflake Shield translucent spinning frost halo
    if (sleigh.shieldTimer > 0) {
      const shieldR = Math.max(sleigh.width, sleigh.height) * 0.58;
      const blinkWarning =
        sleigh.shieldTimer < 2 && Math.floor(timeSec * 12) % 2 === 0;
      ctx.save();
      ctx.globalAlpha = blinkWarning ? 0.35 : 0.85;
      ctx.rotate(timeSec * 1.8);
      ctx.strokeStyle = THEME.colors.glacialCyan;
      ctx.fillStyle = 'rgba(111, 231, 255, 0.14)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0, shieldR), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Six icy crystal spokes around the halo rim
      for (let k = 0; k < 6; k += 1) {
        const a = (Math.PI * 2 * k) / 6;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(
          Math.cos(a) * shieldR,
          Math.sin(a) * shieldR,
          3.8,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();

    // 9. PARTICLES (Confetti, Diamond Sparkles, Frost Shards, Wind Rings)
    for (let i = 0; i < sim.particles.length; i += 1) {
      const p = sim.particles[i];
      ctx.save();
      ctx.globalAlpha = clamp(p.alpha, 0, 1);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          Math.max(0, p.size * 0.45),
          Math.max(0, p.size),
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      } else if (p.shape === 'diamond') {
        ctx.fillStyle = p.color;
        const s = Math.max(1, p.size);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.65, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.65, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'confetti') {
        ctx.fillStyle = p.color;
        const s = Math.max(1, p.size);
        ctx.fillRect(-s * 0.6, -s * 0.35, s * 1.2, s * 0.7);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.5, p.size), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10. FOREGROUND SNOWFLAKES
    for (let i = 0; i < sim.snowflakes.length; i += 1) {
      const f = sim.snowflakes[i];
      if (!f.foreground) continue;
      ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, Math.max(0.5, f.r), 0, Math.PI * 2);
      ctx.fill();
    }

    // 11. FLOATING SCORE & EVENT POPUPS
    for (let i = 0; i < sim.floatingTexts.length; i += 1) {
      const ft = sim.floatingTexts[i];
      const alpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(24 * ft.scale)}px ${THEME.fontDisplay}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(9, 17, 38, 0.9)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 12. GOLDEN STAR CELEBRATORY FLASH
    if (sim.starFlashAlpha > 0.005) {
      ctx.fillStyle = `rgba(255, 226, 138, ${sim.starFlashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    ctx.restore();
  };

  // --- REF-CACHED GAME LOOP ---
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;
    const loop = (time: number) => {
      // --- GLOBAL PAUSE / ESCAPE LOGIC ---
      if (inputRef.current) {
        const cancelPressed = inputRef.current.actions.cancel;
        if (cancelPressed && !lastCancelRef.current) {
          const currentStatus = gameStateRef.current.status;
          if (isHowToPlayOpenRef.current) {
            setIsHowToPlayOpen(false);
          } else if (currentStatus === 'PLAYING') {
            setIsGameMenuOpen((prev) => !prev);
            gameAudio.playCrispClick();
          } else if (currentStatus === 'START') {
            exitChat({}).catch(() => {});
          } else if (
            ['GAME_OVER', 'VICTORY', 'LEVEL_COMPLETE'].includes(currentStatus)
          ) {
            setGameState((prev) => ({...prev, status: 'START'}));
          }
        }
        lastCancelRef.current = cancelPressed;
      }

      stepperRef.current?.(time, (dt) => updateRef.current(dt));

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isGameMenuOpen && !isHowToPlayOpen;

  const livesCount =
    typeof gameState.lives === 'number'
      ? gameState.lives
      : getConfig('startingLives');
  const maxLives = getConfig('startingLives');

  // Cooldown SVG ring geometry for right-thumb Dash button
  const ringRadius = 28;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = ringCircumference * (1 - hud.dashReadyRatio);
  const dashReady = hud.dashReadyRatio >= 0.99;

  return (
    <div
      className="fixed inset-0 w-screen h-screen overflow-hidden touch-none flex flex-col bg-[#091126] text-slate-50 select-none"
      style={{fontFamily: THEME.fontBody}}>
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#091126] text-amber-200 gap-3">
          <Sparkles className="w-10 h-10 text-amber-300 animate-pulse" />
          <div
            className="text-xl font-bold tracking-wide"
            style={{fontFamily: THEME.fontDisplay}}>
            Preparing Santa&apos;s Sleigh...
          </div>
        </div>
      )}

      <BackgroundMusic
        url={BACKGROUND_MUSIC_URL}
        isPlaying={isMusicPlaying}
        isMuted={musicMuted}
        volume={getConfig('defaultMusicVolume')}
      />

      {/* COMPACT DEDICATED TOP HUD HEADER (Zero overlap with gameplay canvas; top-right exclusive to Menu) */}
      <header className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 bg-[#0b142c]/95 border-b border-amber-300/25 z-20 shrink-0">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
          {/* Score & High Score */}
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#162447] border border-amber-300/35 text-[10px] sm:text-xs font-bold whitespace-nowrap">
            <Star className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="text-amber-200">{gameState.score.toLocaleString()}</span>
            <span className="text-slate-400 max-[400px]:hidden">
              / {hud.endlessMode ? '∞' : getConfig('victoryScore').toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#132043] border border-slate-500/30 text-[10px] sm:text-xs font-semibold text-slate-200 whitespace-nowrap">
            <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="max-[400px]:hidden text-slate-400">Best</span>
            <span>{hud.highScore.toLocaleString()}</span>
          </div>

          {/* Hearts */}
          <div
            className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#162447] border border-rose-400/35 whitespace-nowrap"
            aria-label={`Hearts: ${livesCount} of ${maxLives}`}>
            {Array.from({length: maxLives}).map((_, idx) => (
              <Heart
                key={idx}
                className={`w-3.5 h-3.5 ${
                  idx < livesCount
                    ? 'text-rose-500 fill-rose-500'
                    : 'text-slate-600'
                }`}
              />
            ))}
          </div>

          {/* Combo Streak Badge */}
          {hud.comboMultiplier > 1 && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-300/60 text-[10px] sm:text-xs font-extrabold text-amber-200 whitespace-nowrap">
              <span>x{hud.comboMultiplier}</span>
              <span className="w-7 h-1.5 rounded-full bg-slate-800 overflow-hidden inline-block">
                <span
                  className="block h-full bg-amber-300"
                  style={{width: `${Math.round(hud.comboRatio * 100)}%`}}
                />
              </span>
            </div>
          )}

          {/* Active Power-Up Countdown Pill */}
          {hud.activePowerup && (
            <div
              className={`flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-xs font-bold whitespace-nowrap ${
                hud.activePowerup.kind === 'shield'
                  ? 'bg-cyan-500/20 border-cyan-300/60 text-cyan-200'
                  : hud.activePowerup.kind === 'magnet'
                    ? 'bg-amber-500/20 border-amber-300/60 text-amber-200'
                    : 'bg-emerald-500/20 border-emerald-300/60 text-emerald-200'
              }`}>
              {hud.activePowerup.kind === 'shield' ? (
                <Shield className="w-3 h-3 shrink-0" />
              ) : hud.activePowerup.kind === 'boost' ? (
                <Zap className="w-3 h-3 shrink-0" />
              ) : (
                <Sparkles className="w-3 h-3 shrink-0" />
              )}
              <span className="max-[400px]:hidden">{hud.activePowerup.label}</span>
              <span className="w-8 h-1.5 rounded-full bg-slate-900/80 overflow-hidden inline-block">
                <span
                  className={`block h-full ${
                    hud.activePowerup.kind === 'shield'
                      ? 'bg-cyan-300'
                      : hud.activePowerup.kind === 'magnet'
                        ? 'bg-amber-300'
                        : 'bg-emerald-300'
                  }`}
                  style={{width: `${Math.round(hud.activePowerup.ratio * 100)}%`}}
                />
              </span>
            </div>
          )}

          {/* Compact Top-Bar Sky Theme Toggle (Night / Aurora) */}
          <button
            type="button"
            onClick={toggleSkyTheme}
            title="Toggle Sky Theme (T)"
            className="flex items-center gap-1 px-2 py-1 rounded-full bg-[#162447] hover:bg-[#1f3263] border border-cyan-300/35 text-[10px] sm:text-xs font-bold text-cyan-100 whitespace-nowrap transition-colors">
            <Sparkles className="w-3 h-3 text-cyan-300 shrink-0" />
            <span className="max-[400px]:hidden">
              {skyTheme === 'aurora' ? 'Aurora' : 'Starlight'}
            </span>
          </button>
        </div>

        {/* EXCLUSIVE TOP-RIGHT GAME MENU BUTTON */}
        <button
          type="button"
          onClick={() => {
            if (gameState.status === 'PLAYING') {
              setIsGameMenuOpen((prev) => !prev);
              gameAudio.playCrispClick();
            } else if (gameState.status === 'START') {
              setIsHowToPlayOpen(true);
              gameAudio.playCrispClick();
            }
          }}
          aria-label="Open Game Menu"
          className="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-700 hover:bg-rose-600 border border-amber-200/50 text-xs font-bold text-white shadow-sm transition-colors">
          <Menu className="w-3.5 h-3.5" />
          <span>Menu</span>
        </button>
      </header>

      {/* FULL-CANVAS PLAYFIELD WRAPPER (Exact calc aspect-ratio sizing, zero object-fit distortion) */}
      <div className="flex-1 w-full min-h-0 flex items-center justify-center relative bg-[#091126]">
        {assetsReady && (
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            style={{
              aspectRatio: `${canvasWidth} / ${canvasHeight}`,
              width: `min(100%, calc(100vh * ${canvasWidth} / ${canvasHeight}))`,
            }}
            className="h-auto max-w-full max-h-full block shadow-2xl"
          />
        )}

        {/* DESKTOP-ONLY COMPACT DASH COOLDOWN BADGE (Hidden whenever touch controls are active) */}
        {!showTouchControls &&
          gameState.status === 'PLAYING' &&
          !isGameMenuOpen && (
            <div className="pointer-events-none absolute top-2.5 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0b142c]/80 border border-cyan-300/40 text-[11px] font-bold text-cyan-100">
              <Zap
                className={`w-3.5 h-3.5 ${
                  dashReady ? 'text-amber-300' : 'text-slate-400'
                }`}
              />
              <span>
                {dashReady ? 'Frost Dash Ready [Space]' : `Dash ${hud.dashCooldownSec}s`}
              </span>
            </div>
          )}

        {/* POST-START LAUNCH GAP COUNTDOWN BADGE (Standalone centered, pointer-events-none) */}
        {gameState.status === 'PLAYING' &&
          !isGameMenuOpen &&
          !isHowToPlayOpen &&
          hud.launchLabel !== '' && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <div
                className="px-6 py-2.5 rounded-2xl bg-[#0b142c]/80 border-2 border-amber-300/80 shadow-2xl text-center"
                style={{fontFamily: THEME.fontDisplay}}>
                <div className="text-3xl sm:text-5xl font-bold text-amber-300 tracking-wider drop-shadow">
                  {hud.launchLabel}
                </div>
                {hud.launchLabel !== 'FLY!' && (
                  <div className="text-xs text-cyan-200 font-semibold mt-0.5">
                    Get ready to deliver!
                  </div>
                )}
              </div>
            </div>
          )}
      </div>

      {/* MOBILE / TOUCH CONTROLS (Root-level sibling outside canvas; shown strictly via useTouchMode) */}
      {showTouchControls &&
        gameState.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isHowToPlayOpen && (
          <div className="absolute inset-0 z-30 pointer-events-none">
            <FloatingStick
              touch={touchRef}
              radius={getConfig('stickRadiusPx')}
              axis="xy"
              className="left-8 w-[calc(50%-40px)] max-w-[240px] h-[45%] max-h-[200px] min-h-[120px]"
              style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}
            />

            <div
              className="absolute right-8 flex flex-wrap justify-end items-end gap-3 max-w-[calc(50%-40px)]"
              style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}>
              <TapButton
                touch={touchRef}
                name="dash"
                className={`relative w-16 h-16 sm:w-20 sm:h-20 min-w-[48px] min-h-[48px] rounded-full border-2 flex flex-col items-center justify-center shadow-xl ${
                  dashReady
                    ? 'border-amber-200 bg-gradient-to-br from-cyan-500/80 to-indigo-700/85 text-white'
                    : 'border-slate-400/70 bg-slate-900/70 text-slate-300'
                }`}>
                <svg
                  className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                  viewBox="0 0 64 64">
                  <circle
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.2)"
                    strokeWidth="4"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    fill="none"
                    stroke={dashReady ? '#ffe28a' : '#6fe7ff'}
                    strokeWidth="4"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <Zap className="w-5 h-5 relative z-10 text-amber-200" />
                <span className="text-[11px] font-extrabold relative z-10 tracking-wide">
                  DASH
                </span>
              </TapButton>
            </div>
          </div>
        )}

      {/* START SCREEN OVERLAY (Root-mounted, short-landscape safe, CTA above secondary info) */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#121f3d] border-2 border-amber-300/60 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="flex items-center gap-2 [@media(max-height:450px)]:hidden">
              <Sparkles className="w-5 h-5 text-amber-300" />
              <span className="text-xs font-bold uppercase tracking-widest text-cyan-200">
                Christmas Eve Delivery
              </span>
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>

            <h1
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-bold text-amber-300 text-center drop-shadow"
              style={{fontFamily: THEME.fontDisplay}}>
              FROST DASH
            </h1>

            <p className="text-xs sm:text-sm text-slate-200 text-center line-clamp-2 max-w-xs">
              Pilot Santa&apos;s Sleigh across the snowy village night, gather
              gifts &amp; stars, and dodge icy hazards to reach{' '}
              {getConfig('victoryScore').toLocaleString()} pts!
            </p>

            {/* Primary CTA ALWAYS placed above secondary controls */}
            <button
              type="button"
              onClick={initGame}
              autoFocus
              data-testid="start-button"
              className="w-full min-h-[48px] px-5 py-2.5 [@media(max-height:450px)]:py-2 rounded-full bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white font-extrabold text-base sm:text-lg [@media(max-height:450px)]:text-sm shadow-lg border border-amber-200/70 flex items-center justify-center gap-2 transition-transform active:scale-95">
              <Play className="w-5 h-5 fill-current" />
              START FLIGHT
            </button>

            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsHowToPlayOpen(true);
                  gameAudio.playCrispClick();
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-[#1b2e59] hover:bg-[#243c73] border border-slate-400/35 text-slate-100 text-sm font-bold flex items-center justify-center gap-1.5 transition-colors">
                <HelpCircle className="w-4 h-4 text-cyan-300" />
                How to Play
              </button>
              <button
                type="button"
                onClick={toggleSkyTheme}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-[#1b2e59] hover:bg-[#243c73] border border-cyan-300/40 text-cyan-100 text-sm font-bold flex items-center justify-center gap-1.5 transition-colors">
                <Sparkles className="w-4 h-4 text-amber-300" />
                {skyTheme === 'aurora' ? 'Sky: Aurora' : 'Sky: Starlight'}
              </button>
            </div>

            <div className="w-full grid grid-cols-3 gap-2 pt-1 text-center text-[11px] text-slate-200 [@media(max-height:450px)]:hidden">
              <div className="rounded-xl bg-[#0d1730] border border-emerald-400/25 p-2">
                <div className="font-extrabold text-emerald-300">+50</div>
                <div>Wrapped Gift</div>
              </div>
              <div className="rounded-xl bg-[#0d1730] border border-rose-400/25 p-2">
                <div className="font-extrabold text-rose-300">+100</div>
                <div>Candy Cane</div>
              </div>
              <div className="rounded-xl bg-[#0d1730] border border-amber-300/35 p-2">
                <div className="font-extrabold text-amber-300">+250</div>
                <div>Golden Star</div>
              </div>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* GAME MENU / PAUSE OVERLAY (4 button rows max, Resume full-width + 2-col secondary grid) */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#121f3d] border-2 border-amber-300/60 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2
              className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-tight font-bold text-amber-300 text-center"
              style={{fontFamily: THEME.fontDisplay}}>
              Game Menu
            </h2>

            {/* Row 1: ONLY Resume is full-width */}
            <button
              type="button"
              autoFocus
              onClick={() => {
                setIsGameMenuOpen(false);
                gameAudio.playConfirmSelect();
              }}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 shadow-md">
              <Play className="w-5 h-5 fill-current" />
              Resume
            </button>

            {/* Rows 2-4: ALL secondary actions in 2-column grid (<= 4 total button rows) */}
            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={toggleSfxMute}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-[#1b2e59] hover:bg-[#243c73] border border-slate-400/35 text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5">
                {sfxMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-300" />
                )}
                SFX: {sfxMuted ? 'Off' : 'On'}
              </button>

              <button
                type="button"
                onClick={toggleMusicMute}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-[#1b2e59] hover:bg-[#243c73] border border-slate-400/35 text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5">
                {musicMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-amber-300" />
                )}
                Music: {musicMuted ? 'Off' : 'On'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsGameMenuOpen(false);
                  startRun(
                    gameStateRef.current.level,
                    levelStartScoreRef.current,
                  );
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-[#1b2e59] hover:bg-[#243c73] border border-amber-300/40 text-amber-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5">
                <RotateCw className="w-4 h-4 text-amber-300" />
                Try Level Again
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsHowToPlayOpen(true);
                  gameAudio.playCrispClick();
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-[#1b2e59] hover:bg-[#243c73] border border-cyan-300/35 text-cyan-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-cyan-300" />
                How to Play
              </button>

              <button
                type="button"
                onClick={() => {
                  setAssistOn((prev) => !prev);
                  gameAudio.playCrispClick();
                }}
                className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 ${
                  assistOn
                    ? 'bg-emerald-700/80 border-emerald-300 text-white'
                    : 'bg-[#1b2e59] hover:bg-[#243c73] border-slate-400/35 text-slate-100'
                }`}>
                <Activity className="w-4 h-4" />
                Assist: {assistOn ? 'On' : 'Off'}
              </button>

              <button
                type="button"
                onClick={quitToMainMenu}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-rose-900/85 hover:bg-rose-800 border border-rose-400/45 text-rose-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5">
                <Home className="w-4 h-4" />
                Quit to Menu
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* HOW TO PLAY OVERLAY (Higher z-index so it stacks cleanly above Game Menu with dark dimming) */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={60}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#0f1a36] border-2 border-cyan-300/65 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2
              className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-tight font-bold text-amber-300 text-center"
              style={{fontFamily: THEME.fontDisplay}}>
              How to Play
            </h2>

            <div className="w-full space-y-2 text-xs sm:text-sm text-slate-100 bg-[#091126] border border-slate-600/40 rounded-xl p-3">
              <div>
                <span className="font-extrabold text-amber-300">Steer:</span>{' '}
                WASD, Arrow Keys, Mouse Drag, or Left-Thumb Stick to weave
                Santa&apos;s Sleigh smoothly across the sky.
              </div>
              <div>
                <span className="font-extrabold text-cyan-300">Frost Dash:</span>{' '}
                Spacebar, Shift, or Right-Thumb Dash for a brief invulnerable
                burst through tight icy hazards.
              </div>
              <div>
                <span className="font-extrabold text-emerald-300">Combos:</span>{' '}
                Chain gifts within 3s to build up to a x5 score multiplier!
              </div>
              <div>
                <span className="font-extrabold text-rose-300">Power-Ups:</span>{' '}
                Grab Snowflake Shield (absorbs 1 hit), Gift Magnet (pulls
                gifts), and Speed Boost (shatters icy hazards!).
              </div>
              <div>
                <span className="font-extrabold text-slate-300">Shortcuts:</span>{' '}
                Esc / P = Menu, M = Mute Audio, T = Night / Aurora Sky.
              </div>
            </div>

            <button
              type="button"
              autoFocus
              onClick={() => {
                setIsHowToPlayOpen(false);
                gameAudio.playCrispClick();
              }}
              className="w-full min-h-[48px] px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 shadow-md">
              <X className="w-5 h-5" />
              Close
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* VICTORY OVERLAY (5,000 pts milestone with Continue Endless + Play Again) */}
      {gameState.status === 'VICTORY' && (
        <MenuOverlay tone="victory" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#10253c] border-2 border-amber-300 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="flex items-center gap-2">
              <Trophy className="w-7 h-7 text-amber-300" />
              <h2
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-bold text-amber-300 text-center"
                style={{fontFamily: THEME.fontDisplay}}>
                DELIVERY COMPLETE!
              </h2>
            </div>

            <div className="w-full grid grid-cols-3 gap-2 text-center bg-[#091526] border border-emerald-400/35 rounded-xl p-2.5 text-xs">
              <div>
                <div className="text-slate-400">Score</div>
                <div className="text-base font-extrabold text-amber-300">
                  {gameState.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Max Combo</div>
                <div className="text-base font-extrabold text-cyan-300">
                  x{hud.maxCombo}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Gifts</div>
                <div className="text-base font-extrabold text-emerald-300">
                  {hud.giftsCollected}
                </div>
              </div>
            </div>

            {hud.newBestAchieved && (
              <div className="px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-300 text-amber-200 text-xs font-extrabold tracking-wide">
                NEW PERSONAL BEST: {hud.highScore.toLocaleString()}!
              </div>
            )}

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={continueEndless}
                className="min-h-[48px] px-4 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 hover:from-emerald-400 hover:to-cyan-300 text-slate-950 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg">
                <Sparkles className="w-5 h-5" />
                CONTINUE ENDLESS
              </button>

              <button
                type="button"
                onClick={resetGame}
                className="min-h-[48px] px-4 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md">
                <RotateCw className="w-5 h-5" />
                PLAY AGAIN
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* GAME OVER OVERLAY */}
      {gameState.status === 'GAME_OVER' && (
        <MenuOverlay tone="danger" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#1b1630] border-2 border-rose-400/75 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-bold text-rose-300 text-center"
              style={{fontFamily: THEME.fontDisplay}}>
              SLEIGH GROUNDED
            </h2>

            <div className="w-full grid grid-cols-3 gap-2 text-center bg-[#0f0c20] border border-rose-400/30 rounded-xl p-2.5 text-xs">
              <div>
                <div className="text-slate-400">Final Score</div>
                <div className="text-base font-extrabold text-amber-300">
                  {gameState.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Best</div>
                <div className="text-base font-extrabold text-cyan-200">
                  {hud.highScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Max Combo</div>
                <div className="text-base font-extrabold text-emerald-300">
                  x{hud.maxCombo}
                </div>
              </div>
            </div>

            {hud.newBestAchieved && (
              <div className="px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-300 text-amber-200 text-xs font-extrabold tracking-wide">
                NEW BEST SCORE!
              </div>
            )}

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={initGame}
                className="min-h-[48px] px-4 py-2.5 rounded-full bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg">
                <RotateCw className="w-5 h-5" />
                TRY AGAIN
              </button>

              <button
                type="button"
                onClick={quitToMainMenu}
                className="min-h-[48px] px-4 py-2.5 rounded-full bg-[#242c4f] hover:bg-[#313c6b] border border-slate-400/40 text-slate-100 font-bold text-sm sm:text-base flex items-center justify-center gap-2">
                <Home className="w-5 h-5" />
                MAIN MENU
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
