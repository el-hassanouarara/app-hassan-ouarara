import { useState } from 'react';
import { ArrowLeft, Check, Play, Trophy } from 'lucide-react';
import { raceAudio } from '../game/audio';
import {
  DIFFICULTIES,
  formatRaceTime,
  getDifficultyById,
  TRACKS,
} from '../game/data';
import type { Difficulty, SaveData } from '../game/types';

interface TrackSelectScreenProps {
  save: SaveData;
  onSelectTrack: (trackId: string) => void;
  onSelectDifficulty: (difficulty: Difficulty) => void;
  onStartRace: () => void;
  onBack: () => void;
}

export function TrackSelectScreen({
  save,
  onSelectTrack,
  onSelectDifficulty,
  onStartRace,
  onBack,
}: TrackSelectScreenProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const activeDiff = getDifficultyById(save.difficulty);

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#0C2118]">
      {/* Top Bar */}
      <header className="border-b border-white/10 bg-[#0F281E]">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-8 px-6 py-4 sm:px-10">
          <button
            type="button"
            onClick={() => {
              raceAudio.playClick();
              onBack();
            }}
            className="flex items-center gap-2 text-sm font-medium text-[#D2DDD6] transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </button>

          <h1 className="font-display text-xl font-bold tracking-wide text-white whitespace-nowrap shrink-0">
            Select Racecourse
          </h1>

          <span className="font-mono text-sm font-semibold text-[#F2C15A] tabular-nums whitespace-nowrap shrink-0">
            {save.coins} Coins
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-6 py-8 sm:px-10">
        {/* Difficulty segmented control */}
        <section className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-white">
              Race Class
            </h2>
            <p className="mt-0.5 text-sm text-[#9FB3A7]">
              {activeDiff.description} · Purse multiplier{' '}
              <span className="font-mono text-[#F2C15A] tabular-nums">
                ×{activeDiff.rewardMultiplier.toFixed(2)}
              </span>
            </p>
          </div>

          <div
            className="flex items-center gap-1 rounded-md border border-white/12 bg-[#0F281E] p-1 self-start sm:self-auto"
            role="radiogroup"
            aria-label="Difficulty class"
          >
            {DIFFICULTIES.map((diff) => {
              const active = save.difficulty === diff.id;
              return (
                <button
                  key={diff.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    raceAudio.playClick();
                    onSelectDifficulty(diff.id);
                  }}
                  className={`rounded px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#E5A93C] text-[#0E1F16]'
                      : 'text-[#C6D5CC] hover:text-white'
                  }`}
                >
                  {diff.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Track cards grid */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-3" aria-label="Racecourses">
          {TRACKS.map((track) => {
            const selected = save.selectedTrackId === track.id;
            const best = save.bestTimes[track.id];
            const trophyCount = save.trophies[track.id] ?? 0;
            const firstPrize = Math.round(
              track.prizes[0] * activeDiff.rewardMultiplier
            );

            return (
              <button
                key={track.id}
                type="button"
                onClick={() => {
                  raceAudio.playClick();
                  onSelectTrack(track.id);
                }}
                className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-colors ${
                  selected
                    ? 'border-[#E5A93C] bg-[#153528]'
                    : 'border-white/12 bg-[#112A20] hover:border-white/28'
                }`}
              >
                <div
                  className="relative aspect-video w-full overflow-hidden"
                  style={{ background: track.fallbackGradient }}
                >
                  {!failedImages[track.id] && (
                    <img
                      src={track.image}
                      alt={track.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [track.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#112A20]/90 via-transparent to-transparent" />
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-xl font-bold tracking-wide text-white">
                      {track.name}
                    </h3>
                    {selected && (
                      <Check
                        className="mt-1 h-5 w-5 shrink-0 text-[#F2C15A]"
                        aria-label="Selected track"
                      />
                    )}
                  </div>

                  <p className="mt-1.5 text-sm leading-relaxed text-[#B4C6BB]">
                    {track.subtitle}
                  </p>

                  <div className="mt-auto pt-5">
                    <div className="h-px w-full bg-white/10" />
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#C6D5CC] tabular-nums">
                      <span>
                        {track.distance}m · {track.surfaceLabel}
                      </span>
                      <span className="font-mono font-semibold text-[#F2C15A]">
                        1st Prize {firstPrize}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-[#8FA799] tabular-nums">
                      <span>
                        Best Time:{' '}
                        <span className="font-mono text-[#DCE6DF]">
                          {best !== undefined ? `${formatRaceTime(best)}s` : '—'}
                        </span>
                      </span>
                      {trophyCount > 0 && (
                        <span className="flex items-center gap-1 text-[#E5B85C]">
                          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                          {trophyCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </section>

        {/* Bottom launch action */}
        <div className="mt-auto flex justify-end border-t border-white/10 pt-6">
          <button
            type="button"
            onClick={() => {
              raceAudio.playClick();
              onStartRace();
            }}
            className="flex h-12 items-center gap-2.5 rounded-md bg-[#E5A93C] px-8 font-display text-base font-bold tracking-wide text-[#0E1F16] transition-colors hover:bg-[#F2C15A] whitespace-nowrap shrink-0"
          >
            <Play className="h-4.5 w-4.5 fill-current" />
            Race This Course
          </button>
        </div>
      </main>
    </div>
  );
}
