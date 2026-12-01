import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/src/services/api';
import { useWorkspaceStore } from '@/src/store/workspace-store';
import { useMarketStore } from '@/src/store/market-store';
import { useExchangeRate } from '@/src/hooks/useCatalog';

/** Seller & provider workspace API (/workspace/*). Types mirror Kuwana_BE/src/modules/workspace. */

const get = async <T,>(url: string, params?: Record<string, unknown>) => (await api.get<{ data: T }>(url, { params })).data.data;

export interface SellerSummary {
  store: { name: string; slug: string; logoUrl: string | null; kycStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'; kycTier: string; rejectionNote: string | null; payoutHold: { since: string; reason: string | null } | null; isOwner: boolean };
  kycSteps: { key: string; label: string; done: boolean }[];
  branches: { id: string; name: string; code: string; area: string; isActive: boolean; isPaused: boolean; openNow: boolean; todayHours: string; pinChecked: boolean }[];
  queue: { new: number; preparing: number; ready: number; returning: number; overdue: number };
  urgent: { shipmentId: string; reference: string; stage: 'NEW' | 'PREPARING'; dueAt: string | null; minutesLeft: number | null; branch: string | null; items: number | null }[];
  today: { orders: number; units: number; salesUsd: number; earningsUsd: number };
  balances: { availableUsd: number; pendingUsd: number; heldUsd: number; inPayoutUsd: number } | null;
  stock: { listed: number; active: number; out: number; low: number; paused: number; winning: number; losing: number };
  health: { slaScore: number; rating: number; ratingCount: number; rating30d: number | null; reviews30d: number; last30Days: { accepted: number; timedOut: number; outOfStock: number; ready: number } };
  recentReviews: { id: string; storeRating: number; comment: string | null; createdAt: string }[];
}
export interface WorkspaceSearchResult { type: 'pin' | 'parcel' | 'product'; id: string; title: string; subtitle: string }

export interface ProviderSummary {
  provider: {
    id: string; name: string; category: string; logoUrl: string | null; approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'; rejectionNote: string | null;
    isOpen: boolean; isVerified: boolean; city: string | null; address: string | null; lat: number | null; lng: number | null; deliveryRadiusKm: number | null;
    offersDelivery: boolean; offersCollection: boolean; estimatedPrepMinutes: number | null; openingHours: string | null;
  };
  steps: { key: string; label: string; done: boolean }[];
  discoverable: boolean;
  queue: { new: number; accepted: number; preparing: number; ready: number; onTheWay: number };
  waiting: { id: string; ref: string; minutesWaiting: number; totalUsd: number; fulfilment: string; items: number }[];
  today: { orders: number; salesUsd: number; netUsd: number };
  week: { orders: number; salesUsd: number; netUsd: number };
  services: { total: number; live: number; unavailable: number };
  health: { rating: number; reviewCount: number; rating30d: number | null; reviews30d: number };
  recentReviews: { id: string; rating: number; comment: string | null; createdAt: string }[];
}

export function useSellerSummary(enabled = true) {
  const branchId = useWorkspaceStore((s) => s.branchId);
  return useQuery({
    enabled,
    queryKey: ['workspace', 'seller', 'summary', branchId],
    queryFn: () => get<SellerSummary>('/workspace/seller/summary', branchId ? { branchId } : undefined),
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  });
}
export const useSellerSearch = (q: string) =>
  useQuery({ queryKey: ['workspace', 'seller', 'search', q], queryFn: () => get<{ results: WorkspaceSearchResult[] }>('/workspace/seller/search', { q }), enabled: q.trim().length >= 2, placeholderData: keepPreviousData });
export const useProviderSummary = (enabled = true) =>
  useQuery({ queryKey: ['workspace', 'provider', 'summary'], queryFn: () => get<ProviderSummary>('/workspace/provider/summary'), refetchInterval: 30_000, enabled });

/** Any workspace write: refreshes workspace, store and merchant data afterwards */
export function useWorkspaceAction<TVars, TData = unknown>(fn: (vars: TVars) => Promise<TData>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const key of ['workspace', 'store', 'merchant', 'offers', 'branches', 'providers', 'orders']) qc.invalidateQueries({ queryKey: [key] });
    },
  });
}

/** Money in the currency picked in the header (USD, or ZiG at today's rate) */
export function useWorkspaceMoney() {
  const currency = useMarketStore((s) => s.currency);
  const { data: rate } = useExchangeRate();
  const zwgPerUsd = rate ? Number((rate as unknown as { rate: number | string }).rate) : null;
  const two = (n: number) => Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (usd: number) => {
    const sign = usd < 0 ? '-' : '';
    return currency === 'ZWG' && zwgPerUsd ? `${sign}ZiG ${two(usd * zwgPerUsd)}` : `${sign}$${two(usd)}`;
  };
}
