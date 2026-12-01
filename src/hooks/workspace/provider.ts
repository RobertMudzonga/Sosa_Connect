import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/src/services/api';

/** Provider workspace extras (/workspace/provider/earnings and /reviews). Types mirror the backend. */

export type EarningsPeriod = 'today' | '7d' | '30d' | 'month';

export interface ProviderEarningsRow {
  id: string; ref: string; at: string; status: string; paymentStatus: string; fulfilment: string;
  salesUsd: number; deliveryFeeUsd: number; commissionUsd: number; netUsd: number; counts: boolean;
}
export interface ProviderEarnings {
  from: string; to: string; total: number; page: number; pageSize: number;
  totals: { orders: number; salesUsd: number; deliveryFeesUsd: number; commissionUsd: number; netUsd: number };
  items: ProviderEarningsRow[];
}
export interface ProviderReviews {
  total: number; page: number; pageSize: number; rating: number; reviewCount: number;
  distribution: { stars: number; count: number }[];
  items: { id: string; rating: number; comment: string | null; at: string; orderId: string; orderRef: string; buyer: string }[];
}

/** Start/end of a period in Harare time (UTC+2) */
export function periodRange(period: EarningsPeriod, now = new Date()) {
  const harare = new Date(now.getTime() + 2 * 3600_000);
  harare.setUTCHours(0, 0, 0, 0);
  const today = new Date(harare.getTime() - 2 * 3600_000);
  const DAY = 86_400_000;
  let from = today;
  if (period === '7d') from = new Date(today.getTime() - 6 * DAY);
  if (period === '30d') from = new Date(today.getTime() - 29 * DAY);
  if (period === 'month') {
    const m = new Date(harare);
    m.setUTCDate(1);
    from = new Date(m.getTime() - 2 * 3600_000);
  }
  return { from: from.toISOString(), to: now.toISOString() };
}

export function useProviderEarnings(period: EarningsPeriod, page: number) {
  return useQuery({
    queryKey: ['workspace', 'provider', 'earnings', period, page],
    queryFn: async () => (await api.get<{ data: ProviderEarnings }>('/workspace/provider/earnings', { params: { ...periodRange(period), page } })).data.data,
    placeholderData: keepPreviousData,
  });
}

/** The same period as a CSV string (for download / share) */
export async function fetchProviderEarningsCsv(period: EarningsPeriod) {
  const res = await api.get<string>('/workspace/provider/earnings', { params: { ...periodRange(period), format: 'csv' }, responseType: 'text' as never });
  return res.data;
}

export function useProviderReviews(page: number) {
  return useQuery({
    queryKey: ['workspace', 'provider', 'reviews', page],
    queryFn: async () => (await api.get<{ data: ProviderReviews }>('/workspace/provider/reviews', { params: { page } })).data.data,
    placeholderData: keepPreviousData,
  });
}
