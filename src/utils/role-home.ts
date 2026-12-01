import type { UserProfile } from '@/src/store/auth-store';

type Role = UserProfile['role'];

/** Where each role lands after signing in (and when the app opens). Everyone can still reach the shop. */
const HOME: Record<Role, string> = {
  USER: '/(tabs)',
  ADMIN: '/console',
  SELLER: '/merchant',
  STORE_STAFF: '/merchant/orders',
  DRIVER: '/drive',
  PROVIDER: '/seller/orders',
  WAREHOUSE: '/ops',
  PICKUP_AGENT: '/ops',
};

export function homeFor(role: Role | undefined | null): string {
  return (role && HOME[role]) || '/(tabs)';
}
