import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from 'expo-keep-awake';
import { Accelerometer } from 'expo-sensors';

const UPDATE_INTERVAL_MS = 50;
const FILTER_ALPHA = 0.14;
const KEEP_AWAKE_TAG = 'rovina-level-screen';

export interface TiltReading {
  /** Forward / backward tilt in degrees (Pitch) */
  rawPitch: number;
  /** Left / right tilt in degrees (Roll) */
  rawRoll: number;
  /** Whether the native accelerometer is actively streaming */
  sensorAvailable: boolean;
  /** Web-only helper to simulate tilt in browser preview */
  setSimulatedTilt: (pitch: number, roll: number) => void;
}

export function useLevelSensor(): TiltReading {
  const [rawPitch, setRawPitch] = useState<number>(
    Platform.OS === 'web' ? 0.6 : 0,
  );
  const [rawRoll, setRawRoll] = useState<number>(
    Platform.OS === 'web' ? -0.4 : 0,
  );
  const [sensorAvailable, setSensorAvailable] = useState<boolean>(
    Platform.OS !== 'web',
  );

  // Smoothed gravity vector for jitter-free low-pass filtering
  const filteredRef = useRef<{ x: number; y: number; z: number } | null>(null);

  // Keep the display awake while leveling the van
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {
      // Ignore on unsupported environments
    });
    return () => {
      if (active) {
        active = false;
        deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
      }
    };
  }, []);

  // Subscribe to native Accelerometer with low-pass EMA filter
  useEffect(() => {
    if (Platform.OS === 'web') {
      setSensorAvailable(false);
      return;
    }

    let isMounted = true;
    let subscription: { remove: () => void } | null = null;

    async function start() {
      try {
        const available = await Accelerometer.isAvailableAsync();
        if (!isMounted) return;
        setSensorAvailable(available);
        if (!available) return;

        Accelerometer.setUpdateInterval(UPDATE_INTERVAL_MS);
        subscription = Accelerometer.addListener(({ x, y, z }) => {
          if (!filteredRef.current) {
            filteredRef.current = { x, y, z };
          } else {
            filteredRef.current = {
              x: filteredRef.current.x + FILTER_ALPHA * (x - filteredRef.current.x),
              y: filteredRef.current.y + FILTER_ALPHA * (y - filteredRef.current.y),
              z: filteredRef.current.z + FILTER_ALPHA * (z - filteredRef.current.z),
            };
          }

          const fx = filteredRef.current.x;
          const fy = filteredRef.current.y;
          const fz = filteredRef.current.z;

          // Compute pitch (forward/backward) and roll (left/right) in degrees.
          // Using Math.sqrt(...) in the denominator makes the angle sign-consistent
          // across iOS and Android when the phone lies flat face-up.
          const pitchDeg =
            Math.atan2(fy, Math.sqrt(fx * fx + fz * fz)) * (180 / Math.PI);
          const rollDeg =
            Math.atan2(fx, Math.sqrt(fy * fy + fz * fz)) * (180 / Math.PI);

          setRawPitch(pitchDeg);
          setRawRoll(rollDeg);
        });
      } catch {
        if (isMounted) {
          setSensorAvailable(false);
        }
      }
    }

    start();

    return () => {
      isMounted = false;
      subscription?.remove();
    };
  }, []);

  const setSimulatedTilt = (pitch: number, roll: number) => {
    setRawPitch(pitch);
    setRawRoll(roll);
  };

  return {
    rawPitch,
    rawRoll,
    sensorAvailable,
    setSimulatedTilt,
  };
}
