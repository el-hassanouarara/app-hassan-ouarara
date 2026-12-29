import { useState } from 'react';
import { ArrowLeft, Check, Lock, Plus } from 'lucide-react';
import { raceAudio } from '../game/audio';
import {
  emptyUpgrades,
  getEffectiveStats,
  getUpgradeCost,
  HORSES,
  MAX_UPGRADE_LEVEL,
  STAT_KEYS,
  STAT_META,
} from '../game/data';
import type { SaveData, StatKey } from '../game/types';
import { HorsePreviewCanvas } from './HorsePreviewCanvas';

interface StableScreenProps {
  save: SaveData;
  onSelectHorse: (horseId: string) => void;
  onUnlockHorse: (horseId: string) => void;
  onUpgradeStat: (horseId: string, stat: StatKey) => void;
  onBack: () => void;
  onStartRace: () => void;
}

export function StableScreen({
  save,
  onSelectHorse,
  onUnlockHorse,
  onUpgradeStat,
  onBack,
  onStartRace,
}: StableScreenProps) {
  const [viewedHorseId, setViewedHorseId] = useState(save.selectedHorseId);
  const horse = HORSES.find((h) => h.id === viewedHorseId) ?? HORSES[0];
  const isUnlocked = save.unlockedHorseIds.includes(horse.id);
  const isSelected = save.selectedHorseId === horse.id;
  const upgrades = save.upgrades[horse.id] ?? emptyUpgrades();
  const stats = getEffectiveStats(horse, upgrades);
  const canAffordUnlock = save.coins >= horse.unlockCost;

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
            Stable &amp; Training
          </h1>

          <div className="flex items-center gap-4 shrink-0">
            <span className="font-mono text-sm font-semibold text-[#F2C15A] tabular-nums whitespace-nowrap">
              {save.coins} Coins
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-8 px-6 py-8 lg:grid-cols-12 lg:px-10">
        {/* Horse roster list */}
        <section className="lg:col-span-5" aria-label="Horse roster">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-bold tracking-wide text-white">
              Thoroughbred Roster
            </h2>
            <span className="text-xs text-[#9FB3A7] tabular-nums">
              {save.unlockedHorseIds.length} / {HORSES.length} Owned
            </span>
          </div>

          <div className="flex flex-col divide-y divide-white/10 border-y border-white/10">
            {HORSES.map((item) => {
              const unlocked = save.unlockedHorseIds.includes(item.id);
              const equipped = save.selectedHorseId === item.id;
              const active = item.id === horse.id;
              const itemStats = getEffectiveStats(item, save.upgrades[item.id]);
              const avg = Math.round(
                (itemStats.speed +
                  itemStats.stamina +
                  itemStats.acceleration +
                  itemStats.burst) /
                  4
              );

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    raceAudio.playClick();
                    setViewedHorseId(item.id);
                  }}
                  className={`flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors ${
                    active ? 'bg-[#17392A]' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className="h-9 w-9 shrink-0 rounded-md border border-white/20"
                      style={{
                        background: `linear-gradient(135deg, ${item.palette.silkPrimary} 55%, ${item.palette.silkSecondary} 55%)`,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold tracking-wide text-white">
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-[#9FB3A7]">
                        {item.styleLabel} · Rating{' '}
                        <span className="font-mono tabular-nums text-[#DCE6DF]">
                          {avg}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-xs font-medium whitespace-nowrap">
                    {equipped ? (
                      <span className="flex items-center gap-1 text-[#F2C15A]">
                        <Check className="h-3.5 w-3.5" />
                        Equipped
                      </span>
                    ) : unlocked ? (
                      <span className="text-[#9FB3A7]">Owned</span>
                    ) : (
                      <span className="flex items-center gap-1 font-mono text-[#D6B06C] tabular-nums">
                        <Lock className="h-3 w-3" />
                        {item.unlockCost}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected horse detail & training */}
        <section className="lg:col-span-7" aria-label="Horse details and training">
          <div className="rounded-lg border border-white/12 bg-[#122D22] p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium text-[#E5B85C]">
                  {horse.styleLabel} · {horse.title}
                </p>
                <h2 className="mt-1 font-display text-3xl font-bold tracking-wide text-white">
                  {horse.name}
                </h2>
              </div>

              <div className="w-full max-w-[300px] self-center sm:self-auto">
                <HorsePreviewCanvas palette={horse.palette} className="h-36 w-full" />
              </div>
            </div>

            <div className="my-6 h-px w-full bg-white/10" />

            {/* Stats & upgrade rows */}
            <div className="flex flex-col gap-5">
              {STAT_KEYS.map((key) => {
                const meta = STAT_META[key];
                const level = upgrades[key];
                const value = stats[key];
                const isMax = level >= MAX_UPGRADE_LEVEL || value >= 99;
                const cost = getUpgradeCost(level);
                const canAfford = save.coins >= cost;

                return (
                  <div key={key} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <span className="text-sm font-semibold text-white">
                          {meta.label}
                        </span>
                        <span className="ml-2 text-xs text-[#90A89A]">
                          Lv. {level}/{MAX_UPGRADE_LEVEL}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <span className="font-mono text-sm font-semibold text-[#F4F6F2] tabular-nums">
                          {value}
                          {!isMax && isUnlocked && (
                            <span className="ml-1 text-xs text-[#6AD19A]">+3</span>
                          )}
                        </span>

                        {isUnlocked && (
                          <button
                            type="button"
                            disabled={isMax || !canAfford}
                            onClick={() => {
                              raceAudio.playUpgrade();
                              onUpgradeStat(horse.id, key);
                            }}
                            className="flex h-9 items-center gap-1.5 rounded-md border border-white/15 bg-white/6 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
                          >
                            {isMax ? (
                              'Maxed'
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" />
                                Train ·{' '}
                                <span className="font-mono tabular-nums">{cost}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-sm bg-black/35">
                      <div
                        className="h-full bg-[#E5A93C] transition-[width] duration-200"
                        style={{ width: `${value}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="my-7 h-px w-full bg-white/10" />

            {/* Primary action bar */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              {isUnlocked ? (
                <>
                  <button
                    type="button"
                    disabled={isSelected}
                    onClick={() => {
                      raceAudio.playClick();
                      onSelectHorse(horse.id);
                    }}
                    className={`h-11 rounded-md px-6 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border border-[#F2C15A]/40 bg-[#F2C15A]/12 text-[#F2C15A]'
                        : 'border border-white/20 bg-white/8 text-white hover:bg-white/15'
                    }`}
                  >
                    {isSelected ? 'Currently Equipped' : 'Equip Horse'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      raceAudio.playClick();
                      if (!isSelected) onSelectHorse(horse.id);
                      onStartRace();
                    }}
                    className="h-11 rounded-md bg-[#E5A93C] px-7 font-display text-base font-bold tracking-wide text-[#0E1F16] transition-colors hover:bg-[#F2C15A] whitespace-nowrap shrink-0"
                  >
                    Start Race
                  </button>
                </>
              ) : (
                <div className="flex w-full flex-wrap items-center justify-between gap-4">
                  <p className="text-sm text-[#B8C9BF]">
                    Unlock <span className="font-semibold text-white">{horse.name}</span> for{' '}
                    <span className="font-mono font-semibold text-[#F2C15A] tabular-nums">
                      {horse.unlockCost} Coins
                    </span>
                    {!canAffordUnlock && ' (Insufficient coins)'}
                  </p>
                  <button
                    type="button"
                    disabled={!canAffordUnlock}
                    onClick={() => {
                      raceAudio.playUpgrade();
                      onUnlockHorse(horse.id);
                    }}
                    className="h-11 rounded-md bg-[#E5A93C] px-7 font-display text-base font-bold tracking-wide text-[#0E1F16] transition-colors hover:bg-[#F2C15A] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    Purchase Horse
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
