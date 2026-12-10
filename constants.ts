import {SpriteConfig} from './utils/helper';

/**
 * Thematic styling tokens for Frost Dash (Cozy-Wholesome Storybook Winter Night).
 */
export const THEME = {
  fontDisplay: "'Fredoka', 'Trebuchet MS', sans-serif",
  fontBody: "'Nunito', system-ui, sans-serif",
  colors: {
    midnightDeep: '#091126',
    midnightMid: '#132043',
    midnightPanel: '#162447',
    midnightBorder: '#3b5998',
    crimsonWarm: '#d62839',
    crimsonGlow: '#ff4d5e',
    goldBurnished: '#f4be49',
    goldBright: '#ffe28a',
    glacialCyan: '#6fe7ff',
    glacialDeep: '#2e8bc0',
    auroraEmerald: '#34d399',
    auroraTeal: '#2dd4bf',
    auroraViolet: '#818cf8',
    creamSnow: '#f8fafc',
    lanternAmber: '#ffb74d',
  },
  ui: {
    borderRadius: '16px',
    buttonRadius: '9999px',
    strokeWidth: 2,
  },
} as const;

/**
 * Configuration for Frost Dash.
 */
export const CONFIG = {
  // Template compatibility key
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },

  // Core game initialization values
  title: {
    value: 'Frost Dash',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1376,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 768,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // System constants for the fixed-timestep loop
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Thematic palette & typography
  backgroundColor: {
    value: '#091126',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#f4be49',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Fredoka', 'Nunito', sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // Standard audio levels
  defaultMusicVolume: {
    value: 0.35,
    type: 'number',
    label: 'Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'SFX Volume',
    group: 'AUDIO',
  },

  // Rules & Progression
  startingLives: {
    value: 3,
    type: 'number',
    label: 'Starting Hearts',
    group: 'Rules',
  },
  victoryScore: {
    value: 5000,
    type: 'number',
    label: 'Victory Score',
    group: 'Rules',
  },
  giftPoints: {
    value: 50,
    type: 'number',
    label: 'Wrapped Gift Points',
    group: 'Rules',
  },
  candyCanePoints: {
    value: 100,
    type: 'number',
    label: 'Candy Cane Points',
    group: 'Rules',
  },
  goldenStarPoints: {
    value: 250,
    type: 'number',
    label: 'Golden Star Points',
    group: 'Rules',
  },
  shatterBonusPoints: {
    value: 75,
    type: 'number',
    label: 'Boost Shatter Bonus',
    group: 'Rules',
  },
  comboWindowSeconds: {
    value: 3.0,
    type: 'number',
    label: 'Combo Window (s)',
    group: 'Rules',
  },
  maxComboMultiplier: {
    value: 5,
    type: 'number',
    label: 'Max Combo Multiplier',
    group: 'Rules',
  },
  mercyFramesSeconds: {
    value: 1.6,
    type: 'number',
    label: 'Post-Hit Mercy (s)',
    group: 'Rules',
  },
  hazardHitboxScale: {
    value: 0.75,
    type: 'number',
    label: 'Hazard Hitbox Scale',
    group: 'Rules',
  },
  pickupRadiusScale: {
    value: 1.15,
    type: 'number',
    label: 'Pickup Radius Scale',
    group: 'Rules',
  },
  launchCountdownSeconds: {
    value: 1.65,
    type: 'number',
    label: 'Launch Countdown (s)',
    group: 'Rules',
  },

  // Power-Up Durations
  shieldDurationSeconds: {
    value: 8.0,
    type: 'number',
    label: 'Shield Duration (s)',
    group: 'Rules',
  },
  magnetDurationSeconds: {
    value: 7.0,
    type: 'number',
    label: 'Magnet Duration (s)',
    group: 'Rules',
  },
  magnetPullRadius: {
    value: 320,
    type: 'number',
    label: 'Magnet Pull Radius',
    group: 'Rules',
  },
  magnetPullSpeed: {
    value: 680,
    type: 'number',
    label: 'Magnet Pull Speed',
    group: 'Rules',
  },
  boostDurationSeconds: {
    value: 5.0,
    type: 'number',
    label: 'Speed Boost Duration (s)',
    group: 'Rules',
  },
  boostScrollMultiplier: {
    value: 1.55,
    type: 'number',
    label: 'Speed Boost Velocity Multiplier',
    group: 'Rules',
  },
  boostScoreMultiplier: {
    value: 1.5,
    type: 'number',
    label: 'Speed Boost Score Multiplier',
    group: 'Rules',
  },

  // Physics & Sleigh Handling
  sleighMaxSpeed: {
    value: 540,
    type: 'number',
    label: 'Sleigh Flight Speed',
    group: 'Physics',
  },
  sleighAccelRate: {
    value: 12.5,
    type: 'number',
    label: 'Sleigh Acceleration Rate',
    group: 'Physics',
  },
  sleighDampingRate: {
    value: 16.0,
    type: 'number',
    label: 'Sleigh Damping Rate',
    group: 'Physics',
  },
  sleighMaxPitchRad: {
    value: 0.24,
    type: 'number',
    label: 'Sleigh Max Pitch (rad)',
    group: 'Physics',
  },
  dashDurationSeconds: {
    value: 0.38,
    type: 'number',
    label: 'Frost Dash Duration (s)',
    group: 'Physics',
  },
  dashCooldownSeconds: {
    value: 3.0,
    type: 'number',
    label: 'Frost Dash Cooldown (s)',
    group: 'Physics',
  },
  dashSpeedBoost: {
    value: 880,
    type: 'number',
    label: 'Frost Dash Burst Speed',
    group: 'Physics',
  },
  flightTopMargin: {
    value: 58,
    type: 'number',
    label: 'Flight Top Margin',
    group: 'Physics',
  },
  flightBottomMargin: {
    value: 88,
    type: 'number',
    label: 'Flight Bottom Margin',
    group: 'Physics',
  },

  // World & Spawning
  baseScrollSpeed: {
    value: 270,
    type: 'number',
    label: 'Base Scroll Speed',
    group: 'World',
  },
  maxScrollSpeed: {
    value: 520,
    type: 'number',
    label: 'Max Scroll Speed',
    group: 'World',
  },
  obstacleSpawnInterval: {
    value: 1.65,
    type: 'number',
    label: 'Obstacle Spawn Interval (s)',
    group: 'World',
  },
  minObstacleSpawnInterval: {
    value: 0.72,
    type: 'number',
    label: 'Min Obstacle Spawn Interval (s)',
    group: 'World',
  },
  collectibleSpawnInterval: {
    value: 0.92,
    type: 'number',
    label: 'Gift Spawn Interval (s)',
    group: 'World',
  },
  powerupSpawnInterval: {
    value: 11.5,
    type: 'number',
    label: 'Power-Up Spawn Interval (s)',
    group: 'World',
  },
  icicleTelegraphSeconds: {
    value: 0.8,
    type: 'number',
    label: 'Icicle Telegraph (s)',
    group: 'World',
  },
  icicleFallSpeed: {
    value: 540,
    type: 'number',
    label: 'Icicle Fall Speed',
    group: 'World',
  },
  snowballSpeedExtra: {
    value: 145,
    type: 'number',
    label: 'Snowball Extra Speed',
    group: 'World',
  },
  frostSpriteSpeedFactor: {
    value: 0.82,
    type: 'number',
    label: 'Frost Sprite Speed Factor',
    group: 'World',
  },
  frostSpriteWaveAmp: {
    value: 76,
    type: 'number',
    label: 'Frost Sprite Wave Amplitude',
    group: 'World',
  },
  frostSpriteThrowCooldown: {
    value: 2.35,
    type: 'number',
    label: 'Frost Sprite Throw Interval (s)',
    group: 'World',
  },

  // Analog & Touch Controls Tuning (constants.ts only)
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Stick Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.55,
    type: 'number',
    label: 'Touch Stick Expo',
    group: 'CONTROLS',
  },
  steerRate: {
    value: 13.0,
    type: 'number',
    label: 'Input Steer Rate',
    group: 'CONTROLS',
  },
  steerReturnRate: {
    value: 17.0,
    type: 'number',
    label: 'Input Return Rate',
    group: 'CONTROLS',
  },
  stickRadiusPx: {
    value: 58,
    type: 'number',
    label: 'Floating Stick Radius (px)',
    group: 'CONTROLS',
  },
  touchSoftMagnetRadius: {
    value: 125,
    type: 'number',
    label: 'Touch Ergonomic Nudge Radius',
    group: 'CONTROLS',
  },
  assistHazardSpeedFactor: {
    value: 0.85,
    type: 'number',
    label: 'Assist Hazard Speed Multiplier',
    group: 'CONTROLS',
  },
  assistPickupBonusScale: {
    value: 1.25,
    type: 'number',
    label: 'Assist Pickup Radius Bonus',
    group: 'CONTROLS',
  },
  assistComboBonusScale: {
    value: 1.2,
    type: 'number',
    label: 'Assist Combo Window Bonus',
    group: 'CONTROLS',
  },

  // Asset Aspect Ratios & Proportional Dimensions (from read_assets_metadata)
  assetBgVillageAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Village Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgVillageWidth: {
    value: 1376,
    type: 'number',
    label: 'Village Background Width',
    group: 'ASSETS',
  },
  assetBgVillageHeight: {
    value: 768,
    type: 'number',
    label: 'Village Background Height',
    group: 'ASSETS',
  },

  assetSantaSleighAspectRatio: {
    value: 751 / 466,
    type: 'number',
    label: 'Santa Sleigh Aspect Ratio',
    group: 'ASSETS',
  },
  assetSantaSleighHeight: {
    value: 94,
    type: 'number',
    label: 'Santa Sleigh Height',
    group: 'ASSETS',
  },
  assetSantaSleighWidth: {
    value: 94 * (751 / 466),
    type: 'number',
    label: 'Santa Sleigh Width',
    group: 'ASSETS',
  },

  assetFrostSpriteAspectRatio: {
    value: 674 / 599,
    type: 'number',
    label: 'Frost Sprite Aspect Ratio',
    group: 'ASSETS',
  },
  assetFrostSpriteHeight: {
    value: 84,
    type: 'number',
    label: 'Frost Sprite Height',
    group: 'ASSETS',
  },
  assetFrostSpriteWidth: {
    value: 84 * (674 / 599),
    type: 'number',
    label: 'Frost Sprite Width',
    group: 'ASSETS',
  },

  assetRollingSnowballAspectRatio: {
    value: 711 / 632,
    type: 'number',
    label: 'Rolling Snowball Aspect Ratio',
    group: 'ASSETS',
  },
  assetRollingSnowballHeight: {
    value: 64,
    type: 'number',
    label: 'Rolling Snowball Height',
    group: 'ASSETS',
  },
  assetRollingSnowballWidth: {
    value: 64 * (711 / 632),
    type: 'number',
    label: 'Rolling Snowball Width',
    group: 'ASSETS',
  },

  assetFallingIcicleAspectRatio: {
    value: 292 / 852,
    type: 'number',
    label: 'Falling Icicle Aspect Ratio',
    group: 'ASSETS',
  },
  assetFallingIcicleHeight: {
    value: 128,
    type: 'number',
    label: 'Falling Icicle Height',
    group: 'ASSETS',
  },
  assetFallingIcicleWidth: {
    value: 128 * (292 / 852),
    type: 'number',
    label: 'Falling Icicle Width',
    group: 'ASSETS',
  },

  assetIcePillarAspectRatio: {
    value: 243 / 864,
    type: 'number',
    label: 'Ice Pillar Aspect Ratio',
    group: 'ASSETS',
  },
  assetIcePillarHeight: {
    value: 260,
    type: 'number',
    label: 'Ice Pillar Base Height',
    group: 'ASSETS',
  },
  assetIcePillarWidth: {
    value: 260 * (243 / 864),
    type: 'number',
    label: 'Ice Pillar Base Width',
    group: 'ASSETS',
  },

  assetWrappedGiftAspectRatio: {
    value: 525 / 580,
    type: 'number',
    label: 'Wrapped Gift Aspect Ratio',
    group: 'ASSETS',
  },
  assetWrappedGiftHeight: {
    value: 58,
    type: 'number',
    label: 'Wrapped Gift Height',
    group: 'ASSETS',
  },
  assetWrappedGiftWidth: {
    value: 58 * (525 / 580),
    type: 'number',
    label: 'Wrapped Gift Width',
    group: 'ASSETS',
  },

  assetCandyCaneAspectRatio: {
    value: 341 / 810,
    type: 'number',
    label: 'Candy Cane Aspect Ratio',
    group: 'ASSETS',
  },
  assetCandyCaneHeight: {
    value: 72,
    type: 'number',
    label: 'Candy Cane Height',
    group: 'ASSETS',
  },
  assetCandyCaneWidth: {
    value: 72 * (341 / 810),
    type: 'number',
    label: 'Candy Cane Width',
    group: 'ASSETS',
  },

  assetGoldenStarAspectRatio: {
    value: 565 / 798,
    type: 'number',
    label: 'Golden Star Aspect Ratio',
    group: 'ASSETS',
  },
  assetGoldenStarHeight: {
    value: 68,
    type: 'number',
    label: 'Golden Star Height',
    group: 'ASSETS',
  },
  assetGoldenStarWidth: {
    value: 68 * (565 / 798),
    type: 'number',
    label: 'Golden Star Width',
    group: 'ASSETS',
  },

  assetPowerupShieldAspectRatio: {
    value: 765 / 768,
    type: 'number',
    label: 'Snowflake Shield Aspect Ratio',
    group: 'ASSETS',
  },
  assetPowerupShieldHeight: {
    value: 64,
    type: 'number',
    label: 'Snowflake Shield Height',
    group: 'ASSETS',
  },
  assetPowerupShieldWidth: {
    value: 64 * (765 / 768),
    type: 'number',
    label: 'Snowflake Shield Width',
    group: 'ASSETS',
  },

  assetPowerupMagnetAspectRatio: {
    value: 600 / 622,
    type: 'number',
    label: 'Gift Magnet Aspect Ratio',
    group: 'ASSETS',
  },
  assetPowerupMagnetHeight: {
    value: 64,
    type: 'number',
    label: 'Gift Magnet Height',
    group: 'ASSETS',
  },
  assetPowerupMagnetWidth: {
    value: 64 * (600 / 622),
    type: 'number',
    label: 'Gift Magnet Width',
    group: 'ASSETS',
  },

  assetPowerupBoostAspectRatio: {
    value: 868 / 656,
    type: 'number',
    label: 'Speed Boost Aspect Ratio',
    group: 'ASSETS',
  },
  assetPowerupBoostHeight: {
    value: 60,
    type: 'number',
    label: 'Speed Boost Height',
    group: 'ASSETS',
  },
  assetPowerupBoostWidth: {
    value: 60 * (868 / 656),
    type: 'number',
    label: 'Speed Boost Width',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/**
 * Type helper for reading values in game code
 */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 * @param key The configuration key.
 * @return The configuration value.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

export const HIGH_SCORE_STORAGE_KEY = 'frost_dash_high_score_v1';
export const SKY_THEME_STORAGE_KEY = 'frost_dash_sky_theme_v1';

export const LEVEL_THRESHOLDS = [0, 1250, 2500, 3750] as const;
export const TOTAL_CAMPAIGN_LEVELS = 4;
