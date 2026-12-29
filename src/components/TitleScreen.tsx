import { useState } from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { raceAudio } from '../game/audio';
import {
  getDifficultyById,
  getHorseById,
  getTrackById,
  HERO_IMAGE,
} from '../game/data';
import type { SaveData } from '../game/types';

interface TitleScreenProps {
  save: SaveData;
  onStartQuickRace: () => void;
  onOpenStable: () => void;
  onOpenTracks: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  save,
  onStartQuickRace,
  onOpenStable,
  onOpenTracks,
  onToggleMute,
}: TitleScreenProps) {
  const [heroLoaded, setHeroLoaded] = useState(true);
  const horse = getHorseById(save.selectedHorseId);
  const track = getTrackById(save.selectedTrackId);
  const difficulty = getDifficultyById(save.difficulty);
  const totalTrophies = Object.values(save.trophies).reduce((a, b) => a + b, 0);

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#0C2118]">
      {/* Full-bleed hero artwork with measured LTR scrim */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(125deg, #0d2a1d 0%, #1c472f 48%, #3c4d24 100%)',
        }}
      >
        {heroLoaded && (
          <img
            src={HERO_IMAGE}
            alt="Thoroughbred racehorses galloping down a sunlit turf course"
            referrerPolicy="no-referrer"
            onError={() => setHeroLoaded(false)}
            className="h-full w-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#091A13]/95 via-[#091A13]/72 to-[#091A13]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#091A13]/95 via-transparent to-[#091A13]/55" />
      </div>

      {/* Top Bar (3-zone contract) */}
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-8 px-6 py-5 sm:px-10">
        <span className="font-display text-xl font-bold tracking-wide text-[#F6F7F4] whitespace-nowrap shrink-0">
          Crown Turf Derby
        </span>

        <nav className="hidden items-center gap-8 text-sm font-medium text-[#D2DDD6] md:flex">
          <button
            type="button"
            onClick={() => {
              raceAudio.unlock();
              raceAudio.playClick();
              onOpenTracks();
            }}
            className="transition-colors hover:text-white hover:underline underline-offset-8 whitespace-nowrap shrink-0"
          >
            Racecourses
          </button>
          <button
            type="button"
            onClick={() => {
              raceAudio.unlock();
              raceAudio.playClick();
              onOpenStable();
            }}
            className="transition-colors hover:text-white hover:underline underline-offset-8 whitespace-nowrap shrink-0"
          >
            Stable &amp; Training
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              raceAudio.unlock();
              onToggleMute();
            }}
            aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/18 bg-[#0C2118]/65 text-[#F4F6F2] backdrop-blur-xs transition-colors hover:bg-[#163628]"
          >
            {save.muted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Hero Center Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-6 py-10 sm:px-10">
        <div className="max-w-xl">
          <p className="text-sm font-medium text-[#E5B85C] tabular-nums">
            {save.coins} Coins · {save.totalWins} Wins · {totalTrophies} Trophies
          </p>

          <h1 className="mt-3 font-display text-5xl font-bold leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-7xl">
            Every Furlong Counts at the Wire
          </h1>

          <p className="mt-5 max-w-lg text-base leading-relaxed text-[#D7E2DB] sm:text-lg">
            Time your spurs to the golden rhythm, manage stamina down the backstretch, and draft behind rivals to unleash a slipstream surge before the finish post.
          </p>

          {/* Clean unboxed current setup summary */}
          <p className="mt-6 text-sm text-[#B8C9BF] tabular-nums">
            Horse: <span className="font-semibold text-white">{horse.name}</span>
            <span className="mx-2 text-white/35" aria-hidden="true">/</span>
            Course: <span className="font-semibold text-white">{track.name}</span>
            <span className="mx-2 text-white/35" aria-hidden="true">/</span>
            Class: <span className="font-semibold text-white">{difficulty.label}</span>
          </p>

          {/* Actions — 1 dominant primary CTA + quiet secondary actions */}
          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={() => {
                raceAudio.unlock();
                raceAudio.playClick();
                onStartQuickRace();
              }}
              className="flex h-13 items-center justify-center gap-2.5 rounded-md bg-[#E5A93C] px-8 font-display text-lg font-bold tracking-wide text-[#0E1F16] transition-colors hover:bg-[#F2C15A] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Play className="h-5 w-5 fill-current" />
              Start Race
            </button>

            <button
              type="button"
              onClick={() => {
                raceAudio.unlock();
                raceAudio.playClick();
                onOpenTracks();
              }}
              className="flex h-13 items-center justify-center rounded-md border border-white/22 bg-[#0C2118]/70 px-6 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-[#173A2B] whitespace-nowrap shrink-0"
            >
              Select Track
            </button>

            <button
              type="button"
              onClick={() => {
                raceAudio.unlock();
                raceAudio.playClick();
                onOpenStable();
              }}
              className="flex h-13 items-center justify-center rounded-md border border-white/22 bg-[#0C2118]/70 px-6 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-[#173A2B] whitespace-nowrap shrink-0"
            >
              Stable &amp; Training
            </button>
          </div>
        </div>
      </main>

      {/* Bottom concise rules strip */}
      <footer className="relative z-10 border-t border-white/12 bg-[#091A13]/80 backdrop-blur-xs">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-6 px-6 py-5 sm:grid-cols-3 sm:px-10">
          <div>
            <p className="font-display text-sm font-bold tracking-wide text-[#F2C15A]">
              01. Golden Spur Timing
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#B9C9BF]">
              Press <span className="font-mono text-white">Space</span> or tap Spur as the needle crosses the gold zone for stronger bursts with less stamina drain.
            </p>
          </div>
          <div>
            <p className="font-display text-sm font-bold tracking-wide text-[#F2C15A]">
              02. Draft &amp; Overtake
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#B9C9BF]">
              Switch lanes with <span className="font-mono text-white">↑ / ↓</span> to tuck behind rivals, recover stamina, and charge a free Wind Surge.
            </p>
          </div>
          <div>
            <p className="font-display text-sm font-bold tracking-wide text-[#F2C15A]">
              03. Train Your Stable
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#B9C9BF]">
              Earn race purses to unlock championship thoroughbreds and upgrade top speed, stamina, acceleration, and burst.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
