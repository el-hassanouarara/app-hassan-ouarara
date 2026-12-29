import heroDerbyImg from '../assets/images/hero_derby_realistic_1798461465472.jpg';
import bgMeadowImg from '../assets/images/bg_meadow_realistic_1798461464900.jpg';
import bgDesertImg from '../assets/images/bg_desert_realistic_1798461466330.jpg';
import bgDuskImg from '../assets/images/bg_dusk_realistic_1798461467076.jpg';
import texTurfImg from '../assets/images/tex_turf_realistic_1798461464893.jpg';
import texSandImg from '../assets/images/tex_sand_realistic_1798461465176.jpg';
import trackMeadowImg from '../assets/images/track_meadow_turf_1798459349547.jpg';
import trackDesertImg from '../assets/images/track_golden_desert_1798459350296.jpg';
import trackDuskImg from '../assets/images/track_royal_dusk_1798459350595.jpg';
import type {
  DifficultyConfig,
  HorseConfig,
  HorseStats,
  HorseUpgrades,
  StatKey,
  TrackConfig,
} from './types';

export const HERO_IMAGE = heroDerbyImg;
export const MAX_UPGRADE_LEVEL = 5;
export const LANE_COUNT = 5;

export const STAT_META: Record<StatKey, { label: string; hint: string }> = {
  speed: { label: 'Top Speed', hint: 'Raises cruising speed throughout the race' },
  stamina: { label: 'Stamina', hint: 'Reduces spur drain and speeds recovery' },
  acceleration: { label: 'Acceleration', hint: 'Faster break from the starting gate and lane switches' },
  burst: { label: 'Sprint Burst', hint: 'Increases surge power when spurring' },
};

export const STAT_KEYS: StatKey[] = ['speed', 'stamina', 'acceleration', 'burst'];

export const HORSES: HorseConfig[] = [
  {
    id: 'al-barq',
    name: 'Thunderbolt',
    title: 'Early Breaker',
    style: 'front',
    styleLabel: 'Front-Runner',
    unlockCost: 0,
    baseStats: { speed: 74, stamina: 68, acceleration: 80, burst: 76 },
    palette: {
      coat: '#8A391E',
      coatDark: '#4D1B0B',
      coatHighlight: '#C0623A',
      coatSheen: '#E8A57A',
      mane: '#1E110B',
      maneHighlight: '#4A2B1D',
      blaze: '#F9F2E8',
      socks: true,
      hoof: '#221E1C',
      saddle: '#3B2314',
      silkPrimary: '#B8292F',
      silkSecondary: '#F2C15A',
      silkPattern: 'sash',
      helmet: '#B8292F',
    },
  },
  {
    id: 'sahab',
    name: 'Silver Cloud',
    title: 'Steady Stride',
    style: 'stalker',
    styleLabel: 'Stalker',
    unlockCost: 0,
    baseStats: { speed: 72, stamina: 82, acceleration: 70, burst: 72 },
    palette: {
      coat: '#CBD1D6',
      coatDark: '#828D96',
      coatHighlight: '#EEF1F4',
      coatSheen: '#FFFFFF',
      dappled: true,
      mane: '#414950',
      maneHighlight: '#7E8890',
      blaze: '#FFFFFF',
      socks: false,
      hoof: '#383C40',
      saddle: '#2C221C',
      silkPrimary: '#1D4678',
      silkSecondary: '#E7EEF5',
      silkPattern: 'stripe',
      helmet: '#1D4678',
    },
  },
  {
    id: 'al-adham',
    name: 'Midnight Fury',
    title: 'Final Furlong King',
    style: 'closer',
    styleLabel: 'Closer',
    unlockCost: 0,
    baseStats: { speed: 76, stamina: 72, acceleration: 68, burst: 82 },
    palette: {
      coat: '#222126',
      coatDark: '#0D0C10',
      coatHighlight: '#464552',
      coatSheen: '#7C849A',
      mane: '#0A090D',
      maneHighlight: '#32313B',
      blaze: '#F2EDE7',
      socks: true,
      hoof: '#141315',
      saddle: '#4A2C18',
      silkPrimary: '#166C4B',
      silkSecondary: '#E5A93C',
      silkPattern: 'diamond',
      helmet: '#166C4B',
    },
  },
  {
    id: 'al-reeh',
    name: 'Golden Gale',
    title: 'Swift Gate Flyer',
    style: 'front',
    styleLabel: 'Front-Runner',
    unlockCost: 450,
    baseStats: { speed: 80, stamina: 74, acceleration: 84, burst: 78 },
    palette: {
      coat: '#C38D44',
      coatDark: '#7C521C',
      coatHighlight: '#E6BD74',
      coatSheen: '#FCE5B4',
      mane: '#EFE1C2',
      maneHighlight: '#FFF9EC',
      blaze: '#FFF9EC',
      socks: true,
      hoof: '#3B2F21',
      saddle: '#3E2716',
      silkPrimary: '#0E7275',
      silkSecondary: '#F6E8C8',
      silkPattern: 'halves',
      helmet: '#0E7275',
    },
  },
  {
    id: 'al-anqaa',
    name: 'Crimson Phoenix',
    title: 'Tireless Heart',
    style: 'stalker',
    styleLabel: 'Stalker',
    unlockCost: 750,
    baseStats: { speed: 82, stamina: 88, acceleration: 76, burst: 80 },
    palette: {
      coat: '#572018',
      coatDark: '#2E0D09',
      coatHighlight: '#8E3E30',
      coatSheen: '#D27A62',
      mane: '#170A08',
      maneHighlight: '#42201A',
      blaze: '#F6ECE4',
      socks: false,
      hoof: '#1D1716',
      saddle: '#2D1A10',
      silkPrimary: '#8E243B',
      silkSecondary: '#F3B64B',
      silkPattern: 'stripe',
      helmet: '#8E243B',
    },
  },
  {
    id: 'al-sultan',
    name: 'Royal Sovereign',
    title: 'Cup Champion',
    style: 'closer',
    styleLabel: 'Closer',
    unlockCost: 1150,
    baseStats: { speed: 87, stamina: 84, acceleration: 82, burst: 88 },
    palette: {
      coat: '#996D42',
      coatDark: '#593A1E',
      coatHighlight: '#C99C6B',
      coatSheen: '#F1D1A8',
      mane: '#1A120C',
      maneHighlight: '#473121',
      blaze: '#FAF4EB',
      socks: true,
      hoof: '#221C18',
      saddle: '#2A190E',
      silkPrimary: '#512B58',
      silkSecondary: '#F5C451',
      silkPattern: 'diamond',
      helmet: '#512B58',
    },
  },
];

export const TRACKS: TrackConfig[] = [
  {
    id: 'meadow-turf',
    name: 'Emerald Meadow',
    subtitle: 'Fast natural turf ideal for mastering rhythm and clean overtakes.',
    surfaceLabel: 'Natural Turf',
    distance: 1000,
    prizes: [220, 140, 90, 55, 35],
    image: trackMeadowImg,
    fallbackGradient: 'linear-gradient(135deg, #275e3b 0%, #173a25 100%)',
    speedFactor: 1.0,
    staminaDrainFactor: 1.0,
    accelFactor: 1.0,
    theme: {
      backdropImage: bgMeadowImg,
      backdropCropBottom: 0.7,
      groundTexture: texTurfImg,
      groundOverlayColor: 'rgba(18, 56, 26, 1)',
      groundOverlayAlpha: 0.14,
      groundStripeAlpha: 0.09,
      sunDirection: 0.8,
      rimLightColor: 'rgba(255, 248, 214, 0.72)',
      shadowOffsetX: -18,
      shadowStretch: 1.08,
      shadowAlpha: 0.34,
      skyTop: '#4A8FD1',
      skyMid: '#8EC1EC',
      skyBottom: '#DDF0FA',
      sunColor: '#FFF6D1',
      sunGlow: 'rgba(255, 241, 184, 0.42)',
      sunYRatio: 0.24,
      isDusk: false,
      isDesert: false,
      cloudColor: 'rgba(255, 255, 255, 0.85)',
      farHill: '#6E9B7B',
      midHill: '#4A7C59',
      trackBase: '#3E7A38',
      trackStripe: '#356B30',
      trackBorder: '#244A20',
      laneLine: 'rgba(255, 255, 255, 0.26)',
      railMain: '#F6F7F4',
      railShadow: '#BCC4BA',
      railPost: '#DCE2DA',
      infieldGrass: '#2E6637',
      particlePrimary: '#2F5E24',
      particleSecondary: '#5A4128',
      dustColor: 'rgba(220, 212, 182, 0.56)',
      divotColor: 'rgba(34, 48, 22, 0.42)',
      hazeColor: 'rgba(232, 242, 232, 0.22)',
      godRayColor: 'rgba(255, 248, 212, 0.11)',
    },
  },
  {
    id: 'golden-desert',
    name: 'Golden Dunes',
    subtitle: 'Sun-baked desert dirt at sunset demanding disciplined stamina.',
    surfaceLabel: 'Dirt Sand',
    distance: 1200,
    prizes: [320, 200, 130, 80, 50],
    image: trackDesertImg,
    fallbackGradient: 'linear-gradient(135deg, #8c5a2b 0%, #3d2410 100%)',
    speedFactor: 0.97,
    staminaDrainFactor: 1.12,
    accelFactor: 1.05,
    theme: {
      backdropImage: bgDesertImg,
      backdropCropBottom: 0.65,
      groundTexture: texSandImg,
      groundOverlayColor: 'rgba(182, 112, 42, 1)',
      groundOverlayAlpha: 0.2,
      groundStripeAlpha: 0.06,
      sunDirection: 1.0,
      rimLightColor: 'rgba(255, 214, 132, 0.88)',
      shadowOffsetX: -34,
      shadowStretch: 1.38,
      shadowAlpha: 0.42,
      skyTop: '#A84B2A',
      skyMid: '#E38A46',
      skyBottom: '#FAD089',
      sunColor: '#FFF0B8',
      sunGlow: 'rgba(255, 205, 112, 0.55)',
      sunYRatio: 0.42,
      isDusk: false,
      isDesert: true,
      cloudColor: 'rgba(255, 224, 178, 0.65)',
      farHill: '#B96A36',
      midHill: '#9A5427',
      trackBase: '#BA8342',
      trackStripe: '#AD7739',
      trackBorder: '#7D5122',
      laneLine: 'rgba(255, 240, 208, 0.26)',
      railMain: '#F2E5CE',
      railShadow: '#B39468',
      railPost: '#7B542E',
      infieldGrass: '#A6723B',
      particlePrimary: '#8C5824',
      particleSecondary: '#E6B773',
      dustColor: 'rgba(236, 186, 116, 0.68)',
      divotColor: 'rgba(72, 42, 16, 0.36)',
      hazeColor: 'rgba(255, 205, 136, 0.28)',
      godRayColor: 'rgba(255, 212, 128, 0.16)',
    },
  },
  {
    id: 'royal-dusk',
    name: 'Royal Dusk Cup',
    subtitle: 'Championship floodlit stadium turf with a grueling long finish.',
    surfaceLabel: 'Pro Turf',
    distance: 1400,
    prizes: [460, 290, 190, 115, 70],
    image: trackDuskImg,
    fallbackGradient: 'linear-gradient(135deg, #253456 0%, #13281d 100%)',
    speedFactor: 1.04,
    staminaDrainFactor: 1.05,
    accelFactor: 1.02,
    theme: {
      backdropImage: bgDuskImg,
      backdropCropBottom: 0.648,
      groundTexture: texTurfImg,
      groundOverlayColor: 'rgba(8, 22, 34, 1)',
      groundOverlayAlpha: 0.56,
      groundStripeAlpha: 0.11,
      sunDirection: -0.35,
      rimLightColor: 'rgba(255, 218, 136, 0.85)',
      shadowOffsetX: 12,
      shadowStretch: 1.02,
      shadowAlpha: 0.44,
      skyTop: '#111B33',
      skyMid: '#24355B',
      skyBottom: '#8C5B46',
      sunColor: '#F5C469',
      sunGlow: 'rgba(245, 196, 105, 0.25)',
      sunYRatio: 0.56,
      isDusk: true,
      isDesert: false,
      cloudColor: 'rgba(130, 115, 148, 0.35)',
      farHill: '#1C2840',
      midHill: '#16282A',
      trackBase: '#1C4A2C',
      trackStripe: '#163B23',
      trackBorder: '#0E2417',
      laneLine: 'rgba(255, 248, 225, 0.22)',
      railMain: '#E8ECEA',
      railShadow: '#8B9590',
      railPost: '#BCC5BF',
      infieldGrass: '#13311E',
      particlePrimary: '#153A1E',
      particleSecondary: '#4E3B28',
      dustColor: 'rgba(220, 212, 192, 0.38)',
      divotColor: 'rgba(8, 18, 12, 0.5)',
      hazeColor: 'rgba(255, 196, 104, 0.14)',
      godRayColor: 'rgba(255, 220, 140, 0.12)',
    },
  },
];

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'easy',
    label: 'Rookie',
    description: 'Relaxed pace to learn the track',
    aiSpeedMultiplier: 0.94,
    aiSkill: 0.55,
    rewardMultiplier: 1.0,
  },
  {
    id: 'medium',
    label: 'Contender',
    description: 'Balanced, competitive packs',
    aiSpeedMultiplier: 1.0,
    aiSkill: 0.78,
    rewardMultiplier: 1.35,
  },
  {
    id: 'pro',
    label: 'Champion',
    description: 'Tactical rivals and top purses',
    aiSpeedMultiplier: 1.05,
    aiSkill: 0.96,
    rewardMultiplier: 1.8,
  },
];

export function emptyUpgrades(): HorseUpgrades {
  return { speed: 0, stamina: 0, acceleration: 0, burst: 0 };
}

export function getUpgradeCost(currentLevel: number): number {
  return 100 + currentLevel * 90;
}

export function getEffectiveStats(
  horse: HorseConfig,
  upgrades?: HorseUpgrades
): HorseStats {
  const u = upgrades ?? emptyUpgrades();
  return {
    speed: Math.min(99, horse.baseStats.speed + u.speed * 3),
    stamina: Math.min(99, horse.baseStats.stamina + u.stamina * 3),
    acceleration: Math.min(99, horse.baseStats.acceleration + u.acceleration * 3),
    burst: Math.min(99, horse.baseStats.burst + u.burst * 3),
  };
}

export function getHorseById(id: string): HorseConfig {
  return HORSES.find((h) => h.id === id) ?? HORSES[0];
}

export function getTrackById(id: string): TrackConfig {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}

export function getDifficultyById(id: string): DifficultyConfig {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0];
}

export function formatRaceTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds - Math.floor(seconds)) * 100);
  const s = String(secs).padStart(2, '0');
  const h = String(hundredths).padStart(2, '0');
  return mins > 0 ? `${mins}:${s}.${h}` : `${s}.${h}`;
}

export function formatRankOrdinal(rank: number): string {
  switch (rank) {
    case 1:
      return '1st';
    case 2:
      return '2nd';
    case 3:
      return '3rd';
    case 4:
      return '4th';
    default:
      return `${rank}th`;
  }
}
