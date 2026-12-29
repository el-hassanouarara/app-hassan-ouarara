import { RotateCcw, Trophy } from 'lucide-react';
import { raceAudio } from '../game/audio';
import {
  formatRaceTime,
  formatRankOrdinal,
  getDifficultyById,
} from '../game/data';
import type { RaceSummary } from '../game/types';

interface ResultsScreenProps {
  summary: RaceSummary;
  totalCoins: number;
  onReplay: () => void;
  onOpenTracks: () => void;
  onOpenStable: () => void;
  onHome: () => void;
}

export function ResultsScreen({
  summary,
  totalCoins,
  onReplay,
  onOpenTracks,
  onOpenStable,
  onHome,
}: ResultsScreenProps) {
  const isWinner = summary.playerRank === 1;
  const isPodium = summary.playerRank <= 3;
  const diff = getDifficultyById(summary.difficulty);

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#0C2118]">
      <header className="border-b border-white/10 bg-[#0F281E]">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-lg font-bold tracking-wide text-white whitespace-nowrap shrink-0">
            Official Photo Finish
          </span>
          <span className="hidden text-xs text-[#9FB3A7] sm:inline whitespace-nowrap">
            {summary.trackName} · {summary.distance}m · {diff.label}
          </span>
          <span className="font-mono text-sm font-semibold text-[#F2C15A] tabular-nums whitespace-nowrap shrink-0">
            {totalCoins} Coins
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-8">
        {/* Headline & Reward Summary */}
        <section className="flex flex-col justify-between gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-[#E5B85C]">
              {isWinner && <Trophy className="h-4 w-4" aria-hidden="true" />}
              {isWinner
                ? '1st Place Victory'
                : isPodium
                ? `Podium Finish — ${formatRankOrdinal(summary.playerRank)} Place`
                : `Finished ${formatRankOrdinal(summary.playerRank)} Place`}
            </p>
            <h1 className="mt-2 font-display text-4xl font-bold text-white sm:text-5xl tabular-nums">
              {formatRaceTime(summary.playerTime)}s
            </h1>
            <p className="mt-2 text-sm text-[#B4C6BB] tabular-nums">
              {summary.isNewBest
                ? 'New personal track record'
                : summary.previousBest !== null
                ? `Previous best: ${formatRaceTime(summary.previousBest)}s`
                : null}
              {summary.perfectSpurCount > 0 && (
                <span>
                  {summary.isNewBest || summary.previousBest !== null ? ' · ' : ''}
                  {summary.perfectSpurCount} Perfect Spurs
                </span>
              )}
              {summary.surgeCount > 0 && (
                <span> · {summary.surgeCount} Wind Surges</span>
              )}
            </p>
          </div>

          <div className="flex flex-col items-start gap-1 text-sm md:items-end">
            <span className="text-xs text-[#9FB3A7]">Total Purse Earned</span>
            <span className="font-display text-3xl font-bold text-[#F2C15A] tabular-nums">
              +{summary.totalEarned} Coins
            </span>
            <p className="text-xs text-[#9FB3A7] tabular-nums">
              Place Prize {summary.basePrize}
              {summary.difficultyBonus > 0
                ? ` · Class Bonus +${summary.difficultyBonus}`
                : ''}
              {summary.rocketStartBonus > 0
                ? ` · Rocket Break +${summary.rocketStartBonus}`
                : ''}
              {summary.perfectSpurBonus > 0
                ? ` · Rhythm Bonus +${summary.perfectSpurBonus}`
                : ''}
            </p>
          </div>
        </section>

        {/* Full 5-horse standings table */}
        <section aria-label="Final standings">
          <h2 className="mb-4 font-display text-lg font-bold tracking-wide text-white">
            Final Standings
          </h2>
          <div className="overflow-x-auto border-y border-white/10">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-medium text-[#95ACA0]">
                  <th className="py-3 pl-3 font-medium">Pos</th>
                  <th className="py-3 font-medium">Horse</th>
                  <th className="py-3 font-medium">Gate</th>
                  <th className="py-3 font-medium">Time</th>
                  <th className="py-3 font-medium">Margin</th>
                  <th className="py-3 pr-3 text-right font-medium">Purse</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {summary.standings.map((row) => (
                  <tr
                    key={row.horseId}
                    className={
                      row.isPlayer ? 'bg-[#173A2B] font-semibold text-white' : 'text-[#D3DFD8]'
                    }
                  >
                    <td className="py-3.5 pl-3 font-mono tabular-nums">
                      <span className={row.rank === 1 ? 'text-[#F2C15A] font-bold' : ''}>
                        {row.rank}
                      </span>
                    </td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-5 w-5 shrink-0 rounded-sm border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${row.silkPrimary} 55%, ${row.silkSecondary} 55%)`,
                          }}
                          aria-hidden="true"
                        />
                        <span>{row.name}</span>
                        {row.isPlayer && (
                          <span className="text-xs font-medium text-[#F2C15A]">
                            (You)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 font-mono text-xs text-[#9FB3A7] tabular-nums">
                      #{row.laneNumber}
                    </td>
                    <td className="py-3.5 font-mono tabular-nums">
                      {formatRaceTime(row.finishTime)}s
                    </td>
                    <td className="py-3.5 font-mono text-xs text-[#9FB3A7] tabular-nums">
                      {row.rank === 1 ? '—' : `+${row.gap.toFixed(2)}s`}
                    </td>
                    <td className="py-3.5 pr-3 text-right font-mono text-[#E5B85C] tabular-nums">
                      {row.prize}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Actions */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                raceAudio.playClick();
                onReplay();
              }}
              className="flex h-12 items-center gap-2 rounded-md bg-[#E5A93C] px-7 font-display text-base font-bold tracking-wide text-[#0E1F16] transition-colors hover:bg-[#F2C15A] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              Race Again
            </button>
            <button
              type="button"
              onClick={() => {
                raceAudio.playClick();
                onOpenTracks();
              }}
              className="h-12 rounded-md border border-white/18 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/12 whitespace-nowrap shrink-0"
            >
              Change Track
            </button>
            <button
              type="button"
              onClick={() => {
                raceAudio.playClick();
                onOpenStable();
              }}
              className="h-12 rounded-md border border-white/18 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/12 whitespace-nowrap shrink-0"
            >
              Stable &amp; Training
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              raceAudio.playClick();
              onHome();
            }}
            className="h-10 rounded-md px-4 text-sm font-medium text-[#A6BAB0] transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            Back to Home
          </button>
        </div>
      </main>
    </div>
  );
}
