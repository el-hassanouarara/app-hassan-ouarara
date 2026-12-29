export type GameScreen =
  | 'TITLE_MENU'
  | 'STABLE'
  | 'TRACK_SELECT'
  | 'PLAYING'
  | 'RESULTS';

export type Difficulty = 'easy' | 'medium' | 'pro';

export type StatKey = 'speed' | 'stamina' | 'acceleration' | 'burst';

export type SilkPattern = 'stripe' | 'sash' | 'diamond' | 'halves';

export type RunningStyle = 'front' | 'stalker' | 'closer';

export interface HorseStats {
  speed: number;
  stamina: number;
  acceleration: number;
  burst: number;
}

export interface HorsePalette {
  coat: string;
  coatDark: string;
  coatHighlight: string;
  coatSheen: string;
  dappled?: boolean;
  mane: string;
  maneHighlight: string;
  blaze: string;
  socks: boolean;
  hoof: string;
  saddle: string;
  silkPrimary: string;
  silkSecondary: string;
  silkPattern: SilkPattern;
  helmet: string;
}

export interface HorseConfig {
  id: string;
  name: string;
  title: string;
  style: RunningStyle;
  styleLabel: string;
  unlockCost: number;
  baseStats: HorseStats;
  palette: HorsePalette;
}

export type HorseUpgrades = Record<StatKey, number>;

export interface TrackTheme {
  backdropImage: string;
  backdropCropBottom: number; // 0..1 fraction of image height to use above track rail
  groundTexture: string;
  groundOverlayColor: string;
  groundOverlayAlpha: number;
  groundStripeAlpha: number;
  sunDirection: number; // -1 left, +1 right
  rimLightColor: string;
  shadowOffsetX: number;
  shadowStretch: number;
  shadowAlpha: number;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunColor: string;
  sunGlow: string;
  sunYRatio: number;
  isDusk: boolean;
  isDesert: boolean;
  cloudColor: string;
  farHill: string;
  midHill: string;
  trackBase: string;
  trackStripe: string;
  trackBorder: string;
  laneLine: string;
  railMain: string;
  railShadow: string;
  railPost: string;
  infieldGrass: string;
  particlePrimary: string;
  particleSecondary: string;
  dustColor: string;
  divotColor: string;
  hazeColor: string;
  godRayColor: string;
}

export interface TrackConfig {
  id: string;
  name: string;
  subtitle: string;
  surfaceLabel: string;
  distance: number; // meters
  prizes: [number, number, number, number, number];
  image: string;
  fallbackGradient: string;
  speedFactor: number;
  staminaDrainFactor: number;
  accelFactor: number;
  theme: TrackTheme;
}

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  description: string;
  aiSpeedMultiplier: number;
  aiSkill: number;
  rewardMultiplier: number;
}

export interface SaveData {
  coins: number;
  selectedHorseId: string;
  selectedTrackId: string;
  difficulty: Difficulty;
  unlockedHorseIds: string[];
  upgrades: Record<string, HorseUpgrades>;
  bestTimes: Record<string, number>;
  trophies: Record<string, number>;
  totalWins: number;
  totalRaces: number;
  muted: boolean;
}

export interface RacerState {
  id: string;
  config: HorseConfig;
  laneNumber: number; // 1..5
  isPlayer: boolean;
  x: number; // meters from starting gate
  yLane: number; // smooth visual lane 0..4
  targetLane: number; // integer 0..4
  speed: number; // m/s
  stamina: number; // 0..100
  maxStamina: number;
  exhaustedTimer: number; // seconds remaining of heavy fatigue
  boostTimer: number; // seconds remaining of sprint burst
  boostStrength: number; // extra m/s
  spurAnim: number; // 0..1 jockey rein pump decay
  gallopPhase: number; // radians
  lastHoofBeat: number;
  isDrafting: boolean;
  draftCharge: number; // 0..100
  finished: boolean;
  finishTime: number | null;
  effectiveStats: HorseStats;
  aiDecisionTimer: number;
  aiSpurCooldown: number;
  aiNoiseOffset: number;
  rocketStart: boolean;
}

export interface Particle {
  x: number; // world meters
  y: number; // pixel offset relative to lane ground
  lane: number;
  vx: number; // m/s
  vy: number; // px/s
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  kind: 'clod' | 'dust' | 'spark' | 'sweat' | 'confetti';
  rotation: number;
  vRot: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  worldX: number;
  lane: number;
  life: number;
  maxLife: number;
}

export interface MiniMarker {
  id: string;
  laneNumber: number;
  progress: number; // 0..1
  color: string;
  secondary: string;
  isPlayer: boolean;
}

export interface RaceHudSnapshot {
  phase: 'countdown' | 'racing' | 'finishing';
  countdownValue: number; // 3, 2, 1, 0 (GO)
  elapsedTime: number;
  remainingMeters: number;
  progress: number; // 0..1
  rank: number; // 1..5
  totalRacers: number;
  speedKmh: number;
  stamina: number; // 0..100
  staminaLabel: string;
  isExhausted: boolean;
  isDrafting: boolean;
  draftCharge: number; // 0..100
  rhythmNeedle: number; // 0..1
  sweetSpotStart: number; // 0..1
  sweetSpotEnd: number; // 0..1
  playerLane: number; // 0..4
  finalStretch: boolean;
  markers: MiniMarker[];
  feedbackBanner: { text: string; tone: 'gold' | 'emerald' | 'amber' } | null;
}

export interface RaceResultEntry {
  rank: number;
  horseId: string;
  name: string;
  laneNumber: number;
  isPlayer: boolean;
  finishTime: number;
  gap: number;
  silkPrimary: string;
  silkSecondary: string;
  prize: number;
}

export interface RaceSummary {
  trackId: string;
  trackName: string;
  distance: number;
  difficulty: Difficulty;
  playerRank: number;
  playerTime: number;
  isNewBest: boolean;
  previousBest: number | null;
  basePrize: number;
  difficultyBonus: number;
  rocketStartBonus: number;
  perfectSpurCount: number;
  perfectSpurBonus: number;
  surgeCount: number;
  totalEarned: number;
  standings: RaceResultEntry[];
}
