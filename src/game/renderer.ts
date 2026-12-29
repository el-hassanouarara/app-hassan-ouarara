import { LANE_COUNT } from './data';
import type {
  FloatingCallout,
  HorsePalette,
  Particle,
  RacerState,
  SilkPattern,
  TrackConfig,
} from './types';

export const PIXELS_PER_METER = 21;

export interface HoofMark {
  x: number; // world meters
  lane: number; // visual lane 0..4
  offsetY: number; // small vertical scatter
  size: number;
  alpha: number;
}

export interface RenderContextState {
  width: number;
  height: number;
  time: number;
  cameraX: number; // meters at left edge of viewport
  gateOpen: number; // 0..1
  track: TrackConfig;
  racers: RacerState[];
  particles: Particle[];
  hoofMarks: HoofMark[];
  callouts: FloatingCallout[];
  shakeX: number;
  shakeY: number;
  playerBurstIntensity: number; // 0..1
  finalStretch: boolean;
  reducedMotion: boolean;
}

export interface DrawHorseOptions {
  palette: HorsePalette;
  x: number;
  groundY: number;
  scale: number;
  gallopPhase: number;
  speed: number;
  time: number;
  spurAnim?: number;
  laneNumber?: number;
  isPlayer?: boolean;
  exhausted?: boolean;
  draftReady?: boolean;
  rimLightColor?: string;
  shadowOffsetX?: number;
  shadowStretch?: number;
  shadowAlpha?: number;
  showShadow?: boolean;
  showChevron?: boolean;
  reducedMotion?: boolean;
}

// Preloaded HTMLImageElement cache for real stadium backdrops & ground textures
const imageCache = new Map<string, { img: HTMLImageElement; ready: boolean }>();

function getCachedImage(src: string): HTMLImageElement | null {
  let entry = imageCache.get(src);
  if (!entry) {
    const img = new Image();
    img.decoding = 'async';
    entry = { img, ready: false };
    img.onload = () => {
      entry!.ready = img.naturalWidth > 0;
    };
    img.onerror = () => {
      entry!.ready = false;
    };
    img.src = src;
    imageCache.set(src, entry);
  }
  return entry.ready ? entry.img : null;
}

export function preloadTrackAssets(track: TrackConfig): void {
  getCachedImage(track.theme.backdropImage);
  getCachedImage(track.theme.groundTexture);
}

export function getTrackGeometry(height: number) {
  const skyBottom = Math.round(height * 0.43);
  const trackTop = Math.round(height * 0.465);
  const trackBottom = Math.round(height * 0.905);
  const trackHeight = trackBottom - trackTop;
  const laneHeight = trackHeight / LANE_COUNT;
  return {
    skyBottom,
    trackTop,
    trackBottom,
    trackHeight,
    laneHeight,
  };
}

export function laneToScreenY(lane: number, height: number): number {
  const { trackTop, laneHeight } = getTrackGeometry(height);
  return trackTop + (lane + 0.72) * laneHeight;
}

export function renderRaceFrame(
  ctx: CanvasRenderingContext2D,
  state: RenderContextState
): void {
  const { width, height, track, cameraX, time, reducedMotion } = state;
  const theme = track.theme;
  const geo = getTrackGeometry(height);

  ctx.save();
  if (!reducedMotion && (state.shakeX !== 0 || state.shakeY !== 0)) {
    ctx.translate(state.shakeX, state.shakeY);
  }

  // 1. Photorealistic panoramic stadium / desert / twilight backdrop
  drawBackdropPanorama(ctx, width, geo.skyBottom, cameraX, time, track, reducedMotion);

  // Subtle camera flashes inside the grandstand on final stretch / finish
  if (!reducedMotion && (state.finalStretch || state.playerBurstIntensity > 0.4)) {
    drawGrandstandFlashes(ctx, width, geo.skyBottom, time, state.finalStretch ? 1 : 0.45);
  }

  // 2. Narrow infield grass / sand verge between panorama bottom and inner rail
  const vergeGrad = ctx.createLinearGradient(0, geo.skyBottom - 4, 0, geo.trackTop + 4);
  vergeGrad.addColorStop(0, theme.infieldGrass);
  vergeGrad.addColorStop(1, theme.trackBorder);
  ctx.fillStyle = vergeGrad;
  ctx.fillRect(-16, geo.skyBottom - 2, width + 32, geo.trackTop - geo.skyBottom + 6);

  // 3. Real track macro texture (grass or raked sand) scrolling 1:1 with camera
  drawTrackSurface(ctx, width, geo, cameraX, track);

  // 4. Subtle perspective lane dividers & player lane sheen
  drawLaneLines(ctx, width, geo, cameraX, track, state.racers);

  // 5. Hoof divots / tracks stamped behind runners
  drawHoofMarks(ctx, state.hoofMarks, cameraX, height, theme.divotColor);

  // 6. Top white curved track rail & furlong distance boards
  drawUpperRail(ctx, width, geo.trackTop + 2, cameraX, theme);
  drawDistanceMarkers(ctx, width, geo.trackTop, cameraX, track.distance);

  // 7. Starting gate & finish checkered line
  drawStartingGate(ctx, width, geo, cameraX, state.gateOpen);
  drawFinishLine(ctx, width, geo, cameraX, track.distance, time, reducedMotion);

  // 8. Slipstream wind lines for player drafting
  const player = state.racers.find((r) => r.isPlayer);
  if (player && player.isDrafting && !reducedMotion) {
    drawDraftStream(ctx, player, cameraX, height, time);
  }

  // 9. Soft dust plumes behind horses
  drawParticles(ctx, state.particles, cameraX, height, (p) => p.kind === 'dust');

  // 10. Depth-sorted realistic thoroughbreds & jockeys (slight 2.5D perspective scale!)
  const sortedRacers = [...state.racers].sort((a, b) => a.yLane - b.yLane);
  const baseScale = Math.max(0.78, Math.min(1.16, geo.laneHeight / 58));

  for (const racer of sortedRacers) {
    const sx = (racer.x - cameraX) * PIXELS_PER_METER;
    if (sx < -260 || sx > width + 260) continue;
    const sy = laneToScreenY(racer.yLane, height);
    // Perspective depth: outer near lanes are slightly larger than far upper lane
    const depthScale = 0.91 + (racer.yLane / (LANE_COUNT - 1)) * 0.16;
    drawRealisticHorse(ctx, {
      palette: racer.config.palette,
      x: sx,
      groundY: sy,
      scale: baseScale * depthScale,
      gallopPhase: racer.gallopPhase,
      speed: racer.speed,
      time,
      spurAnim: racer.spurAnim,
      laneNumber: racer.laneNumber,
      isPlayer: racer.isPlayer,
      exhausted: racer.exhaustedTimer > 0,
      draftReady: racer.draftCharge >= 99,
      rimLightColor: theme.rimLightColor,
      shadowOffsetX: theme.shadowOffsetX,
      shadowStretch: theme.shadowStretch,
      shadowAlpha: theme.shadowAlpha,
      showShadow: true,
      showChevron: racer.isPlayer,
      reducedMotion,
    });
  }

  // 11. Foreground clods, sparks, sweat, and confetti
  drawParticles(ctx, state.particles, cameraX, height, (p) => p.kind !== 'dust');

  // 12. Volumetric sun rays / floodlight cones drifting over the live horses
  drawAtmosphericRays(ctx, width, height, cameraX, time, track, reducedMotion);

  // 13. Drifting sunlit dust motes for cinema depth
  if (!reducedMotion) {
    drawSunMotes(ctx, width, height, cameraX, time, theme);
  }

  // 14. Out-of-focus foreground lower rail & turf apron (strong broadcast speed feel)
  drawForegroundRail(ctx, width, height, geo.trackBottom, cameraX, theme);

  // 15. Subtle vignette for dramatic photo-finish framing
  drawVignette(ctx, width, height, theme.isDusk ? 0.36 : 0.18);

  // 16. Floating callouts
  drawCallouts(ctx, state.callouts, cameraX, height);

  // 17. Dynamic speed lines on strong sprint / final stretch
  if (!reducedMotion && (state.playerBurstIntensity > 0.15 || state.finalStretch)) {
    const alpha = Math.min(
      0.28,
      state.playerBurstIntensity * 0.22 + (state.finalStretch ? 0.06 : 0)
    );
    drawSpeedLines(ctx, width, height, time, alpha);
  }

  ctx.restore();
}

function drawBackdropPanorama(
  ctx: CanvasRenderingContext2D,
  width: number,
  skyBottom: number,
  cameraX: number,
  time: number,
  track: TrackConfig,
  reducedMotion: boolean
) {
  const theme = track.theme;
  const img = getCachedImage(theme.backdropImage);

  // Always fill fallback sky gradient first
  const skyGrad = ctx.createLinearGradient(0, 0, 0, skyBottom);
  skyGrad.addColorStop(0, theme.skyTop);
  skyGrad.addColorStop(0.6, theme.skyMid);
  skyGrad.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-16, -16, width + 32, skyBottom + 24);

  if (img) {
    const cropH = img.naturalHeight * theme.backdropCropBottom;
    const aspect = img.naturalWidth / cropH;
    const drawH = skyBottom + 16;
    const tileW = Math.ceil(drawH * aspect);
    const drift = reducedMotion ? 0 : time * 1.4;
    const scrollPx = cameraX * 3.1 + drift;
    const rawOffset = scrollPx % (tileW * 2);
    const startX = -((rawOffset + tileW * 2) % (tileW * 2));

    // Mirror-tile horizontally so seam edges match seamlessly
    for (let x = startX; x < width + tileW; x += tileW) {
      const tileIndex = Math.round((x - startX) / tileW);
      const shouldFlip = Math.abs(tileIndex) % 2 === 1;
      ctx.save();
      if (shouldFlip) {
        ctx.translate(x + tileW, -8);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, img.naturalWidth, cropH, 0, 0, tileW + 2, drawH);
      } else {
        ctx.drawImage(img, 0, 0, img.naturalWidth, cropH, x - 1, -8, tileW + 2, drawH);
      }
      ctx.restore();
    }
  }

  // Atmospheric horizon haze blending backdrop softly into the infield & track
  const hazeGrad = ctx.createLinearGradient(0, skyBottom * 0.56, 0, skyBottom + 4);
  hazeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  hazeGrad.addColorStop(1, theme.hazeColor);
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(-16, skyBottom * 0.56, width + 32, skyBottom * 0.44 + 8);
}

function drawGrandstandFlashes(
  ctx: CanvasRenderingContext2D,
  width: number,
  skyBottom: number,
  time: number,
  intensity: number
) {
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const t = Math.sin(time * (7 + i * 2.3) + i * 4.1);
    if (t < 0.92) continue;
    const fx = ((Math.sin(i * 91.7 + Math.floor(time * 3)) * 0.5 + 0.5) * width);
    const fy = skyBottom * (0.64 + (i % 3) * 0.08);
    const r = 10 + (t - 0.92) * 180 * intensity;
    const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, r);
    g.addColorStop(0, `rgba(255, 255, 245, ${0.85 * intensity})`);
    g.addColorStop(1, 'rgba(255, 255, 245, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTrackSurface(
  ctx: CanvasRenderingContext2D,
  width: number,
  geo: ReturnType<typeof getTrackGeometry>,
  cameraX: number,
  track: TrackConfig
) {
  const theme = track.theme;
  ctx.fillStyle = theme.trackBase;
  ctx.fillRect(-16, geo.trackTop, width + 32, geo.trackHeight + 16);

  const tex = getCachedImage(theme.groundTexture);
  if (tex) {
    // Draw ground texture scaled nicely for crisp grass blades / sand grain
    const tileH = Math.max(geo.trackHeight + 8, 220);
    const tileW = Math.round(tileH * (tex.naturalWidth / tex.naturalHeight));
    const scrollPx = cameraX * PIXELS_PER_METER;
    const span = tileW * 2;
    const startX = -(((scrollPx % span) + span) % span);

    for (let x = startX; x < width + tileW; x += tileW) {
      const idx = Math.round((x - startX) / tileW);
      const flip = Math.abs(idx) % 2 === 1;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 1, geo.trackTop, tileW + 2, geo.trackHeight + 16);
      ctx.clip();
      if (flip) {
        ctx.translate(x + tileW, geo.trackTop);
        ctx.scale(-1, 1);
        ctx.drawImage(tex, 0, 0, tileW + 2, tileH);
      } else {
        ctx.drawImage(tex, x - 1, geo.trackTop, tileW + 2, tileH);
      }
      ctx.restore();
    }

    // Track mood color grading overlay (turns daylight turf into rich dusk/golden sand)
    ctx.save();
    ctx.globalAlpha = theme.groundOverlayAlpha;
    ctx.fillStyle = theme.groundOverlayColor;
    ctx.fillRect(-16, geo.trackTop, width + 32, geo.trackHeight + 16);
    ctx.restore();
  }

  // Alternating stadium mowed lawn stripes / light sheen bands
  const stripeMeters = 10;
  const stripePx = stripeMeters * PIXELS_PER_METER;
  const firstStripe = Math.floor(cameraX / stripeMeters) - 1;
  const lastStripe = Math.ceil((cameraX + width / PIXELS_PER_METER) / stripeMeters) + 1;
  for (let s = firstStripe; s <= lastStripe; s++) {
    const sx = (s * stripeMeters - cameraX) * PIXELS_PER_METER;
    ctx.fillStyle =
      Math.abs(s) % 2 === 0
        ? `rgba(255, 252, 232, ${theme.groundStripeAlpha})`
        : `rgba(0, 0, 0, ${theme.groundStripeAlpha * 0.7})`;
    ctx.fillRect(sx, geo.trackTop, stripePx, geo.trackHeight);
  }

  // Warm golden pools of light on dusk track
  if (theme.isDusk) {
    const lightSpacingM = 34;
    const f = Math.floor((cameraX - 20) / lightSpacingM);
    const l = Math.ceil((cameraX + width / PIXELS_PER_METER + 20) / lightSpacingM);
    for (let i = f; i <= l; i++) {
      const lx = (i * lightSpacingM - cameraX) * PIXELS_PER_METER;
      const pool = ctx.createRadialGradient(
        lx,
        geo.trackTop + geo.trackHeight * 0.48,
        24,
        lx,
        geo.trackTop + geo.trackHeight * 0.48,
        geo.trackHeight * 0.92
      );
      pool.addColorStop(0, 'rgba(255, 224, 146, 0.24)');
      pool.addColorStop(0.6, 'rgba(255, 210, 128, 0.08)');
      pool.addColorStop(1, 'rgba(255, 210, 128, 0)');
      ctx.fillStyle = pool;
      ctx.fillRect(lx - geo.trackHeight, geo.trackTop, geo.trackHeight * 2, geo.trackHeight);
    }
  }

  // Depth shading: slightly darker under top rail & rich contact edge at bottom
  const topShadow = ctx.createLinearGradient(0, geo.trackTop, 0, geo.trackTop + 26);
  topShadow.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
  topShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, geo.trackTop, width, 26);

  const botShade = ctx.createLinearGradient(0, geo.trackBottom - 26, 0, geo.trackBottom + 10);
  botShade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  botShade.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = botShade;
  ctx.fillRect(0, geo.trackBottom - 26, width, 36);
}

function drawLaneLines(
  ctx: CanvasRenderingContext2D,
  width: number,
  geo: ReturnType<typeof getTrackGeometry>,
  cameraX: number,
  track: TrackConfig,
  racers: RacerState[]
) {
  ctx.save();
  for (let l = 1; l < LANE_COUNT; l++) {
    const ly = geo.trackTop + l * geo.laneHeight;
    const depthAlpha = 0.55 + (l / LANE_COUNT) * 0.45;
    ctx.globalAlpha = depthAlpha;
    ctx.strokeStyle = track.theme.laneLine;
    ctx.lineWidth = 1.1 + (l / LANE_COUNT) * 0.8;
    ctx.setLineDash([22, 20]);
    ctx.lineDashOffset = (cameraX * PIXELS_PER_METER) % 42;
    ctx.beginPath();
    ctx.moveTo(0, ly);
    ctx.lineTo(width, ly);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle translucent sunlight highlight on the player's current lane
  const player = racers.find((r) => r.isPlayer);
  if (player) {
    const py = geo.trackTop + player.targetLane * geo.laneHeight;
    const grad = ctx.createLinearGradient(0, py, 0, py + geo.laneHeight);
    grad.addColorStop(0, 'rgba(242, 193, 90, 0.02)');
    grad.addColorStop(0.5, 'rgba(242, 193, 90, 0.09)');
    grad.addColorStop(1, 'rgba(242, 193, 90, 0.02)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, py, width, geo.laneHeight);
  }
}

function drawHoofMarks(
  ctx: CanvasRenderingContext2D,
  hoofMarks: HoofMark[],
  cameraX: number,
  height: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  for (const m of hoofMarks) {
    const sx = (m.x - cameraX) * PIXELS_PER_METER;
    if (sx < -20 || sx > 2600) continue;
    const sy = laneToScreenY(m.lane, height) + m.offsetY;
    ctx.globalAlpha = m.alpha;
    ctx.beginPath();
    ctx.ellipse(sx, sy, m.size * 1.9, m.size * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawUpperRail(
  ctx: CanvasRenderingContext2D,
  width: number,
  y: number,
  cameraX: number,
  theme: TrackConfig['theme']
) {
  const postSpacingM = 7.5;
  const first = Math.floor(cameraX / postSpacingM) - 1;
  const last = Math.ceil((cameraX + width / PIXELS_PER_METER) / postSpacingM) + 1;

  // Cast shadow of rail onto turf/sand
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(-16, y + 1, width + 32, 6);

  // Slanted posts & their ground shadows
  for (let i = first; i <= last; i++) {
    const px = (i * postSpacingM - cameraX) * PIXELS_PER_METER;

    // Ground shadow angled by sun
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px, y + 2);
    ctx.lineTo(px + theme.shadowOffsetX * 0.45, y + 11);
    ctx.stroke();
    ctx.restore();

    // Post body with slight 3D shading
    ctx.fillStyle = theme.railShadow;
    ctx.fillRect(px - 2.6, y - 21, 5.2, 23);
    ctx.fillStyle = theme.railPost;
    ctx.fillRect(px - 2.6, y - 21, 3.2, 23);
  }

  // Glossy tubular top rail (gradient cylinder)
  const railGrad = ctx.createLinearGradient(0, y - 19, 0, y - 11);
  railGrad.addColorStop(0, '#FFFFFF');
  railGrad.addColorStop(0.5, theme.railMain);
  railGrad.addColorStop(1, theme.railShadow);
  ctx.fillStyle = railGrad;
  ctx.fillRect(-16, y - 19, width + 32, 8);

  // Lower slim rail line
  ctx.fillStyle = theme.railShadow;
  ctx.fillRect(-16, y - 8, width + 32, 2.5);
}

function drawForegroundRail(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  trackBottom: number,
  cameraX: number,
  theme: TrackConfig['theme']
) {
  // Lower dark apron edge
  const apronGrad = ctx.createLinearGradient(0, trackBottom, 0, height);
  apronGrad.addColorStop(0, theme.trackBorder);
  apronGrad.addColorStop(1, '#08120C');
  ctx.fillStyle = apronGrad;
  ctx.fillRect(-16, trackBottom, width + 32, height - trackBottom + 20);

  // Faster parallax near-camera rail (1.22x speed creates strong cinema parallax)
  const fgScroll = cameraX * 1.22;
  const postSpacingM = 9;
  const first = Math.floor(fgScroll / postSpacingM) - 1;
  const last = Math.ceil((fgScroll + width / PIXELS_PER_METER) / postSpacingM) + 1;

  ctx.save();
  ctx.globalAlpha = 0.85;
  for (let i = first; i <= last; i++) {
    const px = (i * postSpacingM - fgScroll) * PIXELS_PER_METER;
    ctx.fillStyle = theme.railShadow;
    ctx.fillRect(px - 4, trackBottom - 8, 8, 28);
    ctx.fillStyle = theme.railPost;
    ctx.fillRect(px - 4, trackBottom - 8, 4.5, 28);
  }

  const barGrad = ctx.createLinearGradient(0, trackBottom - 10, 0, trackBottom + 2);
  barGrad.addColorStop(0, '#FFFFFF');
  barGrad.addColorStop(0.55, theme.railMain);
  barGrad.addColorStop(1, theme.railShadow);
  ctx.fillStyle = barGrad;
  ctx.fillRect(-16, trackBottom - 10, width + 32, 10);
  ctx.restore();
}

function drawDistanceMarkers(
  ctx: CanvasRenderingContext2D,
  width: number,
  trackTop: number,
  cameraX: number,
  totalDistance: number
) {
  for (let remaining = 200; remaining < totalDistance; remaining += 200) {
    const mx = totalDistance - remaining;
    const px = (mx - cameraX) * PIXELS_PER_METER;
    if (px < -70 || px > width + 70) continue;

    // Brushed pole
    ctx.fillStyle = '#D8DDD7';
    ctx.fillRect(px - 2.2, trackTop - 62, 4.4, 62);
    ctx.fillStyle = '#9BA49D';
    ctx.fillRect(px + 0.5, trackTop - 62, 1.7, 62);

    const isFinal = remaining === 200;
    const boardGrad = ctx.createLinearGradient(0, trackTop - 78, 0, trackTop - 52);
    if (isFinal) {
      boardGrad.addColorStop(0, '#C93036');
      boardGrad.addColorStop(1, '#841A1E');
    } else {
      boardGrad.addColorStop(0, '#1B4431');
      boardGrad.addColorStop(1, '#0F291D');
    }

    ctx.fillStyle = boardGrad;
    ctx.strokeStyle = '#E5B24E';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(px - 30, trackTop - 78, 60, 26, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFDF7';
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${remaining}m`, px, trackTop - 65);
  }
}

function drawStartingGate(
  ctx: CanvasRenderingContext2D,
  width: number,
  geo: ReturnType<typeof getTrackGeometry>,
  cameraX: number,
  gateOpen: number
) {
  const px = (0 - cameraX) * PIXELS_PER_METER + 48;
  if (px < -160 || px > width + 160) return;

  // Chalk start line with grass texture bleed
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(px - 2.5, geo.trackTop, 5, geo.trackHeight);
  ctx.restore();

  // Steel frame shadow across track
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(px - 18, geo.trackTop, 16, geo.trackHeight);

  // Main truss gantry
  const steelGrad = ctx.createLinearGradient(px - 12, 0, px + 8, 0);
  steelGrad.addColorStop(0, '#C7CEC9');
  steelGrad.addColorStop(0.45, '#F5F7F4');
  steelGrad.addColorStop(1, '#7D8781');
  ctx.fillStyle = steelGrad;
  ctx.fillRect(px - 10, geo.trackTop - 52, 16, geo.trackHeight + 56);

  // Overhead numbered banner
  ctx.fillStyle = '#123123';
  ctx.fillRect(px - 18, geo.trackTop - 58, 32, 18);
  ctx.fillStyle = '#E5B24E';
  ctx.fillRect(px - 18, geo.trackTop - 58, 32, 2.5);

  // Stall doors swinging open smoothly
  if (gateOpen < 0.99) {
    const swing = (1 - gateOpen) * (geo.laneHeight * 0.44);
    for (let l = 0; l < LANE_COUNT; l++) {
      const top = geo.trackTop + l * geo.laneHeight;
      const bot = top + geo.laneHeight;
      ctx.strokeStyle = '#F2F4F0';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(px + 6, top + 4);
      ctx.lineTo(px + 6 + gateOpen * 20, top + 4 + swing);
      ctx.moveTo(px + 6, bot - 4);
      ctx.lineTo(px + 6 + gateOpen * 20, bot - 4 - swing);
      ctx.stroke();

      // Padded crimson bumper bar
      ctx.fillStyle = '#9B262B';
      ctx.fillRect(px - 11, top + 3, 4, geo.laneHeight - 6);
    }
  }
}

function drawFinishLine(
  ctx: CanvasRenderingContext2D,
  width: number,
  geo: ReturnType<typeof getTrackGeometry>,
  cameraX: number,
  distance: number,
  time: number,
  reducedMotion: boolean
) {
  const px = (distance - cameraX) * PIXELS_PER_METER;
  if (px < -150 || px > width + 150) return;

  // Checkered paint strip blended over the real turf/sand
  ctx.save();
  ctx.globalAlpha = 0.82;
  const sq = 12;
  const rows = Math.ceil(geo.trackHeight / sq);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#121614';
      ctx.fillRect(px - sq + c * sq, geo.trackTop + r * sq, sq, sq);
    }
  }
  ctx.restore();

  // Classic royal red-and-white striped winning post
  const postGrad = ctx.createLinearGradient(px - 6, 0, px + 6, 0);
  postGrad.addColorStop(0, '#FFFFFF');
  postGrad.addColorStop(0.6, '#E4E7E3');
  postGrad.addColorStop(1, '#9FA7A1');
  ctx.fillStyle = postGrad;
  ctx.fillRect(px - 5, geo.trackTop - 118, 10, 120);

  ctx.fillStyle = '#B8292F';
  ctx.fillRect(px - 5, geo.trackTop - 100, 10, 14);
  ctx.fillRect(px - 5, geo.trackTop - 68, 10, 14);
  ctx.fillRect(px - 5, geo.trackTop - 36, 10, 14);

  // Brass mirror disc with gleaming highlight
  const discGrad = ctx.createRadialGradient(px - 4, geo.trackTop - 128, 2, px, geo.trackTop - 124, 15);
  discGrad.addColorStop(0, '#FFF5C4');
  discGrad.addColorStop(0.45, '#E5A93C');
  discGrad.addColorStop(1, '#9A6914');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(px, geo.trackTop - 124, 14, 0, Math.PI * 2);
  ctx.fill();

  // Ceremonial banner waving lightly
  const wave = reducedMotion ? 0 : Math.sin(time * 5.2) * 2.5;
  ctx.fillStyle = '#A82228';
  ctx.strokeStyle = '#E5B24E';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(px + 5, geo.trackTop - 114);
  ctx.lineTo(px + 84, geo.trackTop - 112 + wave);
  ctx.lineTo(px + 78, geo.trackTop - 86 + wave);
  ctx.lineTo(px + 5, geo.trackTop - 86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 12px "Oswald", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH', px + 44, geo.trackTop - 99 + wave * 0.5);
}

function drawAtmosphericRays(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cameraX: number,
  time: number,
  track: TrackConfig,
  reducedMotion: boolean
) {
  const theme = track.theme;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const sway = reducedMotion ? 0 : Math.sin(time * 0.6) * 22;
  const raySpacing = 260;
  const start = -(cameraX * 1.4 % raySpacing);

  for (let x = start - 180; x < width + 240; x += raySpacing) {
    const topX = x + theme.sunDirection * 120 + sway;
    const grad = ctx.createLinearGradient(topX, 0, x - theme.sunDirection * 90, height * 0.88);
    grad.addColorStop(0, theme.godRayColor);
    grad.addColorStop(0.6, theme.godRayColor.replace(/[\d.]+\)$/, '0.03)'));
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(topX - 24, 0);
    ctx.lineTo(topX + 46, 0);
    ctx.lineTo(x + 120 - theme.sunDirection * 100, height);
    ctx.lineTo(x - 60 - theme.sunDirection * 100, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSunMotes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cameraX: number,
  time: number,
  theme: TrackConfig['theme']
) {
  ctx.save();
  ctx.fillStyle = theme.isDesert
    ? 'rgba(255, 224, 152, 0.45)'
    : theme.isDusk
    ? 'rgba(255, 234, 178, 0.35)'
    : 'rgba(255, 252, 232, 0.38)';
  for (let i = 0; i < 24; i++) {
    const rawX = i * 113 - cameraX * (12 + (i % 4) * 5) - time * 18;
    const mx = ((rawX % width) + width) % width;
    const my = height * 0.25 + ((i * 71) % (height * 0.6)) + Math.sin(time * 2 + i) * 8;
    const r = 0.9 + (i % 3) * 0.7;
    ctx.globalAlpha = 0.22 + (i % 4) * 0.1;
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strength: number
) {
  const g = ctx.createRadialGradient(
    width * 0.5,
    height * 0.52,
    Math.min(width, height) * 0.38,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.76
  );
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(6, 14, 10, ${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

function drawDraftStream(
  ctx: CanvasRenderingContext2D,
  player: RacerState,
  cameraX: number,
  height: number,
  time: number
) {
  const px = (player.x - cameraX) * PIXELS_PER_METER;
  const py = laneToScreenY(player.yLane, height) - 34;
  ctx.save();
  ctx.strokeStyle =
    player.draftCharge >= 99
      ? 'rgba(255, 224, 128, 0.78)'
      : 'rgba(195, 240, 255, 0.52)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const offset = (time * 310 + i * 36) % 150;
    const x1 = px + 165 - offset;
    const x2 = x1 - 44;
    const y = py - 20 + i * 11;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- ANATOMICAL REALISTIC HORSE & JOCKEY RENDERER ----------

interface JointPt {
  x: number;
  y: number;
}

function drawTaperedSegment(
  ctx: CanvasRenderingContext2D,
  a: JointPt,
  b: JointPt,
  rA: number,
  rB: number,
  fill: string
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * rA, a.y + ny * rA);
  ctx.lineTo(b.x + nx * rB, b.y + ny * rB);
  ctx.arc(b.x, b.y, rB, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
  ctx.lineTo(a.x - nx * rA, a.y - ny * rA);
  ctx.arc(a.x, a.y, rA, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
  ctx.closePath();
  ctx.fill();
}

function computeHindLeg(
  hipX: number,
  hipY: number,
  phase: number,
  amp: number
) {
  const s = Math.sin(phase) * amp;
  const c = Math.cos(phase) * amp;
  const upperAngle = s * 0.72 - 0.14;
  const hockAngle = Math.max(-1.05, Math.min(0.45, -c * 0.85 - 0.34 * amp));
  const pasternAngle = hockAngle + (amp > 0.15 ? 0.35 : 0.28);

  const l1 = 18.5; // thigh / gaskin
  const l2 = 17; // cannon bone
  const l3 = 6.5; // pastern to hoof

  const hock: JointPt = {
    x: hipX + Math.sin(upperAngle) * l1,
    y: hipY + Math.cos(upperAngle) * l1,
  };
  const fetlock: JointPt = {
    x: hock.x + Math.sin(upperAngle + hockAngle) * l2,
    y: hock.y + Math.cos(upperAngle + hockAngle) * l2,
  };
  const hoof: JointPt = {
    x: fetlock.x + Math.sin(upperAngle + pasternAngle) * l3,
    y: fetlock.y + Math.cos(upperAngle + pasternAngle) * l3,
  };
  return { hip: { x: hipX, y: hipY }, hock, fetlock, hoof };
}

function computeFrontLeg(
  shoulderX: number,
  shoulderY: number,
  phase: number,
  amp: number
) {
  const s = Math.sin(phase) * amp;
  const c = Math.cos(phase) * amp;
  const upperAngle = s * 0.88 + 0.1;
  const kneeAngle = Math.max(0.02, Math.min(1.42, (c + 0.42) * 0.92 * amp));
  const pasternAngle = Math.max(0.0, kneeAngle - 0.28 * amp);

  const l1 = 16.5; // forearm
  const l2 = 16.5; // cannon
  const l3 = 6.2; // pastern

  const knee: JointPt = {
    x: shoulderX + Math.sin(upperAngle) * l1,
    y: shoulderY + Math.cos(upperAngle) * l1,
  };
  const fetlock: JointPt = {
    x: knee.x - Math.sin(kneeAngle - upperAngle) * l2,
    y: knee.y + Math.cos(kneeAngle - upperAngle) * l2,
  };
  const hoof: JointPt = {
    x: fetlock.x - Math.sin(pasternAngle - upperAngle) * l3,
    y: fetlock.y + Math.cos(pasternAngle - upperAngle) * l3,
  };
  return { shoulder: { x: shoulderX, y: shoulderY }, knee, fetlock, hoof };
}

function drawRealisticHindLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  phase: number,
  amp: number,
  coatUpper: string,
  coatLower: string,
  hoofColor: string,
  hasSock: boolean,
  isFar: boolean
) {
  const { hip, hock, fetlock, hoof } = computeHindLeg(hipX, hipY, phase, amp);

  // Muscular thigh/gaskin taper
  drawTaperedSegment(ctx, hip, hock, isFar ? 7.6 : 8.6, 3.6, coatUpper);
  // Subtle tendon groove shading
  if (!isFar) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hip.x - 2.5, hip.y + 5);
    ctx.lineTo(hock.x - 1.5, hock.y);
    ctx.stroke();
  }
  // Slender cannon bone
  drawTaperedSegment(ctx, hock, fetlock, 3.3, 2.5, coatLower);

  // White coronet sock
  if (hasSock && !isFar) {
    const mid: JointPt = {
      x: hock.x + (fetlock.x - hock.x) * 0.45,
      y: hock.y + (fetlock.y - hock.y) * 0.45,
    };
    drawTaperedSegment(ctx, mid, fetlock, 2.9, 2.6, '#F2EFE9');
    drawTaperedSegment(ctx, fetlock, hoof, 2.4, 2.3, '#F2EFE9');
  } else {
    drawTaperedSegment(ctx, fetlock, hoof, 2.4, 2.2, coatLower);
  }

  // Sculpted beveled hoof
  ctx.fillStyle = hoofColor;
  ctx.beginPath();
  ctx.moveTo(hoof.x - 2.6, hoof.y - 1.5);
  ctx.lineTo(hoof.x + 3.2, hoof.y - 1.2);
  ctx.lineTo(hoof.x + 4.4, hoof.y + 3.2);
  ctx.lineTo(hoof.x - 2.8, hoof.y + 3.2);
  ctx.closePath();
  ctx.fill();
}

function drawRealisticFrontLeg(
  ctx: CanvasRenderingContext2D,
  shoulderX: number,
  shoulderY: number,
  phase: number,
  amp: number,
  coatUpper: string,
  coatLower: string,
  hoofColor: string,
  hasSock: boolean,
  isFar: boolean
) {
  const { shoulder, knee, fetlock, hoof } = computeFrontLeg(
    shoulderX,
    shoulderY,
    phase,
    amp
  );

  // Muscular forearm taper
  drawTaperedSegment(ctx, shoulder, knee, isFar ? 6.4 : 7.2, 3.3, coatUpper);
  // Cannon bone
  drawTaperedSegment(ctx, knee, fetlock, 3.0, 2.3, coatLower);

  if (hasSock && !isFar) {
    const mid: JointPt = {
      x: knee.x + (fetlock.x - knee.x) * 0.42,
      y: knee.y + (fetlock.y - knee.y) * 0.42,
    };
    drawTaperedSegment(ctx, mid, fetlock, 2.7, 2.4, '#F2EFE9');
    drawTaperedSegment(ctx, fetlock, hoof, 2.3, 2.2, '#F2EFE9');
  } else {
    drawTaperedSegment(ctx, fetlock, hoof, 2.3, 2.1, coatLower);
  }

  // Beveled front hoof
  ctx.fillStyle = hoofColor;
  ctx.beginPath();
  ctx.moveTo(hoof.x - 2.4, hoof.y - 1.5);
  ctx.lineTo(hoof.x + 3.2, hoof.y - 1.2);
  ctx.lineTo(hoof.x + 4.2, hoof.y + 3.1);
  ctx.lineTo(hoof.x - 2.6, hoof.y + 3.1);
  ctx.closePath();
  ctx.fill();
}

export function drawRealisticHorse(
  ctx: CanvasRenderingContext2D,
  opts: DrawHorseOptions
): void {
  const {
    palette: p,
    x,
    groundY,
    scale,
    gallopPhase,
    speed,
    time,
    spurAnim = 0,
    laneNumber,
    isPlayer = false,
    exhausted = false,
    draftReady = false,
    rimLightColor = 'rgba(255, 244, 210, 0.72)',
    shadowOffsetX = -18,
    shadowStretch = 1.08,
    shadowAlpha = 0.34,
    showShadow = true,
    showChevron = false,
    reducedMotion = false,
  } = opts;

  const isMoving = speed > 1.2;
  const speedRatio = Math.min(1.28, speed / 34);
  const strideAmp = isMoving ? Math.min(1.06, speed / 27) : 0.08;
  const bob = isMoving ? -Math.abs(Math.sin(gallopPhase)) * 7.2 * speedRatio - 2.5 : 0;
  const pitch = isMoving ? Math.cos(gallopPhase) * 0.07 * speedRatio : 0;

  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(scale, scale);

  // Player ground marker ring
  if (isPlayer) {
    ctx.save();
    ctx.strokeStyle = exhausted
      ? 'rgba(239, 108, 87, 0.85)'
      : draftReady
      ? 'rgba(255, 224, 118, 0.98)'
      : 'rgba(242, 193, 90, 0.82)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 2, 52, 10.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Sun-direction realistic cast body shadow
  if (showShadow) {
    const shScale = 1 - Math.abs(bob) * 0.018;
    const sxOff = shadowOffsetX * 0.42;
    ctx.save();
    ctx.fillStyle = `rgba(10, 14, 10, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(sxOff, 2, 46 * shadowStretch * shScale, 9.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft core contact shadow underneath hooves
    ctx.fillStyle = `rgba(6, 10, 8, ${shadowAlpha * 0.72})`;
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 34 * shScale, 6 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Apply body suspension & pitch
  ctx.save();
  ctx.translate(0, -40 + bob);
  ctx.rotate(pitch);

  // Subtle breathing expand when idle
  const idleBreath = isMoving ? 0 : Math.sin(time * 2.2) * 0.8;

  // --- LAYER 1: Flowing multi-strand tail ---
  drawRealisticTail(ctx, p.mane, p.maneHighlight, rimLightColor, gallopPhase, time, strideAmp, reducedMotion);

  // --- LAYER 2: Far (background) legs — darker for true 3D depth ---
  drawRealisticHindLeg(
    ctx,
    -23,
    4,
    gallopPhase,
    strideAmp,
    p.coatDark,
    p.coatDark,
    p.hoof,
    false,
    true
  );
  drawRealisticFrontLeg(
    ctx,
    22,
    4,
    gallopPhase + 2.42,
    strideAmp,
    p.coatDark,
    p.coatDark,
    p.hoof,
    false,
    true
  );

  // --- LAYER 3: Sculpted Anatomical Torso ---
  const defineTorsoPath = () => {
    ctx.beginPath();
    ctx.moveTo(-36, -4); // rear buttock/croup
    ctx.bezierCurveTo(-40, -18, -22, -23, -8, -17); // rounded croup -> slight dip back
    ctx.bezierCurveTo(6, -15, 16, -21, 24, -18); // rising withers
    ctx.bezierCurveTo(35, -15, 42, -5, 38, 6); // powerful sloped shoulder -> deep chest
    ctx.bezierCurveTo(32, 16, 14, 17 - idleBreath, -2, 13); // sternum -> ribcage
    ctx.bezierCurveTo(-15, 10, -28, 16, -34, 8); // tucked athletic flank -> gaskin base
    ctx.bezierCurveTo(-37, 4, -36, 0, -36, -4);
    ctx.closePath();
  };

  defineTorsoPath();
  const bodyGrad = ctx.createLinearGradient(0, -22, 0, 17);
  bodyGrad.addColorStop(0, p.coatHighlight);
  bodyGrad.addColorStop(0.42, p.coat);
  bodyGrad.addColorStop(1, p.coatDark);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clipped muscle highlights, dapples, underbelly AO, and glistening sheen
  ctx.save();
  defineTorsoPath();
  ctx.clip();

  // Hindquarter / croup spherical muscle volume
  const croupGrad = ctx.createRadialGradient(-24, -10, 2, -24, -6, 22);
  croupGrad.addColorStop(0, p.coatSheen);
  croupGrad.addColorStop(0.45, p.coatHighlight);
  croupGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = croupGrad;
  ctx.fillRect(-44, -26, 40, 38);

  // Shoulder / deltoid muscle volume
  const shGrad = ctx.createRadialGradient(24, -8, 2, 24, -3, 18);
  shGrad.addColorStop(0, p.coatSheen);
  shGrad.addColorStop(0.48, p.coatHighlight);
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.38;
  ctx.fillStyle = shGrad;
  ctx.fillRect(6, -24, 38, 38);

  // Dapple grey coat mottling (Sahab)
  if (p.dappled) {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = p.coatHighlight;
    const spots: [number, number, number, number][] = [
      [-26, -6, 5.5, 4], [-18, -10, 4.8, 3.6], [-12, -2, 5.2, 3.8],
      [-5, -7, 4.6, 3.4], [2, 0, 5.5, 4], [10, -6, 4.8, 3.5],
      [17, 1, 4.5, 3.4], [24, -4, 4.2, 3.2], [-20, 2, 4.6, 3.5],
      [-6, 4, 4.8, 3.5],
    ];
    for (const [dx, dy, rx, ry] of spots) {
      ctx.beginPath();
      ctx.ellipse(dx, dy, rx, ry, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Deep underbelly & flank muscular shadow
  const bellyGrad = ctx.createLinearGradient(0, 4, 0, 18);
  bellyGrad.addColorStop(0, 'rgba(0,0,0,0)');
  bellyGrad.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = bellyGrad;
  ctx.fillRect(-40, 2, 82, 20);

  // Crisp subtle muscle crease behind shoulder & ahead of thigh
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, -4);
  ctx.quadraticCurveTo(12, 6, 17, 14);
  ctx.moveTo(-14, -6);
  ctx.quadraticCurveTo(-17, 4, -22, 12);
  ctx.stroke();

  // Back sweat specular glint
  if (isMoving) {
    ctx.strokeStyle = p.coatSheen;
    ctx.globalAlpha = 0.28 + Math.min(0.25, speed / 95);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-26, -15);
    ctx.quadraticCurveTo(2, -16, 26, -14);
    ctx.stroke();
  }
  ctx.restore();

  // Sunlit rim light along topline (croup -> back -> withers)
  ctx.save();
  ctx.strokeStyle = rimLightColor;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-34, -12);
  ctx.quadraticCurveTo(-18, -22, -6, -17);
  ctx.moveTo(14, -18);
  ctx.quadraticCurveTo(24, -20, 32, -13);
  ctx.stroke();
  ctx.restore();

  // --- LAYER 4: Arched Muscular Neck & Dish-Profile Arabian Head ---
  const neckReach = isMoving ? Math.sin(gallopPhase - 0.55) * 0.09 * strideAmp : Math.sin(time * 2.2) * 0.025;
  ctx.save();
  ctx.translate(24, -10);
  ctx.rotate(neckReach);

  // Neck silhouette
  ctx.beginPath();
  ctx.moveTo(-6, 14);
  ctx.quadraticCurveTo(4, -12, 22, -26);
  ctx.lineTo(31, -18);
  ctx.quadraticCurveTo(24, 4, 13, 19);
  ctx.closePath();
  const neckGrad = ctx.createLinearGradient(-4, -24, 24, 18);
  neckGrad.addColorStop(0, p.coatHighlight);
  neckGrad.addColorStop(0.55, p.coat);
  neckGrad.addColorStop(1, p.coatDark);
  ctx.fillStyle = neckGrad;
  ctx.fill();

  // Neck crest rim light & throat groove
  ctx.strokeStyle = rimLightColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-2, -6);
  ctx.quadraticCurveTo(9, -19, 22, -26);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(8, 12);
  ctx.quadraticCurveTo(18, -1, 25, -15);
  ctx.stroke();

  // Flowing multi-strand mane along crest
  drawRealisticMane(ctx, p.mane, p.maneHighlight, time, strideAmp, reducedMotion);

  // Sculpted Thoroughbred / Arabian head
  ctx.save();
  ctx.translate(27, -23);
  ctx.rotate(0.46 + (isMoving ? 0.16 : -0.04));

  // Two pricked/pinned ears
  ctx.fillStyle = p.coatDark;
  ctx.beginPath();
  ctx.moveTo(-1, -5);
  ctx.lineTo(-6, -15);
  ctx.lineTo(3, -6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.coat;
  ctx.beginPath();
  ctx.moveTo(-3, -5);
  ctx.lineTo(-9, -14);
  ctx.lineTo(1, -6);
  ctx.closePath();
  ctx.fill();

  // Head silhouette (slightly dished bridge + proud cheek/jowl)
  ctx.beginPath();
  ctx.moveTo(-5, -6);
  ctx.quadraticCurveTo(4, -5, 16, -2); // dished forehead-to-nose
  ctx.quadraticCurveTo(21, 0, 20, 4); // muzzle tip
  ctx.quadraticCurveTo(19, 8.5, 13, 8.5); // chin
  ctx.quadraticCurveTo(4, 10, -2, 8); // strong jowl/jaw
  ctx.quadraticCurveTo(-8, 3, -5, -6);
  ctx.closePath();

  const headGrad = ctx.createLinearGradient(-4, -6, 16, 10);
  headGrad.addColorStop(0, p.coatHighlight);
  headGrad.addColorStop(0.5, p.coat);
  headGrad.addColorStop(1, p.coatDark);
  ctx.fillStyle = headGrad;
  ctx.fill();

  // White facial blaze
  ctx.fillStyle = p.blaze;
  ctx.beginPath();
  ctx.moveTo(0, -4.5);
  ctx.lineTo(15, -1);
  ctx.lineTo(14, 1.5);
  ctx.lineTo(-1, -2);
  ctx.closePath();
  ctx.fill();

  // Velvet dark muzzle tip & flared nostril
  ctx.fillStyle = 'rgba(20, 16, 16, 0.42)';
  ctx.beginPath();
  ctx.ellipse(16.5, 4, 3.6, 3.2, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#140C0C';
  ctx.beginPath();
  ctx.ellipse(16, 2.2, isMoving ? 2.1 : 1.4, isMoving ? 1.5 : 1.0, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Realistic glossy eye with sky reflection dot
  ctx.fillStyle = '#120E0D';
  ctx.beginPath();
  ctx.ellipse(3.6, -0.4, 2.0, 1.6, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(4.2, -0.9, 0.6, 0, Math.PI * 2);
  ctx.fill();

  // Classic leather bridle + brass buckles + bit ring
  ctx.strokeStyle = '#2B190F';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-2, -5.5); // crownpiece
  ctx.lineTo(0, 7.5); // cheekpiece to throatlatch
  ctx.moveTo(-1, -3);
  ctx.lineTo(12, 2); // main cheek strap
  ctx.moveTo(11, -3);
  ctx.lineTo(12, 8); // noseband
  ctx.stroke();

  // Brass buckle & shiny chrome bit ring
  ctx.fillStyle = '#E5B852';
  ctx.beginPath();
  ctx.arc(6.5, 0, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#D5DBE0';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(13.2, 6.2, 2.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore(); // head
  ctx.restore(); // neck

  // --- LAYER 5: Near (foreground) legs with sculpted muscles & socks ---
  drawRealisticHindLeg(
    ctx,
    -20,
    5,
    gallopPhase + 0.56,
    strideAmp,
    p.coat,
    p.coatDark,
    p.hoof,
    p.socks,
    false
  );
  drawRealisticFrontLeg(
    ctx,
    24,
    5,
    gallopPhase + 3.04,
    strideAmp,
    p.coat,
    p.coatDark,
    p.hoof,
    p.socks,
    false
  );

  // Leather breastplate / martingale strap across chest
  ctx.strokeStyle = '#361F12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, -11);
  ctx.quadraticCurveTo(28, -2, 37, 2);
  ctx.stroke();

  // Saddlecloth with crisp number
  ctx.fillStyle = '#F7F6F1';
  ctx.strokeStyle = p.silkPrimary;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-15, -18, 25, 19, 2.5);
  ctx.fill();
  ctx.stroke();

  if (laneNumber !== undefined) {
    ctx.fillStyle = '#141816';
    ctx.font = '700 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(laneNumber), -2.5, -8.5);
  }

  // Leather racing saddle
  ctx.fillStyle = p.saddle;
  ctx.beginPath();
  ctx.ellipse(-2, -17, 13, 5, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Curved leather reins connecting jockey hands to bit ring
  ctx.strokeStyle = '#24140B';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(16 + spurAnim * 5, -26 - spurAnim * 2);
  ctx.quadraticCurveTo(32, -20, 56, -24);
  ctx.stroke();

  // --- LAYER 6: Authentic Crouching Jockey ---
  drawRealisticJockey(ctx, p, rimLightColor, gallopPhase, strideAmp, spurAnim);

  ctx.restore(); // body transform

  // Player overhead crisp chevron marker
  if (showChevron) {
    const floatY = -104 + (reducedMotion ? 0 : Math.sin(time * 6) * 2.5);
    ctx.fillStyle = draftReady ? '#FFE48C' : '#F2C15A';
    ctx.strokeStyle = '#112218';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, floatY + 10);
    ctx.lineTo(-8, floatY);
    ctx.lineTo(8, floatY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawRealisticTail(
  ctx: CanvasRenderingContext2D,
  color: string,
  highlight: string,
  rim: string,
  phase: number,
  time: number,
  amp: number,
  reducedMotion: boolean
) {
  const wave = reducedMotion ? 0 : Math.sin(time * 13 + phase * 0.6) * 7 * (0.28 + amp);
  const lift = amp * 13;

  // Main thick dark tail mass
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-34, -8);
  ctx.bezierCurveTo(-52, -16 - lift, -68, -6 - lift + wave, -76, 8 - lift * 0.4 + wave * 1.1);
  ctx.bezierCurveTo(-66, 12 - lift * 0.5 + wave * 0.8, -50, 8 - lift * 0.3, -34, 2);
  ctx.closePath();
  ctx.fill();

  // Flowing outer strand locks
  ctx.strokeStyle = highlight;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-36, -7);
  ctx.quadraticCurveTo(-55, -14 - lift, -72, 1 - lift * 0.5 + wave);
  ctx.stroke();

  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.1;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(-38, -9);
  ctx.quadraticCurveTo(-56, -16 - lift, -68, -5 - lift * 0.6 + wave * 0.7);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawRealisticMane(
  ctx: CanvasRenderingContext2D,
  color: string,
  highlight: string,
  time: number,
  amp: number,
  reducedMotion: boolean
) {
  const flutter = reducedMotion ? 0 : Math.sin(time * 16) * 2.8 * (0.3 + amp);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-2, -4);
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const mx = 0 + t * 21;
    const my = -6 - t * 19;
    const f = reducedMotion ? 0 : Math.sin(time * 18 + i * 1.1) * (2.6 + amp * 2);
    ctx.lineTo(mx - 8 - amp * 4, my - 2 + f);
    ctx.lineTo(mx + 2, my - 1);
  }
  ctx.lineTo(24, -27);
  ctx.lineTo(17, -21);
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit sheen lock along mane edge
  ctx.strokeStyle = highlight;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(4, -13);
  ctx.quadraticCurveTo(10, -21 + flutter * 0.5, 21, -26);
  ctx.stroke();
}

function drawRealisticJockey(
  ctx: CanvasRenderingContext2D,
  p: HorsePalette,
  rimLightColor: string,
  phase: number,
  amp: number,
  pump: number
) {
  const jockeyBob = Math.sin(phase + 0.4) * 1.8 * amp;
  const lean = 0.68 + amp * 0.24 + pump * 0.14;

  ctx.save();
  ctx.translate(-2, -19 + jockeyBob);

  // Stirrup leather strap
  ctx.strokeStyle = '#1E140E';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.lineTo(3, 14);
  ctx.stroke();

  // White racing breeches thigh & knee
  drawTaperedSegment(ctx, { x: -7, y: -3 }, { x: 5, y: 4 }, 4.6, 3.6, '#F4F5F2');
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(3, 6);
  ctx.stroke();

  // Polished tall black leather riding boot
  drawTaperedSegment(ctx, { x: 5, y: 4 }, { x: -1, y: 15 }, 3.2, 2.4, '#18181B');
  // Gloss highlight on boot calf
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(5.5, 5);
  ctx.lineTo(0.8, 13.5);
  ctx.stroke();

  // Metallic stirrup iron & boot toe
  ctx.strokeStyle = '#C9D1D6';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-2, 13.5, 5.5, 3);
  ctx.fillStyle = '#111113';
  ctx.beginPath();
  ctx.ellipse(2, 16, 4, 2, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Jockey torso + head in racing crouch
  ctx.save();
  ctx.rotate(lean);

  ctx.beginPath();
  ctx.roundRect(-11, -24, 17, 24, 7.5);
  ctx.fillStyle = p.silkPrimary;
  ctx.fill();

  ctx.save();
  ctx.clip();
  drawSilkPattern(ctx, p.silkPattern, p.silkSecondary);
  // Subtle fabric fold shadowing
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-11, -24, 6, 24);
  ctx.restore();

  // Rim highlight along jockey back
  ctx.strokeStyle = rimLightColor;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-10, -4);
  ctx.lineTo(-10, -18);
  ctx.stroke();

  // Bent racing arm holding reins & gloved hand
  drawTaperedSegment(ctx, { x: 1, y: -17 }, { x: 10, y: -10 }, 3.2, 2.5, p.silkSecondary);
  drawTaperedSegment(
    ctx,
    { x: 10, y: -10 },
    { x: 17 + pump * 4, y: -11 - pump * 2 },
    2.4,
    2.1,
    '#1A1A1D'
  );

  // Subtle racing whip tucked backward when pumping
  if (pump > 0.15) {
    ctx.strokeStyle = '#141416';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(15, -10);
    ctx.lineTo(-12 - pump * 8, -28 - pump * 6);
    ctx.stroke();
  }

  // Helmet & sky-reflecting goggles
  ctx.fillStyle = p.helmet;
  ctx.beginPath();
  ctx.arc(1, -27, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.silkSecondary;
  ctx.fillRect(-2, -33.5, 5.5, 4.5);

  // Visor peak
  ctx.fillStyle = '#151517';
  ctx.beginPath();
  ctx.moveTo(5, -28);
  ctx.lineTo(12, -26);
  ctx.lineTo(5, -25);
  ctx.closePath();
  ctx.fill();

  // Mirrored goggles
  const goggleGrad = ctx.createLinearGradient(3, -27, 8, -23);
  goggleGrad.addColorStop(0, '#9AD4F5');
  goggleGrad.addColorStop(0.5, '#1F3A4D');
  goggleGrad.addColorStop(1, '#101820');
  ctx.fillStyle = goggleGrad;
  ctx.beginPath();
  ctx.roundRect(2.6, -26.5, 5, 2.8, 1);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawSilkPattern(
  ctx: CanvasRenderingContext2D,
  pattern: SilkPattern,
  secondary: string
) {
  ctx.fillStyle = secondary;
  if (pattern === 'stripe') {
    ctx.fillRect(-11, -16, 18, 4.8);
    ctx.fillRect(-11, -7, 18, 4.2);
  } else if (pattern === 'sash') {
    ctx.beginPath();
    ctx.moveTo(-13, -1);
    ctx.lineTo(4, -24);
    ctx.lineTo(10, -24);
    ctx.lineTo(-7, -1);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(-2, -19);
    ctx.lineTo(5, -12);
    ctx.lineTo(-2, -5);
    ctx.lineTo(-9, -12);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'halves') {
    ctx.fillRect(-2.5, -24, 11, 26);
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  cameraX: number,
  height: number,
  predicate: (p: Particle) => boolean
) {
  for (const p of particles) {
    if (!predicate(p)) continue;
    const t = Math.max(0, p.life / p.maxLife);
    const sx = (p.x - cameraX) * PIXELS_PER_METER;
    const sy = laneToScreenY(p.lane, height) + p.y;
    ctx.save();
    ctx.translate(sx, sy);
    if (p.kind === 'confetti') {
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.rotate(p.rotation);
      ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
    } else if (p.kind === 'dust') {
      // Soft radial feathered dust plume
      const radius = p.size * (2.4 - t * 1.1);
      const grad = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius);
      grad.addColorStop(0, p.color);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.globalAlpha = t * 0.72;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * t, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Flying turf clod / sand grain
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.rotate(p.rotation);
      ctx.fillRect(-p.size * 0.6, -p.size * 0.4, p.size * 1.2, p.size * 0.8);
    }
    ctx.restore();
  }
}

function drawCallouts(
  ctx: CanvasRenderingContext2D,
  callouts: FloatingCallout[],
  cameraX: number,
  height: number
) {
  for (const c of callouts) {
    const progress = 1 - c.life / c.maxLife;
    const alpha = progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85;
    const sx = (c.worldX - cameraX) * PIXELS_PER_METER;
    const sy = laneToScreenY(c.lane, height) - 118 - progress * 38;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = '700 18px "Oswald", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = 'rgba(10, 22, 16, 0.9)';
    ctx.strokeText(c.text, sx, sy);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, sx, sy);
    ctx.restore();
  }
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  alpha: number
) {
  ctx.save();
  ctx.strokeStyle = `rgba(255, 248, 224, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const isTop = i < 6;
    const y = isTop ? 18 + (i % 6) * 16 : height - 22 - (i % 6) * 14;
    const len = 70 + (i % 3) * 55;
    const spd = 1150 + (i % 4) * 260;
    const x = width - (((time * spd + i * 270) % (width + 260)) - 130);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.restore();
}
