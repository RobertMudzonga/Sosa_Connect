import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { get } from '@/src/hooks/useConsole';

/** Console: providers & catalog, buyers and the emergency directory (Kuwana_BE console-data.service.ts) */

export interface Approvals {
  stores: { id: string; name: string; tier: string; phone: string | null; city: string | null; branches: number; offers: number; since: string }[];
  drivers: { id: string; name: string; phone: string | null; vehicle: string; vehicleReg: string | null; docs: number; since: string }[];
  providers: { id: string; name: string; category: string; since: string }[];
  productRequests: { id: string; title: string; store: string; since: string }[];
}
export interface BranchRow {
  id: string; code: string; name: string; store: string; sellerId: string; storeStatus: string; city: string; suburb: string | null; phone: string | null;
  isActive: boolean; isPaused: boolean; openNow: boolean; hours: Partial<Record<'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat', [string, string][]>>;
  locationVerified: boolean; prepMinutes: number; payoutHold: boolean; offers: number; outOfStock: number;
  acceptance30d: { orders: number; onTimePct: number | null; timedOut: number }; ready: boolean;
}
export interface BuyBoxOffer { id: string; seller: string; branch: string | null; paused: boolean; priceUsd: number; stock: number; winner: boolean; fulfilment: string; updatedAt: string }
export interface BuyBoxRow {
  id: string; title: string; slug: string; sku: string; offers: BuyBoxOffer[]; winner: BuyBoxOffer | null;
  minUsd: number; maxUsd: number; spreadPct: number; inStockOffers: number; flags: string[];
}
export interface Paged<T> { total: number; page: number; pageSize: number; items: T[] }
export interface BuyerRow {
  id: string; name: string; email: string; phone: string | null; phoneVerified: boolean; status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  codTrustScore: number; city: string | null; joined: string; orders: number; walletUsd: number;
}
export interface EmergencyContact {
  id: string; label: string; phone: string; category: string; description: string | null; city: string | null; isActive: boolean;
  verifiedAt: string | null; verifiedByName: string | null; needsCheck: boolean;
}

export const useApprovals = () => useQuery({ queryKey: ['console', 'approvals'], queryFn: () => get<Approvals>('/console/approvals') });
export const useBranches = (q: string) =>
  useQuery({ queryKey: ['console', 'branches', q], queryFn: () => get<BranchRow[]>('/console/branches', { q: q || undefined }), placeholderData: keepPreviousData });
export const useBuyBox = (filter: string, q: string, page: number) =>
  useQuery({ queryKey: ['console', 'buybox', filter, q, page], queryFn: () => get<Paged<BuyBoxRow>>('/console/buybox', { filter, q: q || undefined, page }), placeholderData: keepPreviousData });
export const useBuyers = (f: { q: string; verified?: string; status?: string; page: number }) =>
  useQuery({
    queryKey: ['console', 'users', f],
    queryFn: () => get<Paged<BuyerRow> & { verifiedCount: number; unverifiedCount: number }>('/console/users', { q: f.q || undefined, verified: f.verified, status: f.status, page: f.page }),
    placeholderData: keepPreviousData,
  });
export const useEmergencyDirectory = () => useQuery({ queryKey: ['console', 'emergency'], queryFn: () => get<EmergencyContact[]>('/console/emergency') });

/** Debounce a search box so typing doesn't fire a request per key */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const h = setTimeout(() => setV(value), ms); return () => clearTimeout(h); }, [value, ms]);
  return v;
}
