import { HORSES, TRACKS } from './data';
import type { SaveData } from './types';

const STORAGE_KEY = 'midmar_al_asayel_save_v1';

export function createDefaultSave(): SaveData {
  return {
    coins: 200,
    selectedHorseId: HORSES[0].id,
    selectedTrackId: TRACKS[0].id,
    difficulty: 'easy',
    unlockedHorseIds: HORSES.filter((h) => h.unlockCost === 0).map((h) => h.id),
    upgrades: {},
    bestTimes: {},
    trophies: {},
    totalWins: 0,
    totalRaces: 0,
    muted: false,
  };
}

export function loadSave(): SaveData {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const unlocked = Array.isArray(parsed.unlockedHorseIds)
      ? Array.from(
          new Set([
            ...fallback.unlockedHorseIds,
            ...parsed.unlockedHorseIds.filter((id) =>
              HORSES.some((h) => h.id === id)
            ),
          ])
        )
      : fallback.unlockedHorseIds;

    const selectedHorseId =
      parsed.selectedHorseId && unlocked.includes(parsed.selectedHorseId)
        ? parsed.selectedHorseId
        : fallback.selectedHorseId;

    const selectedTrackId =
      parsed.selectedTrackId &&
      TRACKS.some((t) => t.id === parsed.selectedTrackId)
        ? parsed.selectedTrackId
        : fallback.selectedTrackId;

    const difficulty =
      parsed.difficulty === 'easy' ||
      parsed.difficulty === 'medium' ||
      parsed.difficulty === 'pro'
        ? parsed.difficulty
        : fallback.difficulty;

    return {
      coins:
        typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
          ? Math.max(0, Math.floor(parsed.coins))
          : fallback.coins,
      selectedHorseId,
      selectedTrackId,
      difficulty,
      unlockedHorseIds: unlocked,
      upgrades:
        parsed.upgrades && typeof parsed.upgrades === 'object'
          ? parsed.upgrades
          : {},
      bestTimes:
        parsed.bestTimes && typeof parsed.bestTimes === 'object'
          ? parsed.bestTimes
          : {},
      trophies:
        parsed.trophies && typeof parsed.trophies === 'object'
          ? parsed.trophies
          : {},
      totalWins:
        typeof parsed.totalWins === 'number' && parsed.totalWins >= 0
          ? Math.floor(parsed.totalWins)
          : 0,
      totalRaces:
        typeof parsed.totalRaces === 'number' && parsed.totalRaces >= 0
          ? Math.floor(parsed.totalRaces)
          : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return fallback;
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or privacy-mode failures silently
  }
}
