import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { useDriverQueue } from '@/src/store/driver-queue';

/**
 * GPS for drivers, tuned for battery:
 *  - offline: no tracking at all
 *  - online, no trip: low power (balanced accuracy, every ~60 s or 150 m), sent every 60 s
 *  - on a trip: high accuracy (every ~10 s or 25 m) so the buyer's ETA is live, sent every 15 s
 * Points go through the offline queue, so a dead zone doesn't lose them.
 * Foreground only: the app must stay open during a trip (background tracking needs a native build).
 */

export type GpsState = {
  /** 'off' = not tracking; 'denied' = no permission; 'weak' = poor accuracy; 'ok' */
  status: 'off' | 'starting' | 'denied' | 'weak' | 'ok' | 'error';
  accuracyM: number | null;
  lastFixAt: string | null;
  mode: 'off' | 'idle' | 'trip';
  message: string | null;
};

const WEAK_M = 100;

export function useDriverLocation({ online, onTrip }: { online: boolean; onTrip: boolean }): GpsState {
  const mode: GpsState['mode'] = !online ? 'off' : onTrip ? 'trip' : 'idle';
  const [state, setState] = useState<GpsState>({ status: 'off', accuracyM: null, lastFixAt: null, mode, message: null });
  const sub = useRef<Location.LocationSubscription | null>(null);
  const addPoint = useDriverQueue((s) => s.addPoint);
  const flush = useDriverQueue((s) => s.flush);

  useEffect(() => {
    let cancelled = false;
    const stop = () => {
      // On web expo-location's remove() can throw (no native emitter); never let that break unmounting or sign-out
      try { sub.current?.remove(); } catch { /* already stopped */ }
      sub.current = null;
    };
    if (mode === 'off') {
      stop();
      setState({ status: 'off', accuracyM: null, lastFixAt: null, mode, message: null });
      return;
    }
    (async () => {
      setState((s) => ({ ...s, status: 'starting', mode, message: null }));
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (perm.status !== 'granted') {
          setState((s) => ({ ...s, status: 'denied', message: 'Location is off for Kuwana. Allow it in your phone settings: jobs, ETAs and payments depend on it.' }));
          return;
        }
        const services = await Location.hasServicesEnabledAsync().catch(() => true);
        if (!services) {
          setState((s) => ({ ...s, status: 'denied', message: 'Your phone’s location (GPS) is switched off. Turn it on to keep receiving jobs.' }));
          return;
        }
        stop();
        sub.current = await Location.watchPositionAsync(
          mode === 'trip'
            ? { accuracy: Location.Accuracy.High, timeInterval: 10_000, distanceInterval: 25 }
            : { accuracy: Location.Accuracy.Balanced, timeInterval: 60_000, distanceInterval: 150 },
          (pos) => {
            const acc = pos.coords.accuracy ?? null;
            const at = new Date(pos.timestamp || Date.now()).toISOString();
            addPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: acc ?? undefined, at });
            setState({
              status: acc !== null && acc > WEAK_M ? 'weak' : 'ok', accuracyM: acc, lastFixAt: at, mode,
              message: acc !== null && acc > WEAK_M ? `GPS is weak (±${Math.round(acc)} m). Move into the open so buyers see where you are.` : null,
            });
          },
        );
      } catch (e) {
        if (!cancelled) setState((s) => ({ ...s, status: 'error', message: `Can’t read your location: ${(e as Error).message}` }));
      }
    })();
    return () => { cancelled = true; stop(); };
  }, [mode, addPoint]);

  // Send queued points on a timer that matches the mode, and straight away when the app comes back
  useEffect(() => {
    if (mode === 'off') return;
    const every = mode === 'trip' ? 15_000 : 60_000;
    const timer = setInterval(() => { void flush(); }, every);
    const appSub = AppState.addEventListener('change', (s) => { if (s === 'active') void flush(); });
    return () => { clearInterval(timer); appSub.remove(); };
  }, [mode, flush]);

  return state;
}
