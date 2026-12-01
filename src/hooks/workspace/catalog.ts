import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/src/services/api';
import { useWorkspaceStore } from '@/src/store/workspace-store';

/** Seller catalog: offers with stock and Buy Box competitiveness (/workspace/seller/catalog) */

export type CatalogFilter = 'all' | 'low' | 'out' | 'paused' | 'losing' | 'winning';
export type StockLevel = 'OK' | 'LOW' | 'OUT' | 'PAUSED';

export interface CatalogItem {
  id: string;
  sellerSku: string | null;
  priceUsd: number;
  listPriceUsd: number | null;
  stockQty: number;
  isActive: boolean;
  prepTimeMins: number;
  updatedAt: string;
  branch: { id: string; name: string; isPaused: boolean } | null;
  product: { id: string; title: string; slug: string; sku: string; status: string; image: string | null };
  stockLevel: StockLevel;
  buyBox: {
    winning: boolean;
    rank: number | null;
    competitors: number;
    cheapestOtherUsd: number | null;
    winnerPriceUsd: number | null;
    fastestPrepMins: number | null;
    advice: string;
  };
}

export interface CatalogPage { rate: number | null; lowStockAt: number; items: CatalogItem[] }

const key = (branchId: string | null, filter: CatalogFilter, q: string) => ['workspace', 'seller', 'catalog', branchId, filter, q] as const;

export function useSellerCatalog(filter: CatalogFilter, q: string) {
  const branchId = useWorkspaceStore((s) => s.branchId);
  return useQuery({
    queryKey: key(branchId, filter, q),
    queryFn: async () =>
      (await api.get<{ data: CatalogPage }>('/workspace/seller/catalog', { params: { filter, ...(q ? { q } : {}), ...(branchId ? { branchId } : {}) } })).data.data,
    // "Not winning" means in stock and on sale but someone else wins (matches the Home count);
    // out-of-stock items have their own filter
    select: (page) => (filter === 'losing' ? { ...page, items: page.items.filter((i) => i.stockQty > 0) } : page),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

/** Patch one offer in every cached catalog list (optimistic updates); returns a rollback */
function patchCached(qc: ReturnType<typeof useQueryClient>, id: string, patch: (i: CatalogItem) => CatalogItem) {
  const snapshots = qc.getQueriesData<CatalogPage>({ queryKey: ['workspace', 'seller', 'catalog'] });
  for (const [k, page] of snapshots) {
    if (page) qc.setQueryData<CatalogPage>(k, { ...page, items: page.items.map((i) => (i.id === id ? patch(i) : i)) });
  }
  return () => { for (const [k, page] of snapshots) qc.setQueryData(k, page); };
}

const level = (qty: number, active: boolean, low: number): StockLevel => (!active ? 'PAUSED' : qty <= 0 ? 'OUT' : qty <= low ? 'LOW' : 'OK');

function useCatalogMutation<V extends { id: string }>(send: (v: V) => Promise<unknown>, optimistic: (i: CatalogItem, v: V) => CatalogItem) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: send,
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: ['workspace', 'seller', 'catalog'] });
      return { rollback: patchCached(qc, v.id, (i) => optimistic(i, v)) };
    },
    onError: (_e, _v, ctx) => ctx?.rollback(),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['workspace'] });
      qc.invalidateQueries({ queryKey: ['merchant'] });
    },
  });
}

/** One-tap stock: add/remove (delta) or set an exact count (stockQty) */
export const useSetStock = () =>
  useCatalogMutation(
    ({ id, ...body }: { id: string; delta?: number; stockQty?: number }) => api.post(`/workspace/seller/offers/${id}/stock`, body),
    (i, v) => {
      const qty = v.stockQty !== undefined ? v.stockQty : Math.max(0, i.stockQty + (v.delta ?? 0));
      return { ...i, stockQty: qty, stockLevel: level(qty, i.isActive, 3) };
    },
  );

export const useSetOfferActive = () =>
  useCatalogMutation(
    ({ id, isActive }: { id: string; isActive: boolean }) => api.post(`/workspace/seller/offers/${id}/active`, { isActive }),
    (i, v) => ({ ...i, isActive: v.isActive, stockLevel: level(i.stockQty, v.isActive, 3) }),
  );

/** Owners only: change the price (PATCH /offers/:id) */
export const useSetPrice = () =>
  useCatalogMutation(
    ({ id, priceUsd }: { id: string; priceUsd: number }) => api.patch(`/offers/${id}`, { priceUsd }),
    (i, v) => ({ ...i, priceUsd: v.priceUsd }),
  );
