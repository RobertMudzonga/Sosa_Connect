import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';

/** Ratings and reviews for marketplace orders and products */

export interface ReviewableParcel {
  shipmentId: string; reference: string; store: string; driver: { name: string | null } | null;
  canReview: boolean; reason: string | null;
  review: { storeRating: number; driverRating: number | null; comment: string | null; createdAt: string } | null;
  items: { orderItemId: string; productId: string; title: string; quantity: number; rating: number | null; comment: string | null }[];
}
export interface ProductReviews {
  ratingAvg: number; ratingCount: number;
  breakdown: { stars: number; count: number }[];
  reviews: { id: string; rating: number; comment: string | null; createdAt: string; author: string; verifiedPurchase: boolean }[];
}
export interface SubmitReviews {
  shipments: { shipmentId: string; storeRating: number; driverRating?: number; comment?: string; items: { orderItemId: string; rating: number; comment?: string }[] }[];
}

export const useOrderReviews = (orderId?: string) => useQuery({
  queryKey: ['market', 'reviews', orderId],
  enabled: !!orderId,
  queryFn: async () => (await api.get<{ data: ReviewableParcel[] }>(`/market/orders/${orderId}/reviews`)).data.data,
});

export const useSubmitReviews = (orderId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: SubmitReviews) => (await api.post<{ data: ReviewableParcel[] }>(`/market/orders/${orderId}/reviews`, body)).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['market', 'reviews', orderId] });
      qc.invalidateQueries({ queryKey: ['catalog'] });
    },
  });
};

export const useProductReviews = (idOrSlug?: string) => useQuery({
  queryKey: ['catalog', 'reviews', idOrSlug],
  enabled: !!idOrSlug,
  queryFn: async () => (await api.get<{ data: ProductReviews }>(`/catalog/products/${idOrSlug}/reviews`)).data.data,
});
