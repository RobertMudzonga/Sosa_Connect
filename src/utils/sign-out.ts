import { api } from '@/src/services/api';
import { unregisterFromPush } from '@/src/services/notifications';
import { useAuthStore } from '@/src/store/auth-store';
import { useCartStore } from '@/src/store/cart-store';
import { useFavouritesStore } from '@/src/store/favourites-store';

/**
 * Sign out everywhere it matters: stop push to this device, end the session on the server
 * (so the saved refresh token can't be reused), and clear what belongs to this person.
 * The caller navigates to the login screen afterwards.
 */
export async function signOut() {
  await unregisterFromPush().catch(() => undefined);
  const { refreshToken } = useAuthStore.getState();
  if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => undefined);
  useCartStore.getState().clearCart();
  useFavouritesStore.getState().setItems([]);
  useAuthStore.getState().clearAuth();
}
