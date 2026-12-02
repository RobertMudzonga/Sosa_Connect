import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '@/src/services/api';
import { queryClientRef } from '@/src/services/notifications';

/**
 * Offline queue for drivers on patchy mobile data.
 *
 * GPS points and trip steps (arrived, pickup PIN, delivery PIN, failed delivery) are saved on the
 * phone first and sent in order. If there's no signal they stay queued (and survive an app restart)
 * and are retried automatically. A step the server already has (e.g. "already delivered") counts as
 * sent. A step the server refuses (e.g. wrong PIN) is dropped and shown to the driver.
 */

export type QueuedStep =
  | { kind: 'arrived'; jobId: string; body: { at: 'STORE' | 'DROPOFF' } }
  | { kind: 'pickup'; jobId: string; body: { pin: string } }
  | { kind: 'deliver'; jobId: string; body: { otp?: string; cashCollected?: number } }
  | { kind: 'fail'; jobId: string; body: { reason: 'NOT_HOME' | 'REFUSED' | 'WRONG_ADDRESS' | 'OTHER'; note?: string } };

export interface GpsPoint { lat: number; lng: number; accuracy?: number; at: string }

interface QueueItem { id: string; step: QueuedStep; queuedAt: string; attempts: number }
export interface Rejected { id: string; step: QueuedStep; message: string; at: string }

interface DriverQueueState {
  steps: QueueItem[];
  points: GpsPoint[];
  /** Steps the server refused; shown to the driver until dismissed */
  rejected: Rejected[];
  syncing: boolean;
  lastSyncAt: string | null;
  /** True when the last attempt failed for lack of a connection */
  offline: boolean;
  enqueue: (step: QueuedStep) => string;
  addPoint: (p: GpsPoint) => void;
  dismiss: (id: string) => void;
  flush: () => Promise<void>;
}

/** Server replies meaning "this already happened": treat as sent */
const ALREADY_DONE = /already (been )?(delivered|collected)|not waiting for pickup|has already|Only a parcel on its way/i;
const isNetworkError = (e: unknown) => !(e as { response?: unknown })?.response;
const message = (e: unknown) => (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Kuwana refused this step';
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

let flushing: Promise<void> | null = null;
/** Queue sends give up sooner than normal requests, so weak signal doesn't hold steps for long */
const QUEUE_TIMEOUT_MS = 8_000;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
/** Back off 4 s, 8 s, 16 s … up to 60 s while there's no signal */
function scheduleRetry(attempt: number) {
  if (retryTimer) return;
  const delay = Math.min(60_000, 4_000 * 2 ** Math.max(0, attempt - 1));
  retryTimer = setTimeout(() => { retryTimer = null; void useDriverQueue.getState().flush(); }, delay);
}

export const useDriverQueue = create<DriverQueueState>()(
  persist(
    (set, get) => ({
      steps: [],
      points: [],
      rejected: [],
      syncing: false,
      lastSyncAt: null,
      offline: false,
      enqueue: (step) => {
        const id = newId();
        set((s) => ({ steps: [...s.steps, { id, step, queuedAt: new Date().toISOString(), attempts: 0 }] }));
        void get().flush();
        return id;
      },
      addPoint: (p) => set((s) => ({ points: [...s.points, p].slice(-200) })),
      dismiss: (id) => set((s) => ({ rejected: s.rejected.filter((r) => r.id !== id) })),
      flush: () => {
        if (flushing) return flushing;
        flushing = (async () => {
          set({ syncing: true });
          try {
            // Trip steps first, strictly in order: a delivery can't be sent before its pickup
            while (get().steps.length) {
              const item = get().steps[0];
              try {
                await api.post(`/drivers/jobs/${item.step.jobId}/${item.step.kind}`, item.step.body, { timeout: QUEUE_TIMEOUT_MS });
              } catch (e) {
                if (isNetworkError(e)) {
                  set((s) => ({ offline: true, steps: s.steps.map((x) => (x.id === item.id ? { ...x, attempts: x.attempts + 1 } : x)) }));
                  scheduleRetry(item.attempts + 1);
                  return;
                }
                if (!ALREADY_DONE.test(message(e))) {
                  set((s) => ({ rejected: [...s.rejected, { id: item.id, step: item.step, message: message(e), at: new Date().toISOString() }] }));
                }
              }
              set((s) => ({ steps: s.steps.filter((x) => x.id !== item.id) }));
              queryClientRef.current?.invalidateQueries({ queryKey: ['drive'] });
            }
            const points = get().points;
            if (points.length) {
              try {
                await api.post('/drivers/me/location', { points }, { timeout: QUEUE_TIMEOUT_MS });
                set((s) => ({ points: s.points.slice(points.length) }));
              } catch (e) {
                if (isNetworkError(e)) { set({ offline: true }); return; }
                set((s) => ({ points: s.points.slice(points.length) })); // a refused batch (e.g. went offline) is not retried
              }
            }
            set({ offline: false, lastSyncAt: new Date().toISOString() });
          } finally {
            set({ syncing: false });
            flushing = null;
          }
        })();
        return flushing;
      },
    }),
    {
      name: 'kuwana-driver-queue',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ steps: s.steps, points: s.points, rejected: s.rejected, lastSyncAt: s.lastSyncAt }),
    },
  ),
);

// Send the moment the connection comes back (web); phones also retry on the backoff above and when the app is reopened
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('online', () => { void useDriverQueue.getState().flush(); });
}

/** Is anything waiting to be sent for this job? (so the trip screen can show "saved on your phone") */
export const pendingFor = (jobId: string) => useDriverQueue.getState().steps.filter((s) => s.step.jobId === jobId);
