import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Router } from 'expo-router';
import { api } from '../services/api';
import { useAuthStore } from '../store/auth-store';

/** The in-app inbox: every push notification is also kept on the server */

export interface NotificationData { type?: string; orderId?: string; alertId?: string; requestId?: string }
export interface InboxItem { id: string; title: string; body: string; data: NotificationData | null; readAt: string | null; createdAt: string }
interface InboxPage { items: InboxItem[]; unread: number; hasMore: boolean }

export const useInbox = () => useInfiniteQuery({
  queryKey: ['inbox'],
  initialPageParam: undefined as string | undefined,
  queryFn: async ({ pageParam }) =>
    (await api.get<{ data: InboxPage }>('/notifications', { params: pageParam ? { before: pageParam } : {} })).data.data,
  getNextPageParam: (last) => (last.hasMore ? last.items[last.items.length - 1]?.createdAt : undefined),
});

/** Unread count for the bell badge; refreshed every minute while signed in */
export const useUnreadCount = () => {
  const signedIn = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: ['inbox', 'unread'],
    enabled: signedIn,
    refetchInterval: 60_000,
    queryFn: async () => (await api.get<{ data: { unread: number } }>('/notifications/unread')).data.data.unread,
  });
};

export const useMarkRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => api.post('/notifications/read', ids ? { ids } : {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inbox'] }),
  });
};

/** Where tapping a notification (push or inbox) takes you */
export function openNotification(router: Router, data: NotificationData | null | undefined) {
  if (!data?.type) return;
  switch (data.type) {
    case 'MARKET_ORDER': if (data.orderId) router.push({ pathname: '/market/orders/[id]', params: { id: data.orderId } }); return;
    case 'STORE_ORDER': router.push('/merchant/orders'); return;
    case 'DELIVERY_JOB': router.push('/drive'); return;
    case 'OPS_ALERT': router.push('/ops/watch'); return;
    case 'EMERGENCY_ALERT': router.push('/admin/alerts'); return;
    case 'NEW_ORDER': router.push('/seller/orders'); return;
    case 'NEW_DELIVERY': router.push('/driver'); return;
    case 'PRODUCT_REQUEST': router.push('/merchant/requests'); return;
    case 'ORDER_UPDATE': if (data.orderId) router.push({ pathname: '/orders/[id]', params: { id: data.orderId } }); return;
  }
}
