import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { raceAudio } from '../game/audio';
import {
  formatRaceTime,
  formatRankOrdinal,
  getDifficultyById,
  getEffectiveStats,
  HORSES,
  LANE_COUNT,
} from '../game/data';
import {
  type HoofMark,
  PIXELS_PER_METER,
  preloadTrackAssets,
  renderRaceFrame,
} from '../game/renderer';
import type {
  Difficulty,
  FloatingCallout,
  HorseConfig,
  HorseUpgrades,
  Particle,
  RaceHudSnapshot,
  RacerState,
  RaceResultEntry,
  RaceSummary,
  TrackConfig,
} from '../game/types';

interface RaceCanvasProps {
  playerHorse: HorseConfig;
  playerUpgrades?: HorseUpgrades;
  track: TrackConfig;
  difficulty: Difficulty;
  previousBest: number | null;
  muted: boolean;
  onToggleMute: () => void;
  onComplete: (summary: RaceSummary) => void;
  onExit: () => void;
}

const SWEET_START = 0.4;
const SWEET_END = 0.6;
const SPUR_COOLDOWN = 0.26;
const COUNTDOWN_STEP_SEC = 0.82;

function buildInitialRacers(
  playerHorse: HorseConfig,
  playerUpgrades?: HorseUpgrades
): RacerState[] {
  const pool = HORSES.filter((h) => h.id !== playerHorse.id);
  // Deterministic-feeling shuffle per race
  const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, LANE_COUNT - 1);
  const lineup: HorseConfig[] = [
    shuffled[0],
    shuffled[1],
    playerHorse,
    shuffled[2],
    shuffled[3],
  ];

  return lineup.map((config, idx) => {
    const isPlayer = config.id === playerHorse.id;
    return {
      id: config.id,
      config,
      laneNumber: idx + 1,
      isPlayer,
      x: 0,
      yLane: idx,
      targetLane: idx,
      speed: 0,
      stamina: 100,
      maxStamina: 100,
      exhaustedTimer: 0,
      boostTimer: 0,
      boostStrength: 0,
      spurAnim: 0,
      gallopPhase: idx * 0.9,
      lastHoofBeat: 0,
      isDrafting: false,
      draftCharge: 0,
      finished: false,
      finishTime: null,
      effectiveStats: isPlayer
        ? getEffectiveStats(config, playerUpgrades)
        : config.baseStats,
      aiDecisionTimer: 0.4 + Math.random() * 0.6,
      aiSpurCooldown: 0.6 + Math.random() * 0.9,
      aiNoiseOffset: (Math.random() - 0.5) * 1.1,
      rocketStart: false,
    };
  });
}

function getStaminaLabel(stamina: number, exhausted: boolean): string {
  if (exhausted || stamina <= 5) return 'Exhausted';
  if (stamina >= 62) return 'Strong';
  if (stamina >= 30) return 'Steady';
  return 'Low';
}

function createInitialHud(racers: RacerState[], distance: number): RaceHudSnapshot {
  return {
    phase: 'countdown',
    countdownValue: 3,
    elapsedTime: 0,
    remainingMeters: distance,
    progress: 0,
    rank: 1,
    totalRacers: racers.length,
    speedKmh: 0,
    stamina: 100,
    staminaLabel: 'Strong',
    isExhausted: false,
    isDrafting: false,
    draftCharge: 0,
    rhythmNeedle: 0.5,
    sweetSpotStart: SWEET_START,
    sweetSpotEnd: SWEET_END,
    playerLane: 2,
    finalStretch: false,
    markers: racers.map((r) => ({
      id: r.id,
      laneNumber: r.laneNumber,
      progress: 0,
      color: r.config.palette.silkPrimary,
      secondary: r.config.palette.silkSecondary,
      isPlayer: r.isPlayer,
    })),
    feedbackBanner: null,
  };
}

export function RaceCanvas({
  playerHorse,
  playerUpgrades,
  track,
  difficulty,
  previousBest,
  muted,
  onToggleMute,
  onComplete,
  onExit,
}: RaceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const [restartNonce, setRestartNonce] = useState(0);

  const initialRacersRef = useRef<RacerState[]>(
    buildInitialRacers(playerHorse, playerUpgrades)
  );
  const [hud, setHud] = useState<RaceHudSnapshot>(() =>
    createInitialHud(initialRacersRef.current, track.distance)
  );

  // Mutable simulation state stored in refs for silky 60fps
  const simRef = useRef({
    phase: 'countdown' as 'countdown' | 'racing' | 'finishing',
    countdownTimer: COUNTDOWN_STEP_SEC * 3,
    lastCountdownBeep: 4,
    goBannerTimer: 0,
    elapsedTime: 0,
    worldTime: 0,
    gateOpen: 0,
    cameraX: -12,
    racers: initialRacersRef.current,
    particles: [] as Particle[],
    hoofMarks: [] as HoofMark[],
    callouts: [] as FloatingCallout[],
    nextCalloutId: 1,
    rhythmPhase: Math.PI / 2,
    rhythmNeedle: 0.5,
    playerSpurCooldown: 0,
    rocketWindowUsed: false,
    rocketStart: false,
    perfectSpurCount: 0,
    surgeCount: 0,
    finalStretchTriggered: false,
    playerFinishDelay: 0,
    summaryEmitted: false,
    shakeMag: 0,
    feedbackBanner: null as {
      text: string;
      tone: 'gold' | 'emerald' | 'amber';
      ttl: number;
    } | null,
    lastHudPush: 0,
    reducedMotion: false,
  });

  const addCallout = useCallback(
    (text: string, color: string, worldX: number, lane: number) => {
      const sim = simRef.current;
      sim.callouts.push({
        id: sim.nextCalloutId++,
        text,
        color,
        worldX,
        lane,
        life: 0.95,
        maxLife: 0.95,
      });
    },
    []
  );

  const setBanner = useCallback(
    (text: string, tone: 'gold' | 'emerald' | 'amber', ttl = 1.4) => {
      simRef.current.feedbackBanner = { text, tone, ttl };
    },
    []
  );

  const spawnBurstSparks = useCallback(
    (racer: RacerState, count: number, color: string) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        sim.particles.push({
          x: racer.x - 1.2 + Math.random() * 1.4,
          y: -18 - Math.random() * 28,
          lane: racer.yLane,
          vx: racer.speed * 0.25 - 6 - Math.random() * 10,
          vy: -40 - Math.random() * 90,
          size: 3 + Math.random() * 3.5,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          color,
          gravity: 190,
          kind: 'spark',
          rotation: 0,
          vRot: 0,
        });
      }
    },
    []
  );

  const spawnConfetti = useCallback((racer: RacerState) => {
    const sim = simRef.current;
    const colors = ['#F2C15A', '#FFFFFF', '#D14334', '#2EB872', '#4D9DE0'];
    for (let i = 0; i < 42; i++) {
      sim.particles.push({
        x: track.distance + (Math.random() - 0.5) * 4,
        y: -85 - Math.random() * 90,
        lane: racer.yLane + (Math.random() - 0.5) * 2.4,
        vx: (Math.random() - 0.5) * 14,
        vy: -80 - Math.random() * 160,
        size: 4 + Math.random() * 4,
        life: 1.4 + Math.random() * 0.9,
        maxLife: 2.3,
        color: colors[i % colors.length],
        gravity: 240,
        kind: 'confetti',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 12,
      });
    }
  }, [track.distance]);

  const handleLaneChange = useCallback((delta: -1 | 1) => {
    if (pausedRef.current) return;
    const sim = simRef.current;
    if (sim.phase !== 'racing') return;
    const player = sim.racers.find((r) => r.isPlayer);
    if (!player || player.finished) return;

    const nextLane = Math.max(0, Math.min(LANE_COUNT - 1, player.targetLane + delta));
    if (nextLane === player.targetLane) return;

    // Gentle side-collision check so player doesn't merge inside a side-by-side rival
    const blocked = sim.racers.some(
      (other) =>
        !other.isPlayer &&
        Math.abs(other.yLane - nextLane) < 0.55 &&
        Math.abs(other.x - player.x) < 2.8
    );
    if (blocked) {
      addCallout('Lane Blocked', '#F4C983', player.x, player.yLane);
      return;
    }

    raceAudio.unlock();
    raceAudio.playLaneSwitch();
    player.targetLane = nextLane;
  }, [addCallout]);

  const handleSpur = useCallback(() => {
    if (pausedRef.current) return;
    raceAudio.unlock();
    const sim = simRef.current;
    const player = sim.racers.find((r) => r.isPlayer);
    if (!player || player.finished) return;

    // Allow rocket start right before GO
    if (sim.phase === 'countdown') {
      if (!sim.rocketWindowUsed && sim.countdownTimer <= 0.24) {
        sim.rocketWindowUsed = true;
        sim.rocketStart = true;
      } else {
        sim.rocketWindowUsed = true;
      }
      return;
    }

    if (sim.phase !== 'racing') return;

    // Also allow rocket start right after GO
    if (!sim.rocketWindowUsed && sim.elapsedTime <= 0.4) {
      sim.rocketWindowUsed = true;
      sim.rocketStart = true;
      player.boostStrength = 7.4 + (player.effectiveStats.acceleration - 65) * 0.08;
      player.boostTimer = 1.15;
      player.spurAnim = 1;
      sim.playerSpurCooldown = SPUR_COOLDOWN;
      sim.shakeMag = Math.max(sim.shakeMag, 4.5);
      raceAudio.playSpur('surge');
      spawnBurstSparks(player, 14, '#F5C451');
      addCallout('Rocket Break!', '#F5C451', player.x + 1, player.yLane);
      setBanner('Rocket Break +40 Coins', 'gold', 1.4);
      return;
    }

    if (sim.playerSpurCooldown > 0) return;

    const stats = player.effectiveStats;

    // Full slipstream draft surge!
    if (player.draftCharge >= 99.5) {
      player.draftCharge = 0;
      player.boostStrength = 7.8 + (stats.burst - 65) * 0.09;
      player.boostTimer = 1.45;
      player.exhaustedTimer = 0;
      player.spurAnim = 1;
      sim.playerSpurCooldown = SPUR_COOLDOWN;
      sim.surgeCount += 1;
      sim.shakeMag = Math.max(sim.shakeMag, 5);
      raceAudio.playSpur('surge');
      spawnBurstSparks(player, 18, '#FFE28A');
      addCallout('Slipstream Surge!', '#FFE28A', player.x + 1, player.yLane);
      setBanner('Slipstream Surge — Max Speed, Zero Drain', 'emerald', 1.4);
      return;
    }

    // Exhausted check
    if (player.exhaustedTimer > 0 || player.stamina < 6) {
      player.speed *= 0.94;
      sim.playerSpurCooldown = 0.36;
      raceAudio.playSpur('tired');
      addCallout('Exhausted!', '#F07167', player.x, player.yLane);
      return;
    }

    const staminaResist = 1 - (stats.stamina - 65) * 0.0085;
    const isPerfect =
      sim.rhythmNeedle >= SWEET_START && sim.rhythmNeedle <= SWEET_END;

    if (isPerfect) {
      const cost = 7.4 * staminaResist * track.staminaDrainFactor;
      player.stamina = Math.max(0, player.stamina - cost);
      player.boostStrength = 5.4 + (stats.burst - 65) * 0.08;
      player.boostTimer = 0.95;
      player.spurAnim = 1;
      sim.perfectSpurCount += 1;
      sim.shakeMag = Math.max(sim.shakeMag, 3.2);
      raceAudio.playSpur('perfect');
      spawnBurstSparks(player, 10, '#F2C15A');
      addCallout('Perfect!', '#F2C15A', player.x + 0.5, player.yLane);
    } else {
      const cost = 11.4 * staminaResist * track.staminaDrainFactor;
      player.stamina = Math.max(0, player.stamina - cost);
      player.boostStrength = 3.2 + (stats.burst - 65) * 0.055;
      player.boostTimer = 0.65;
      player.spurAnim = 0.85;
      raceAudio.playSpur('good');
      spawnBurstSparks(player, 4, '#F5F6F2');
    }

    if (player.stamina <= 0.1) {
      player.stamina = 0;
      player.exhaustedTimer = 1.75;
      addCallout('Out of Stamina!', '#F07167', player.x, player.yLane);
    }

    sim.playerSpurCooldown = SPUR_COOLDOWN;
  }, [addCallout, setBanner, spawnBurstSparks, track.staminaDrainFactor]);

  const handleRestart = useCallback(() => {
    raceAudio.playClick();
    const freshRacers = buildInitialRacers(playerHorse, playerUpgrades);
    initialRacersRef.current = freshRacers;
    simRef.current = {
      phase: 'countdown',
      countdownTimer: COUNTDOWN_STEP_SEC * 3,
      lastCountdownBeep: 4,
      goBannerTimer: 0,
      elapsedTime: 0,
      worldTime: 0,
      gateOpen: 0,
      cameraX: -12,
      racers: freshRacers,
      particles: [],
      hoofMarks: [],
      callouts: [],
      nextCalloutId: 1,
      rhythmPhase: Math.PI / 2,
      rhythmNeedle: 0.5,
      playerSpurCooldown: 0,
      rocketWindowUsed: false,
      rocketStart: false,
      perfectSpurCount: 0,
      surgeCount: 0,
      finalStretchTriggered: false,
      playerFinishDelay: 0,
      summaryEmitted: false,
      shakeMag: 0,
      feedbackBanner: null,
      lastHudPush: 0,
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
    setPaused(false);
    setHud(createInitialHud(freshRacers, track.distance));
    setRestartNonce((n) => n + 1);
  }, [playerHorse, playerUpgrades, track.distance]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowRight' ||
        e.code === 'ArrowLeft'
      ) {
        e.preventDefault();
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (simRef.current.phase !== 'finishing') {
          setPaused((prev) => !prev);
        }
        return;
      }
      if (pausedRef.current) return;

      if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        handleSpur();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        handleLaneChange(-1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        handleLaneChange(1);
      }
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLaneChange, handleSpur]);

  // Main animation & physics loop
  useEffect(() => {
    preloadTrackAssets(track);
    simRef.current.reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const diffCfg = getDifficultyById(difficulty);
    let rafId = 0;
    let lastTs = performance.now();

    const emitSummary = () => {
      const sim = simRef.current;
      if (sim.summaryEmitted) return;
      sim.summaryEmitted = true;

      const sorted = [...sim.racers].sort((a, b) => {
        const ta = a.finishTime ?? sim.elapsedTime + Math.max(0.05, (track.distance - a.x) / Math.max(24, a.speed));
        const tb = b.finishTime ?? sim.elapsedTime + Math.max(0.05, (track.distance - b.x) / Math.max(24, b.speed));
        return ta - tb;
      });

      const resolvedTimes = sorted.map(
        (r) =>
          r.finishTime ??
          sim.elapsedTime + Math.max(0.05, (track.distance - r.x) / Math.max(24, r.speed))
      );
      const winnerTime = resolvedTimes[0];

      const standings: RaceResultEntry[] = sorted.map((r, idx) => {
        const rank = idx + 1;
        const basePrize = track.prizes[idx] ?? 25;
        return {
          rank,
          horseId: r.config.id,
          name: r.config.name,
          laneNumber: r.laneNumber,
          isPlayer: r.isPlayer,
          finishTime: resolvedTimes[idx],
          gap: idx === 0 ? 0 : resolvedTimes[idx] - winnerTime,
          silkPrimary: r.config.palette.silkPrimary,
          silkSecondary: r.config.palette.silkSecondary,
          prize: Math.round(basePrize * diffCfg.rewardMultiplier),
        };
      });

      const playerEntry = standings.find((s) => s.isPlayer) ?? standings[0];
      const basePrize = track.prizes[playerEntry.rank - 1] ?? 25;
      const difficultyBonus = Math.round(basePrize * (diffCfg.rewardMultiplier - 1));
      const rocketStartBonus = sim.rocketStart ? 40 : 0;
      const perfectSpurBonus = Math.min(160, sim.perfectSpurCount * 12);
      const totalEarned =
        basePrize + difficultyBonus + rocketStartBonus + perfectSpurBonus;

      const isNewBest =
        previousBest === null || playerEntry.finishTime < previousBest;

      onComplete({
        trackId: track.id,
        trackName: track.name,
        distance: track.distance,
        difficulty,
        playerRank: playerEntry.rank,
        playerTime: playerEntry.finishTime,
        isNewBest,
        previousBest,
        basePrize,
        difficultyBonus,
        rocketStartBonus,
        perfectSpurCount: sim.perfectSpurCount,
        perfectSpurBonus,
        surgeCount: sim.surgeCount,
        totalEarned,
        standings,
      });
    };

    const spawnHoofParticles = (racer: RacerState) => {
      const sim = simRef.current;
      const theme = track.theme;

      // Stamp physical hoof divot / imprint onto track surface
      sim.hoofMarks.push({
        x: racer.x - 0.8 + (Math.random() - 0.5) * 1.4,
        lane: racer.yLane,
        offsetY: (Math.random() - 0.5) * 7,
        size: theme.isDesert ? 2.8 + Math.random() * 1.6 : 2.3 + Math.random() * 1.4,
        alpha: theme.isDesert ? 0.42 : 0.36,
      });
      if (sim.hoofMarks.length > 160) {
        sim.hoofMarks.shift();
      }

      for (let i = 0; i < 3; i++) {
        sim.particles.push({
          x: racer.x - 1.1 + Math.random() * 1.8,
          y: -2,
          lane: racer.yLane,
          vx: -4 - Math.random() * 7,
          vy: -48 - Math.random() * 64,
          size: 2.6 + Math.random() * 3,
          life: 0.36 + Math.random() * 0.22,
          maxLife: 0.58,
          color: i === 0 ? theme.particlePrimary : theme.particleSecondary,
          gravity: 270,
          kind: 'clod',
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 12,
        });
      }
      if (Math.random() < (theme.isDesert ? 0.95 : 0.65)) {
        sim.particles.push({
          x: racer.x - 1.5,
          y: -5,
          lane: racer.yLane,
          vx: -2.2 - Math.random() * 3.5,
          vy: -14 - Math.random() * 18,
          size: theme.isDesert ? 9.5 + Math.random() * 4 : 6.5 + Math.random() * 3,
          life: 0.55 + Math.random() * 0.28,
          maxLife: 0.85,
          color: theme.dustColor,
          gravity: -14,
          kind: 'dust',
          rotation: 0,
          vRot: 0,
        });
      }
    };

    const step = (now: number) => {
      rafId = requestAnimationFrame(step);
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const sim = simRef.current;
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(320, Math.floor(rect.width));
      const targetH = Math.max(260, Math.floor(rect.height));

      if (canvas.width !== Math.floor(targetW * dpr) || canvas.height !== Math.floor(targetH * dpr)) {
        canvas.width = Math.floor(targetW * dpr);
        canvas.height = Math.floor(targetH * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (!pausedRef.current) {
        sim.worldTime += dt;

        // Phase: Countdown
        if (sim.phase === 'countdown') {
          sim.countdownTimer -= dt;
          const displayStep = Math.ceil(sim.countdownTimer / COUNTDOWN_STEP_SEC);
          if (displayStep < sim.lastCountdownBeep && displayStep >= 1) {
            sim.lastCountdownBeep = displayStep;
            raceAudio.playCountdown(displayStep);
          }

          if (sim.countdownTimer <= 0) {
            sim.phase = 'racing';
            sim.goBannerTimer = 0.7;
            raceAudio.playCountdown(0);

            // Apply queued rocket start
            const player = sim.racers.find((r) => r.isPlayer);
            if (player && sim.rocketStart) {
              player.boostStrength =
                7.4 + (player.effectiveStats.acceleration - 65) * 0.08;
              player.boostTimer = 1.15;
              player.spurAnim = 1;
              sim.shakeMag = 4.5;
              raceAudio.playSpur('surge');
              spawnBurstSparks(player, 14, '#F5C451');
              addCallout('Rocket Break!', '#F5C451', player.x + 1, player.yLane);
              setBanner('Rocket Break +40 Coins', 'gold', 1.4);
            }
          }
        } else {
          // Racing or Finishing
          sim.gateOpen = Math.min(1, sim.gateOpen + dt * 5.2);
          sim.goBannerTimer = Math.max(0, sim.goBannerTimer - dt);
          sim.elapsedTime += dt;
          sim.playerSpurCooldown = Math.max(0, sim.playerSpurCooldown - dt);

          const player = sim.racers.find((r) => r.isPlayer)!;
          const playerProgress = Math.min(1, player.x / track.distance);

          // Rhythm needle advances smoothly with gallop pace
          const needleSpeed = 2.65 + Math.min(0.85, player.speed / 46);
          sim.rhythmPhase += dt * needleSpeed;
          sim.rhythmNeedle = 0.5 - 0.5 * Math.cos(sim.rhythmPhase);

          // Update racers
          for (const r of sim.racers) {
            r.spurAnim = Math.max(0, r.spurAnim - dt * 3.8);
            r.exhaustedTimer = Math.max(0, r.exhaustedTimer - dt);
            r.boostTimer = Math.max(0, r.boostTimer - dt);

            if (r.finished) {
              // Gentle coasting slowdown past finish line
              const coastTarget = 16;
              r.speed += (coastTarget - r.speed) * Math.min(1, dt * 1.8);
              r.x += r.speed * dt;
              r.gallopPhase += dt * r.speed * 0.44;
              continue;
            }

            // Detect slipstream drafting
            const ahead = sim.racers.find(
              (other) =>
                other.id !== r.id &&
                !other.finished &&
                Math.abs(other.yLane - r.yLane) < 0.46 &&
                other.x - r.x >= 3.2 &&
                other.x - r.x <= 15.5
            );
            r.isDrafting = Boolean(ahead && r.speed > 18);

            if (r.isDrafting) {
              r.draftCharge = Math.min(100, r.draftCharge + dt * 31);
            } else if (r.isPlayer) {
              // Slowly decay draft charge only when not full and not drafting
              if (r.draftCharge < 99.5) {
                r.draftCharge = Math.max(0, r.draftCharge - dt * 6);
              }
            }

            // Base speed from stats
            const stats = r.effectiveStats;
            let baseCruise =
              (30.4 + (stats.speed - 65) * 0.145) * track.speedFactor;

            if (!r.isPlayer) {
              // AI style pacing curve
              const progress = r.x / track.distance;
              let styleMod = 1.0;
              if (r.config.style === 'front') {
                styleMod = progress < 0.4 ? 1.035 : progress > 0.78 ? 0.98 : 1.0;
              } else if (r.config.style === 'closer') {
                styleMod = progress < 0.45 ? 0.975 : progress > 0.7 ? 1.045 : 1.0;
              } else {
                styleMod = progress > 0.72 ? 1.018 : 1.0;
              }

              // Very subtle rubber-band to keep packs exciting (±2.5%)
              const gapMeters = player.x - r.x;
              const rubber = Math.max(-0.024, Math.min(0.026, gapMeters * 0.0008));

              baseCruise *= diffCfg.aiSpeedMultiplier * styleMod * (1 + rubber);
              baseCruise +=
                Math.sin(sim.elapsedTime * 0.9 + r.aiNoiseOffset * 3) * 0.45 +
                r.aiNoiseOffset * 0.35;

              // AI decisions: spur & lane switching
              r.aiSpurCooldown -= dt;
              r.aiDecisionTimer -= dt;

              const wantsPush =
                (r.config.style === 'front' && progress < 0.35 && r.stamina > 45) ||
                (r.config.style === 'closer' && progress > 0.68 && r.stamina > 12) ||
                (r.config.style === 'stalker' && progress > 0.7 && r.stamina > 18) ||
                (progress > 0.82 && r.stamina > 8);

              if (
                r.aiSpurCooldown <= 0 &&
                r.exhaustedTimer <= 0 &&
                (wantsPush || (r.stamina > 82 && Math.random() < diffCfg.aiSkill))
              ) {
                const isAiPerfect = Math.random() < diffCfg.aiSkill * 0.65;
                const resist = 1 - (stats.stamina - 65) * 0.008;
                const cost = (isAiPerfect ? 7.8 : 11.2) * resist * track.staminaDrainFactor;
                r.stamina = Math.max(0, r.stamina - cost);
                r.boostStrength =
                  (isAiPerfect ? 4.9 : 2.9) + (stats.burst - 65) * 0.06;
                r.boostTimer = isAiPerfect ? 0.85 : 0.6;
                r.spurAnim = 0.85;
                r.aiSpurCooldown = (1.05 - diffCfg.aiSkill * 0.38) + Math.random() * 0.55;
                if (r.stamina <= 0.1) r.exhaustedTimer = 1.6;
              }

              if (r.aiDecisionTimer <= 0) {
                r.aiDecisionTimer = 0.9 + Math.random() * 1.4;
                // Overtake if stuck directly behind a slower horse close up
                if (ahead && ahead.x - r.x < 5.5 && r.speed >= ahead.speed - 0.5) {
                  const candidates = [r.targetLane - 1, r.targetLane + 1].filter(
                    (l) => l >= 0 && l < LANE_COUNT
                  );
                  for (const cand of candidates) {
                    const free = !sim.racers.some(
                      (o) =>
                        o.id !== r.id &&
                        Math.abs(o.yLane - cand) < 0.6 &&
                        Math.abs(o.x - r.x) < 4
                    );
                    if (free) {
                      r.targetLane = cand;
                      break;
                    }
                  }
                }
              }
            }

            // Passive stamina recovery
            if (r.boostTimer <= 0) {
              const baseRec = 2.9 + (stats.stamina - 65) * 0.085;
              const draftBonus = r.isDrafting ? 4.5 : 0;
              r.stamina = Math.min(r.maxStamina, r.stamina + (baseRec + draftBonus) * dt);
            }

            const exhaustedMod = r.exhaustedTimer > 0 ? 0.85 : 1.0;
            const draftSpeedMod = r.isDrafting ? 0.9 : 0;
            const boostAdd =
              r.boostTimer > 0
                ? r.boostStrength * Math.min(1, r.boostTimer * 2.2)
                : 0;

            const targetSpeed = baseCruise * exhaustedMod + draftSpeedMod + boostAdd;
            const accelRate =
              (2.6 + (stats.acceleration - 65) * 0.055) * track.accelFactor;
            const rate = targetSpeed > r.speed ? accelRate : 2.9;
            r.speed += (targetSpeed - r.speed) * Math.min(1, dt * rate);

            // Prevent passing straight through same-lane horse
            const directlyAhead = sim.racers.find(
              (o) =>
                o.id !== r.id &&
                !o.finished &&
                Math.abs(o.yLane - r.yLane) < 0.42 &&
                o.x > r.x &&
                o.x - r.x < 3.1
            );
            if (directlyAhead && r.speed > directlyAhead.speed) {
              r.speed = Math.max(directlyAhead.speed - 0.3, r.speed * 0.95);
            }

            r.x += r.speed * dt;
            r.yLane += (r.targetLane - r.yLane) * Math.min(1, dt * 6.8);

            // Gallop phase & hoof particles / audio
            r.gallopPhase += dt * (r.speed * 0.46 + (r.boostTimer > 0 ? 1.8 : 0));
            const beatIndex = Math.floor(r.gallopPhase / Math.PI);
            if (beatIndex !== r.lastHoofBeat && r.speed > 10) {
              r.lastHoofBeat = beatIndex;
              if (r.isPlayer || Math.abs(r.x - player.x) < 28) {
                spawnHoofParticles(r);
              }
              if (r.isPlayer && beatIndex % 2 === 0) {
                raceAudio.playHoof(
                  track.theme.isDesert,
                  r.boostTimer > 0 ? 1.25 : 0.85
                );
              }
            }

            // Sweat particles if player is exhausted
            if (r.isPlayer && r.exhaustedTimer > 0 && Math.random() < dt * 10) {
              sim.particles.push({
                x: r.x + 1.2,
                y: -52,
                lane: r.yLane,
                vx: -4 + Math.random() * 2,
                vy: -20 - Math.random() * 25,
                size: 2.5,
                life: 0.4,
                maxLife: 0.4,
                color: '#A8E1FF',
                gravity: 220,
                kind: 'sweat',
                rotation: 0,
                vRot: 0,
              });
            }

            // Check finish line crossing
            if (r.x >= track.distance) {
              r.finished = true;
              r.finishTime = sim.elapsedTime;
              if (r.isPlayer) {
                sim.phase = 'finishing';
                const currentRank =
                  sim.racers.filter((o) => o.finished && o.id !== r.id).length + 1;
                raceAudio.playFinish(currentRank === 1);
                spawnConfetti(r);
                setBanner(
                  currentRank === 1
                    ? '1st Place — Photo Finish Victory!'
                    : `Finished in ${formatRankOrdinal(currentRank)} Place`,
                  currentRank === 1 ? 'gold' : 'emerald',
                  2.4
                );
              }
            }
          }

          // Final stretch cue
          if (
            !sim.finalStretchTriggered &&
            track.distance - player.x <= 250 &&
            sim.phase === 'racing'
          ) {
            sim.finalStretchTriggered = true;
            raceAudio.playFinalStretch();
            setBanner('Final Stretch — 250m to Go', 'amber', 1.9);
          }

          // Smooth camera tracking
          const desiredCam = player.x - (targetW * 0.28) / PIXELS_PER_METER;
          sim.cameraX += (desiredCam - sim.cameraX) * Math.min(1, dt * 6.5);

          // Wait briefly after player finishes so confetti & crossing feel great
          if (sim.phase === 'finishing') {
            sim.playerFinishDelay += dt;
            const allDone = sim.racers.every((r) => r.finished);
            if ((allDone && sim.playerFinishDelay > 1.0) || sim.playerFinishDelay > 1.8) {
              emitSummary();
            }
          }

          // Update hoof marks fade
          for (let i = sim.hoofMarks.length - 1; i >= 0; i--) {
            const m = sim.hoofMarks[i];
            if (m.x < sim.cameraX - 6) {
              sim.hoofMarks.splice(i, 1);
            } else {
              m.alpha = Math.max(0, m.alpha - dt * 0.08);
            }
          }

          // Update particles
          for (let i = sim.particles.length - 1; i >= 0; i--) {
            const p = sim.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
              sim.particles.splice(i, 1);
              continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += p.gravity * dt;
            p.rotation += p.vRot * dt;
          }

          // Update callouts
          for (let i = sim.callouts.length - 1; i >= 0; i--) {
            sim.callouts[i].life -= dt;
            if (sim.callouts[i].life <= 0) {
              sim.callouts.splice(i, 1);
            }
          }

          // Update feedback banner
          if (sim.feedbackBanner) {
            sim.feedbackBanner.ttl -= dt;
            if (sim.feedbackBanner.ttl <= 0) sim.feedbackBanner = null;
          }

          // Decay screen shake
          sim.shakeMag = Math.max(0, sim.shakeMag - dt * 16);

          // Keep camera anchored nicely at start during early progress
          if (playerProgress < 0.002) {
            sim.cameraX = Math.max(-14, sim.cameraX);
          }
        }
      }

      // Render frame
      ctx.save();
      ctx.scale(dpr, dpr);
      const player = sim.racers.find((r) => r.isPlayer)!;
      renderRaceFrame(ctx, {
        width: targetW,
        height: targetH,
        time: sim.worldTime,
        cameraX: sim.cameraX,
        gateOpen: sim.gateOpen,
        track,
        racers: sim.racers,
        particles: sim.particles,
        hoofMarks: sim.hoofMarks,
        callouts: sim.callouts,
        shakeX: (Math.random() - 0.5) * sim.shakeMag * 2,
        shakeY: (Math.random() - 0.5) * sim.shakeMag * 1.4,
        playerBurstIntensity:
          player.boostTimer > 0 ? Math.min(1, player.boostStrength / 7.5) : 0,
        finalStretch:
          sim.phase === 'racing' && track.distance - player.x <= 250,
        reducedMotion: sim.reducedMotion,
      });
      ctx.restore();

      // Throttle React HUD state updates (~30fps)
      if (now - sim.lastHudPush >= 32) {
        sim.lastHudPush = now;
        const sorted = [...sim.racers].sort((a, b) => {
          if (a.finished && b.finished) {
            return (a.finishTime ?? 0) - (b.finishTime ?? 0);
          }
          if (a.finished) return -1;
          if (b.finished) return 1;
          return b.x - a.x;
        });
        const rank = sorted.findIndex((r) => r.isPlayer) + 1;
        const countdownVal =
          sim.phase === 'countdown'
            ? Math.max(1, Math.ceil(sim.countdownTimer / COUNTDOWN_STEP_SEC))
            : sim.goBannerTimer > 0
            ? 0
            : -1;

        setHud({
          phase: sim.phase,
          countdownValue: countdownVal,
          elapsedTime: sim.elapsedTime,
          remainingMeters: Math.max(0, Math.ceil(track.distance - player.x)),
          progress: Math.min(1, player.x / track.distance),
          rank,
          totalRacers: sim.racers.length,
          speedKmh: Math.round(player.speed * 1.95),
          stamina: Math.round(player.stamina),
          staminaLabel: getStaminaLabel(player.stamina, player.exhaustedTimer > 0),
          isExhausted: player.exhaustedTimer > 0,
          isDrafting: player.isDrafting,
          draftCharge: Math.round(player.draftCharge),
          rhythmNeedle: sim.rhythmNeedle,
          sweetSpotStart: SWEET_START,
          sweetSpotEnd: SWEET_END,
          playerLane: player.targetLane,
          finalStretch:
            sim.phase === 'racing' && track.distance - player.x <= 250,
          markers: sim.racers.map((r) => ({
            id: r.id,
            laneNumber: r.laneNumber,
            progress: Math.max(0, Math.min(1, r.x / track.distance)),
            color: r.config.palette.silkPrimary,
            secondary: r.config.palette.silkSecondary,
            isPlayer: r.isPlayer,
          })),
          feedbackBanner: sim.feedbackBanner
            ? {
                text: sim.feedbackBanner.text,
                tone: sim.feedbackBanner.tone,
              }
            : null,
        });
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    addCallout,
    difficulty,
    onComplete,
    previousBest,
    restartNonce,
    setBanner,
    spawnBurstSparks,
    spawnConfetti,
    track,
  ]);

  const surgeReady = hud.draftCharge >= 100;
  const inSweetSpot =
    hud.rhythmNeedle >= hud.sweetSpotStart &&
    hud.rhythmNeedle <= hud.sweetSpotEnd;

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#0C2118] select-none">
      {/* Top HUD strip */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-[#0F281E] px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-4 text-sm sm:gap-6">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-xs text-[#9FB3A7]">Pos</span>
            <span className="font-display text-xl font-bold text-[#F2C15A] tabular-nums">
              {hud.rank}
            </span>
            <span className="text-xs text-[#7E9688] tabular-nums">
              / {hud.totalRacers}
            </span>
          </div>

          <span className="hidden h-4 w-px bg-white/15 sm:inline-block" aria-hidden="true" />

          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-xs text-[#9FB3A7]">Remaining</span>
            <span className="font-mono text-base font-semibold text-[#F4F6F2] tabular-nums">
              {hud.remainingMeters}m
            </span>
          </div>

          <span className="hidden h-4 w-px bg-white/15 md:inline-block" aria-hidden="true" />

          <div className="hidden items-baseline gap-1.5 whitespace-nowrap md:flex">
            <span className="text-xs text-[#9FB3A7]">Time</span>
            <span className="font-mono text-base font-semibold text-[#F4F6F2] tabular-nums">
              {formatRaceTime(hud.elapsedTime)}
            </span>
          </div>
        </div>

        {/* Mini-track race progress strip */}
        <div
          dir="ltr"
          className="relative mx-2 hidden h-7 max-w-md flex-1 items-center lg:flex"
          aria-label="Race progress"
        >
          <div className="h-1.5 w-full rounded-sm bg-white/12" />
          <div
            className="absolute left-0 h-1.5 rounded-sm bg-[#E5A93C]/50"
            style={{ width: `${hud.progress * 100}%` }}
          />
          {hud.markers.map((m) => (
            <div
              key={m.id}
              className={`absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-sm border text-[10px] font-bold tabular-nums transition-transform duration-75 ${
                m.isPlayer
                  ? 'z-20 h-6 w-6 border-[#F2C15A] text-white shadow-sm'
                  : 'z-10 h-4.5 w-4.5 border-white/50 text-white/90'
              }`}
              style={{
                left: `${m.progress * 100}%`,
                backgroundColor: m.color,
              }}
            >
              {m.laneNumber}
            </div>
          ))}
          <Flag
            className="absolute -right-5 h-3.5 w-3.5 text-[#F2C15A]"
            aria-hidden="true"
          />
        </div>

        {/* Utility controls */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden text-xs text-[#9FB3A7] xl:inline whitespace-nowrap">
            {track.name} · {playerHorse.name}
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-white/12 bg-white/5 text-[#E5ECE7] transition-colors hover:bg-white/10"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              raceAudio.playClick();
              setPaused((p) => !p);
            }}
            aria-label={paused ? 'Resume' : 'Pause'}
            className="flex h-9 items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3 text-xs font-medium text-[#E5ECE7] transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
          </button>
        </div>
      </header>

      {/* Main Live Race Canvas */}
      <div ref={containerRef} className="relative min-h-0 flex-1 w-full bg-[#133628]">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Subtle non-blocking event banner in sky area */}
        {hud.feedbackBanner && !paused && (
          <div className="pointer-events-none absolute inset-x-0 top-5 flex justify-center px-4">
            <div
              className={`rounded-md border px-5 py-1.5 font-display text-base font-bold tracking-wide shadow-md backdrop-blur-sm sm:text-lg ${
                hud.feedbackBanner.tone === 'gold'
                  ? 'border-[#F2C15A]/70 bg-[#12271D]/88 text-[#F7D070]'
                  : hud.feedbackBanner.tone === 'amber'
                  ? 'border-[#E58A3C]/70 bg-[#1E1C16]/88 text-[#F7B977]'
                  : 'border-[#45B880]/70 bg-[#10291E]/88 text-[#8EE6B8]'
              }`}
            >
              {hud.feedbackBanner.text}
            </div>
          </div>
        )}

        {/* Starting gate countdown */}
        {hud.countdownValue >= 0 && !paused && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/15">
            <div
              className={`font-display font-extrabold drop-shadow-[0_4px_18px_rgba(0,0,0,0.75)] ${
                hud.countdownValue === 0
                  ? 'text-6xl text-[#F2C15A] sm:text-7xl'
                  : 'text-7xl text-white sm:text-8xl tabular-nums'
              }`}
            >
              {hud.countdownValue === 0 ? 'GO!' : hud.countdownValue}
            </div>
            {hud.countdownValue > 0 && (
              <p className="mt-2 rounded bg-[#0C2118]/75 px-3 py-1 text-xs text-[#D7E3DC] sm:text-sm">
                Hit Spur right as the gate opens for a Rocket Break
              </p>
            )}
          </div>
        )}

        {/* Pause overlay */}
        {paused && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#07150F]/75 backdrop-blur-xs px-4">
            <div className="w-full max-w-sm rounded-lg border border-white/14 bg-[#122B20] p-6 text-center shadow-xl">
              <h2 className="font-display text-2xl font-bold text-white">
                Race Paused
              </h2>
              <p className="mt-1 text-sm text-[#A5B8AD]">
                {track.name} · {hud.remainingMeters}m remaining
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    raceAudio.playClick();
                    setPaused(false);
                  }}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#E5A93C] px-4 text-sm font-bold text-[#102118] transition-colors hover:bg-[#F2C15A] whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  Resume Race
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 text-sm font-medium text-[#F4F6F2] transition-colors hover:bg-white/10 whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  Restart Race
                </button>
                <button
                  type="button"
                  onClick={() => {
                    raceAudio.playClick();
                    onExit();
                  }}
                  className="h-10 w-full rounded-md text-sm font-medium text-[#A5B8AD] transition-colors hover:bg-white/5 hover:text-white whitespace-nowrap"
                >
                  Back to Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom control dock */}
      <footer className="shrink-0 border-t border-white/10 bg-[#0F281E] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
          {/* Stamina + Draft + Rhythm Gauges */}
          <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
            {/* Stamina */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#CBD8D0]">Stamina</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    hud.isExhausted || hud.stamina < 25
                      ? 'text-[#F07167]'
                      : hud.stamina < 55
                      ? 'text-[#F2C15A]'
                      : 'text-[#6AD19A]'
                  }`}
                >
                  {hud.stamina}% · {hud.staminaLabel}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-sm bg-black/40">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hud.isExhausted || hud.stamina < 25
                      ? 'bg-[#D94E43]'
                      : hud.stamina < 55
                      ? 'bg-[#E5A93C]'
                      : 'bg-[#3AA76D]'
                  }`}
                  style={{ width: `${hud.stamina}%` }}
                />
              </div>
            </div>

            {/* Draft / Slipstream */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 font-medium text-[#CBD8D0]">
                  <Wind className="h-3.5 w-3.5 text-[#88D4F5]" aria-hidden="true" />
                  Slipstream
                </span>
                <span className="font-mono font-semibold text-[#D6E8F0] tabular-nums">
                  {surgeReady
                    ? 'Ready!'
                    : hud.isDrafting
                    ? `Drafting · ${hud.draftCharge}%`
                    : `${hud.draftCharge}%`}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-sm bg-black/40">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    surgeReady ? 'bg-[#F2C15A]' : 'bg-[#4BAAD8]'
                  }`}
                  style={{ width: `${hud.draftCharge}%` }}
                />
              </div>
            </div>

            {/* Rhythm Sweet-Spot Gauge */}
            <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#CBD8D0]">Spur Rhythm</span>
                <span
                  className={`text-xs font-semibold ${
                    surgeReady
                      ? 'text-[#F2C15A]'
                      : inSweetSpot
                      ? 'text-[#F2C15A]'
                      : 'text-[#8FA598]'
                  }`}
                >
                  {surgeReady ? 'Surge Ready' : inSweetSpot ? 'Perfect Zone' : 'Time the Gold Zone'}
                </span>
              </div>
              <div
                dir="ltr"
                className="relative h-2.5 w-full overflow-hidden rounded-sm bg-black/45"
                aria-hidden="true"
              >
                <div
                  className="absolute inset-y-0 bg-[#E5A93C]/80"
                  style={{
                    left: `${hud.sweetSpotStart * 100}%`,
                    width: `${(hud.sweetSpotEnd - hud.sweetSpotStart) * 100}%`,
                  }}
                />
                <div
                  className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 bg-white shadow-[0_0_6px_rgba(255,255,255,0.95)]"
                  style={{ left: `${hud.rhythmNeedle * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleLaneChange(-1)}
              disabled={hud.playerLane === 0 || paused}
              className="flex h-12 flex-1 items-center justify-center gap-1 rounded-md border border-white/15 bg-white/6 px-3.5 text-sm font-medium text-[#F4F6F2] transition-colors hover:bg-white/12 active:scale-[0.98] disabled:opacity-40 md:flex-none whitespace-nowrap"
              aria-label="Move to upper lane"
            >
              <ChevronUp className="h-4 w-4" />
              Up
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleSpur();
              }}
              disabled={paused}
              className={`flex h-12 flex-[1.8] items-center justify-center gap-2 rounded-md px-6 font-display text-base font-bold transition-transform active:scale-[0.97] md:min-w-44 md:flex-none whitespace-nowrap ${
                surgeReady
                  ? 'bg-[#FFE082] text-[#0D1E15] shadow-[0_0_18px_rgba(242,193,90,0.45)] hover:bg-[#FFEBAA]'
                  : hud.isExhausted
                  ? 'bg-[#463631] text-[#D7B5AD]'
                  : inSweetSpot
                  ? 'bg-[#F2C15A] text-[#0D1E15] hover:bg-[#F7CF73]'
                  : 'bg-[#E5A93C] text-[#0D1E15] hover:bg-[#F2C15A]'
              }`}
            >
              <Zap className="h-4 w-4" />
              {surgeReady ? 'Wind Surge' : 'Spur'}
              <span className="hidden font-mono text-[11px] font-semibold opacity-70 lg:inline">
                Space
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleLaneChange(1)}
              disabled={hud.playerLane === LANE_COUNT - 1 || paused}
              className="flex h-12 flex-1 items-center justify-center gap-1 rounded-md border border-white/15 bg-white/6 px-3.5 text-sm font-medium text-[#F4F6F2] transition-colors hover:bg-white/12 active:scale-[0.98] disabled:opacity-40 md:flex-none whitespace-nowrap"
              aria-label="Move to lower lane"
            >
              <ChevronDown className="h-4 w-4" />
              Down
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
