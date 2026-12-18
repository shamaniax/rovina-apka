import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY_ACTIVE = '@rovina/active_calibration_v1';
const STORAGE_KEY_SPOTS = '@rovina/saved_spots_v1';

export interface CalibrationSpot {
  id: string;
  name: string;
  pitchOffset: number;
  rollOffset: number;
  savedAt: number;
}

interface CalibrationContextValue {
  activeCalibration: CalibrationSpot | null;
  savedSpots: CalibrationSpot[];
  isLoaded: boolean;
  saveCalibration: (
    name: string,
    rawPitch: number,
    rawRoll: number,
  ) => Promise<CalibrationSpot>;
  selectSpot: (id: string) => Promise<void>;
  deleteSpot: (id: string) => Promise<void>;
  resetToFactoryZero: () => Promise<void>;
}

const CalibrationContext = createContext<CalibrationContextValue | null>(null);

function createId(): string {
  return Date.now().toString() + Math.random().toString(36).slice(2, 9);
}

export function CalibrationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeCalibration, setActiveCalibration] =
    useState<CalibrationSpot | null>(null);
  const [savedSpots, setSavedSpots] = useState<CalibrationSpot[]>([]);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [activeRaw, spotsRaw] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_ACTIVE),
          AsyncStorage.getItem(STORAGE_KEY_SPOTS),
        ]);
        if (!mounted) return;
        if (activeRaw) {
          const parsed = JSON.parse(activeRaw) as CalibrationSpot | null;
          if (
            parsed &&
            typeof parsed.name === 'string' &&
            typeof parsed.pitchOffset === 'number' &&
            typeof parsed.rollOffset === 'number'
          ) {
            setActiveCalibration(parsed);
          }
        }
        if (spotsRaw) {
          const parsedSpots = JSON.parse(spotsRaw) as CalibrationSpot[];
          if (Array.isArray(parsedSpots)) {
            setSavedSpots(parsedSpots);
          }
        }
      } catch {
        // Ignore corrupted storage and start clean
      } finally {
        if (mounted) {
          setIsLoaded(true);
        }
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const saveCalibration = useCallback(
    async (
      rawName: string,
      rawPitch: number,
      rawRoll: number,
    ): Promise<CalibrationSpot> => {
      const trimmedName = rawName.trim() || 'Moje rovina';
      const now = Date.now();

      const existing = savedSpots.find(
        (s) => s.name.toLowerCase() === trimmedName.toLowerCase(),
      );

      const spot: CalibrationSpot = {
        id: existing ? existing.id : createId(),
        name: trimmedName,
        pitchOffset: rawPitch,
        rollOffset: rawRoll,
        savedAt: now,
      };

      const nextSpots = [
        spot,
        ...savedSpots.filter((s) => s.id !== spot.id),
      ].slice(0, 8);

      setActiveCalibration(spot);
      setSavedSpots(nextSpots);

      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEY_ACTIVE, JSON.stringify(spot)),
        AsyncStorage.setItem(STORAGE_KEY_SPOTS, JSON.stringify(nextSpots)),
      ]);

      return spot;
    },
    [savedSpots],
  );

  const selectSpot = useCallback(
    async (id: string) => {
      const found = savedSpots.find((s) => s.id === id);
      if (!found) return;
      setActiveCalibration(found);
      await AsyncStorage.setItem(STORAGE_KEY_ACTIVE, JSON.stringify(found));
    },
    [savedSpots],
  );

  const deleteSpot = useCallback(
    async (id: string) => {
      const nextSpots = savedSpots.filter((s) => s.id !== id);
      setSavedSpots(nextSpots);
      await AsyncStorage.setItem(STORAGE_KEY_SPOTS, JSON.stringify(nextSpots));
      if (activeCalibration?.id === id) {
        setActiveCalibration(null);
        await AsyncStorage.removeItem(STORAGE_KEY_ACTIVE);
      }
    },
    [savedSpots, activeCalibration],
  );

  const resetToFactoryZero = useCallback(async () => {
    setActiveCalibration(null);
    await AsyncStorage.removeItem(STORAGE_KEY_ACTIVE);
  }, []);

  return (
    <CalibrationContext.Provider
      value={{
        activeCalibration,
        savedSpots,
        isLoaded,
        saveCalibration,
        selectSpot,
        deleteSpot,
        resetToFactoryZero,
      }}
    >
      {children}
    </CalibrationContext.Provider>
  );
}

export function useCalibration() {
  const ctx = useContext(CalibrationContext);
  if (!ctx) {
    throw new Error('useCalibration must be used inside CalibrationProvider');
  }
  return ctx;
}
