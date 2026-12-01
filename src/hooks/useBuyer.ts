import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuthStore } from '../store/auth-store';
import type { ReturnRequest } from './useOps';
import type { Money } from './useCatalog';

/** Buyer extras: returns list, saved products, wallet withdrawals, store pages */

const get = async <T,>(url: string, params?: Record<string, unknown>) => (await api.get<{ data: T }>(url, { params })).data.data;

// ── Returns ──
export const useMyReturns = () => useQuery({ queryKey: ['returns', 'mine'], queryFn: () => get<ReturnRequest[]>('/returns') });

// ── Saved catalog products ──
export interface SavedProduct {
  id: string; slug: string; title: string; brand: string | null; image: string | null;
  price: Money | null; inStock: boolean; ratingAvg: number; ratingCount: number;
}
export const useSavedProducts = () => {
  const signedIn = useAuthStore((s) => !!s.token);
  return useQuery({ queryKey: ['saved-products'], enabled: signedIn, queryFn: () => get<SavedProduct[]>('/favourites/products') });
};
export const useSavedProductIds = () => {
  const signedIn = useAuthStore((s) => !!s.token);
  return useQuery({ queryKey: ['saved-products', 'ids'], enabled: signedIn, queryFn: () => get<string[]>('/favourites/products/ids') });
};
export const useToggleSavedProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ productId, saved }: { productId: string; saved: boolean }) => {
      if (saved) await api.delete(`/favourites/products/${productId}`);
      else await api.post('/favourites/products', { productId });
    },
    // Flip the heart straight away; the server answer follows
    onMutate: async ({ productId, saved }) => {
      await qc.cancelQueries({ queryKey: ['saved-products', 'ids'] });
      const before = qc.getQueryData<string[]>(['saved-products', 'ids']);
      qc.setQueryData<string[]>(['saved-products', 'ids'], (ids = []) => (saved ? ids.filter((i) => i !== productId) : [...ids, productId]));
      return { before };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(['saved-products', 'ids'], ctx?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: ['saved-products'] }),
  });
};

// ── Wallet withdrawals ──
export interface WalletWithdrawal {
  id: string; reference: string; amountUsd: number; method: string; phone: string;
  status: 'REQUESTED' | 'PAID' | 'REJECTED'; externalRef: string | null; note: string | null; createdAt: string; handledAt: string | null;
}
export const useWalletWithdrawals = () => useQuery({ queryKey: ['wallet', 'withdrawals'], queryFn: () => get<WalletWithdrawal[]>('/wallet/withdrawals') });
export const useRequestWithdrawal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { amountUsd: number; method: string; phone: string }) => (await api.post<{ data: WalletWithdrawal }>('/wallet/withdrawals', body)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wallet'] }),
  });
};

// ── Store pages ──
export interface StorePage {
  id: string; businessName: string; slug: string; description: string | null; logoUrl: string | null;
  isFirstParty: boolean; isRegisteredBusiness: boolean; city: { name: string } | null;
  ratingAvg: number; ratingCount: number; activeOffers: number; memberSince: string;
  branches: { id: string; name: string; area: string; isPaused: boolean }[];
  reviews: { id: string; rating: number; comment: string | null; createdAt: string; author: string }[];
}
export interface StoreProduct {
  offerId: string; productId: string; slug: string; title: string; brand: string | null; image: string | null;
  priceUsd: number; price: Money; listPrice: Money | null; ratingAvg: number; ratingCount: number;
}
export const useStorePage = (slug?: string) => useQuery({ queryKey: ['store-page', slug], enabled: !!slug, queryFn: () => get<StorePage>(`/sellers/${slug}`) });
export const useStoreProducts = (slug?: string) => useInfiniteQuery({
  queryKey: ['store-page', slug, 'products'],
  enabled: !!slug,
  initialPageParam: 1,
  queryFn: ({ pageParam }) => get<{ total: number; items: StoreProduct[] }>(`/sellers/${slug}/products`, { page: pageParam }),
  getNextPageParam: (last, pages) => (pages.reduce((n, p) => n + p.items.length, 0) < last.total ? pages.length + 1 : undefined),
});
