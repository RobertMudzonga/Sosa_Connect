import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/src/services/api';

/** Seller ledger and reviews (/workspace/seller/ledger, /workspace/seller/reviews) */

export type LedgerKind = 'SALES' | 'REFUNDS' | 'PAYOUTS' | 'FEES' | 'ADJUSTMENTS';

export interface LedgerFilters {
  from: string;
  to: string;
  branchId?: string | null;
  currency?: 'USD' | 'ZWG' | null;
  type?: LedgerKind | null;
  page: number;
}

export interface LedgerEntry {
  id: string;
  at: string;
  type: string;
  label: string;
  orderId: string | null;
  orderRef: string | null;
  branch: string | null;
  currency: 'USD' | 'ZWG';
  rate: number;
  grossUsd: number;
  grossTx: number;
  feesUsd: number;
  netUsd: number;
  memo: string | null;
}

export interface LedgerPage {
  from: string;
  to: string;
  total: number;
  page: number;
  pageSize: number;
  totals: { grossUsd: number; feesUsd: number; netUsd: number; entries: number };
  items: LedgerEntry[];
}

export interface SellerReviews {
  total: number;
  page: number;
  pageSize: number;
  distribution: { stars: number; count: number }[];
  items: { id: string; rating: number; comment: string | null; at: string; parcel: string | null; branch: string | null }[];
}

/** Query params for the ledger (shared by the list and the CSV download) */
export const ledgerParams = (f: LedgerFilters) => ({
  from: f.from,
  to: f.to,
  ...(f.branchId ? { branchId: f.branchId } : {}),
  ...(f.currency ? { currency: f.currency } : {}),
  ...(f.type ? { type: f.type } : {}),
  page: f.page,
});

export const useSellerLedger = (f: LedgerFilters, enabled = true) =>
  useQuery({
    queryKey: ['workspace', 'seller', 'ledger', f],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get<{ data: LedgerPage }>('/workspace/seller/ledger', { params: ledgerParams(f) })).data.data,
  });

export const useSellerReviews = (page: number) =>
  useQuery({
    queryKey: ['workspace', 'seller', 'reviews', page],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get<{ data: SellerReviews }>('/workspace/seller/reviews', { params: { page } })).data.data,
  });

/** The ledger as CSV text (same filters, every row) */
export const fetchLedgerCsv = async (f: LedgerFilters) =>
  (await api.get<string>('/workspace/seller/ledger', { params: { ...ledgerParams(f), format: 'csv' }, responseType: 'text' as never })).data;
