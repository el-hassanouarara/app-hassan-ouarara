import { useCallback, useEffect, useState } from 'react';
import { RaceCanvas } from './components/RaceCanvas';
import { ResultsScreen } from './components/ResultsScreen';
import { StableScreen } from './components/StableScreen';
import { TitleScreen } from './components/TitleScreen';
import { TrackSelectScreen } from './components/TrackSelectScreen';
import { raceAudio } from './game/audio';
import {
  emptyUpgrades,
  getHorseById,
  getTrackById,
  getUpgradeCost,
  HORSES,
  MAX_UPGRADE_LEVEL,
  TRACKS,
} from './game/data';
import { preloadTrackAssets } from './game/renderer';
import { loadSave, persistSave } from './game/storage';
import type {
  Difficulty,
  GameScreen,
  RaceSummary,
  SaveData,
  StatKey,
} from './game/types';

export function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [raceKey, setRaceKey] = useState(1);
  const [lastSummary, setLastSummary] = useState<RaceSummary | null>(null);

  useEffect(() => {
    TRACKS.forEach(preloadTrackAssets);
  }, []);

  useEffect(() => {
    raceAudio.setMuted(save.muted);
    persistSave(save);
  }, [save]);

  const handleToggleMute = useCallback(() => {
    setSave((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleStartRace = useCallback(() => {
    setRaceKey((k) => k + 1);
    setScreen('PLAYING');
  }, []);

  const handleSelectHorse = useCallback((horseId: string) => {
    setSave((prev) =>
      prev.unlockedHorseIds.includes(horseId)
        ? { ...prev, selectedHorseId: horseId }
        : prev
    );
  }, []);

  const handleUnlockHorse = useCallback((horseId: string) => {
    const horse = HORSES.find((h) => h.id === horseId);
    if (!horse) return;
    setSave((prev) => {
      if (prev.unlockedHorseIds.includes(horseId)) return prev;
      if (prev.coins < horse.unlockCost) return prev;
      return {
        ...prev,
        coins: prev.coins - horse.unlockCost,
        unlockedHorseIds: [...prev.unlockedHorseIds, horseId],
        selectedHorseId: horseId,
      };
    });
  }, []);

  const handleUpgradeStat = useCallback((horseId: string, stat: StatKey) => {
    setSave((prev) => {
      if (!prev.unlockedHorseIds.includes(horseId)) return prev;
      const current = prev.upgrades[horseId] ?? emptyUpgrades();
      const level = current[stat];
      if (level >= MAX_UPGRADE_LEVEL) return prev;
      const cost = getUpgradeCost(level);
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        upgrades: {
          ...prev.upgrades,
          [horseId]: { ...current, [stat]: level + 1 },
        },
      };
    });
  }, []);

  const handleSelectTrack = useCallback((trackId: string) => {
    setSave((prev) => ({ ...prev, selectedTrackId: trackId }));
  }, []);

  const handleSelectDifficulty = useCallback((difficulty: Difficulty) => {
    setSave((prev) => ({ ...prev, difficulty }));
  }, []);

  const handleRaceComplete = useCallback((summary: RaceSummary) => {
    setLastSummary(summary);
    setSave((prev) => {
      const prevBest = prev.bestTimes[summary.trackId];
      const nextBest =
        prevBest === undefined || summary.playerTime < prevBest
          ? summary.playerTime
          : prevBest;
      const isWin = summary.playerRank === 1;
      return {
        ...prev,
        coins: prev.coins + summary.totalEarned,
        totalRaces: prev.totalRaces + 1,
        totalWins: prev.totalWins + (isWin ? 1 : 0),
        bestTimes: {
          ...prev.bestTimes,
          [summary.trackId]: nextBest,
        },
        trophies: isWin
          ? {
              ...prev.trophies,
              [summary.trackId]: (prev.trophies[summary.trackId] ?? 0) + 1,
            }
          : prev.trophies,
      };
    });
    setScreen('RESULTS');
  }, []);

  const selectedHorse = getHorseById(save.selectedHorseId);
  const selectedTrack = getTrackById(save.selectedTrackId);

  if (screen === 'PLAYING') {
    return (
      <RaceCanvas
        key={raceKey}
        playerHorse={selectedHorse}
        playerUpgrades={save.upgrades[selectedHorse.id]}
        track={selectedTrack}
        difficulty={save.difficulty}
        previousBest={save.bestTimes[selectedTrack.id] ?? null}
        muted={save.muted}
        onToggleMute={handleToggleMute}
        onComplete={handleRaceComplete}
        onExit={() => setScreen('TITLE_MENU')}
      />
    );
  }

  if (screen === 'STABLE') {
    return (
      <StableScreen
        save={save}
        onSelectHorse={handleSelectHorse}
        onUnlockHorse={handleUnlockHorse}
        onUpgradeStat={handleUpgradeStat}
        onBack={() => setScreen('TITLE_MENU')}
        onStartRace={handleStartRace}
      />
    );
  }

  if (screen === 'TRACK_SELECT') {
    return (
      <TrackSelectScreen
        save={save}
        onSelectTrack={handleSelectTrack}
        onSelectDifficulty={handleSelectDifficulty}
        onStartRace={handleStartRace}
        onBack={() => setScreen('TITLE_MENU')}
      />
    );
  }

  if (screen === 'RESULTS' && lastSummary) {
    return (
      <ResultsScreen
        summary={lastSummary}
        totalCoins={save.coins}
        onReplay={handleStartRace}
        onOpenTracks={() => setScreen('TRACK_SELECT')}
        onOpenStable={() => setScreen('STABLE')}
        onHome={() => setScreen('TITLE_MENU')}
      />
    );
  }

  return (
    <TitleScreen
      save={save}
      onStartQuickRace={handleStartRace}
      onOpenStable={() => setScreen('STABLE')}
      onOpenTracks={() => setScreen('TRACK_SELECT')}
      onToggleMute={handleToggleMute}
    />
  );
}

export default App;
