import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/src/services/api';

/** Admin console API (/console/*). Types mirror Kuwana_BE/src/modules/console. */

export const get = async <T,>(url: string, params?: Record<string, unknown>) =>
  (await api.get<{ data: T }>(url, { params })).data.data;

export interface ConsoleMe {
  id: string; email: string; name: string; avatarUrl: string | null; role: string; scopes: string[];
  can: { superAdmin: boolean; readOnly: boolean; ops: boolean; finance: boolean; moderation: boolean; config: boolean };
}
export interface Health {
  environment: string; demoMode: boolean; ok: boolean; jobs: string;
  api: { ok: boolean; uptimeSeconds: number }; db: { ok: boolean; ms: number | null }; redis: { ok: boolean; ms: number | null; used: boolean };
  rate: { zwgPerUsd: number; since: string } | null;
}
export interface SearchResult { type: string; id: string; orderId?: string; slug?: string; title: string; subtitle: string }
export interface Exception {
  kind: string; id: string; shipmentId: string | null; orderId: string | null; title: string; detail: string; minutes: number; severity: 'high' | 'medium' | 'low';
}
export interface Overview {
  generatedAt: string; days: number; rate: number | null;
  kpis: {
    ordersToday: number; gmvTodayUsd: number; ordersRange: number; gmvRangeUsd: number; inTransit: number;
    pendingApprovals: number; approvals: { stores: number; drivers: number; productRequests: number }; slaBreaches: number; openDisputes: number;
  };
  live: { atStore: number; waitingForDriver: number; goingToStore: number; onTheRoad: number; returning: number };
  exceptions: Exception[];
  trends: { daily: { day: string; orders: number; gmvUsd: number; avgFulfilMinutes: number | null }[]; paymentSplit: { method: string; orders: number; gmvUsd: number }[] };
}
export interface FleetMapData {
  city: { id: string; name: string; lat: number | null; lng: number | null } | null;
  cities: { id: string; name: string }[];
  stores: { id: string; name: string; lat: number; lng: number; isPaused: boolean; open: boolean; waiting: number }[];
  drivers: { id: string; name: string; lat: number; lng: number; vehicle: string; busy: boolean; online: boolean; lastSeen: string | null }[];
  suburbs: { id: string; name: string; lat: number; lng: number; zone: string | null }[];
  jobs: { id: string; reference: string; status: string; orderId: string; from: { lat: number; lng: number; name: string }; to: { lat: number; lng: number } | null; minutesSoFar: number; etaMinutes: number }[];
}

export const useConsoleMe = () => useQuery({ queryKey: ['console', 'me'], queryFn: () => get<ConsoleMe>('/console/me'), staleTime: 5 * 60_000 });
export const useHealth = () => useQuery({ queryKey: ['console', 'health'], queryFn: () => get<Health>('/console/health'), refetchInterval: 60_000 });
export const useConsoleSearch = (q: string) =>
  useQuery({ queryKey: ['console', 'search', q], queryFn: () => get<{ results: SearchResult[] }>('/console/search', { q }), enabled: q.trim().length >= 2, placeholderData: keepPreviousData });
export const useOverview = (days: number) =>
  useQuery({ queryKey: ['console', 'overview', days], queryFn: () => get<Overview>('/console/overview', { days }), refetchInterval: 60_000, placeholderData: keepPreviousData });
export const useFleetMap = (cityId?: string) =>
  useQuery({ queryKey: ['console', 'map', cityId ?? ''], queryFn: () => get<FleetMapData>('/console/map', { cityId }), refetchInterval: 30_000, placeholderData: keepPreviousData });
