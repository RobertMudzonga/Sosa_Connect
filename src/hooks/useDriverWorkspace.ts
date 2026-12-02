import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/src/services/api';
import type { DriverJob } from './useDriver';

/** Driver workspace API (/drivers/me/summary, /me/trips). Types mirror Kuwana_BE driver-workspace.service.ts */

const get = async <T,>(url: string, params?: Record<string, unknown>) => (await api.get<{ data: T }>(url, { params })).data.data;

/** Where the driver is in a trip (server-computed) */
export type TripStage = 'OPEN' | 'TO_STORE' | 'AT_STORE' | 'TO_DROPOFF' | 'AT_DROPOFF' | 'RETURNING' | 'DELIVERED' | 'RETURNED' | 'CANCELLED';

/** DriverJob plus the trip fields added for the workspace */
export type TripJob = DriverJob & {
  stage: TripStage;
  arrivedAtStoreAt: string | null;
  arrivedAtDropoffAt: string | null;
  failedAt: string | null;
  returnedAt: string | null;
  /** Plain-language reasons this job can't be claimed right now (empty = claimable) */
  blockers: string[];
  paymentType: 'PREPAID' | 'CASH';
  etaMinutes: { toStore: number | null; trip: number; total: number | null };
  dropoff: DriverJob['dropoff'] & { approx: { lat: number; lng: number } | null };
};

export interface DriverSummary {
  isOnline: boolean;
  location: { ageSeconds: number | null; accuracyM: number | null; lat: number | null; lng: number | null };
  wallet: { floatUsd: number; collateralUsd: number; earningsUsd: number; zwgPerUsd: number | null };
  capacity: { activeJobs: number; maxActiveJobs: number; maxParcelValueUsd: number | null };
  active: { id: string; reference: string; status: string; cash: boolean }[];
  rating: number;
  ratingCount: number;
  completedJobs: number;
  sla: {
    onTimePickupPct: number | null; onTimeDeliveryPct: number | null; completionPct: number | null; score: number | null;
    jobs30d: number; delivered30d: number; failed30d: number; handBacks30d: number; takenOff30d: number;
  };
  warnings: string[];
  compliance: {
    kycStatus: string; vehicleClass: string; vehicleReg: string | null; vehicleDescription: string | null;
    licenseNumber: string | null; licenseExpiry: string | null; documents: { id: boolean; license: boolean; selfie: boolean };
  };
}

export interface TripRow {
  id: string; reference: string; status: string; outcome: 'DELIVERED' | 'RETURNED';
  store: string; area: string; km: number; vehicle: string; cash: boolean;
  claimedAt: string | null; pickedUpAt: string | null; deliveredAt: string | null; failedAt: string | null; returnedAt: string | null; failReason: string | null;
  minutes: number | null;
  onTime: { pickup: boolean | null; delivery: boolean | null };
  breakdown: {
    tripFeeUsd: number; collateralUsd: number; cashCollectedUsd: number; earnedUsd: number; floatChangeUsd: number;
    entries: { label: string; at: string; memo: string | null; earningsUsd: number; floatUsd: number; collateralUsd: number }[];
  };
}

export const useDriverSummary = (enabled = true) =>
  useQuery({ queryKey: ['drive', 'summary'], enabled, refetchInterval: 30_000, placeholderData: keepPreviousData, queryFn: () => get<DriverSummary>('/drivers/me/summary') });

export const useDriverTrips = (filter: 'all' | 'delivered' | 'returned', page: number) =>
  useQuery({
    queryKey: ['drive', 'trips', filter, page], placeholderData: keepPreviousData,
    queryFn: () => get<{ total: number; page: number; pageSize: number; zwgPerUsd: number | null; items: TripRow[] }>('/drivers/me/trips', { filter, page }),
  });

/** Money for drivers: USD first, ZiG alongside when a rate is known */
export function driverMoney(usd: number, zwgPerUsd?: number | null, withZig = false) {
  const two = (n: number) => Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const main = `${usd < 0 ? '-' : ''}$${two(usd)}`;
  return withZig && zwgPerUsd ? `${main} · ZiG ${two(usd * zwgPerUsd)}` : main;
}
