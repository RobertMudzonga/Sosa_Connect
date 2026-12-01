import React from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Switch, Platform } from 'react-native';
import { Typography } from '@/src/components/common/Typography';
import { Card } from '@/src/components/common/Card';
import { Button } from '@/src/components/common/Button';
import { theme, palette } from '@/src/theme/colors';
import { spacing, radius } from '@/src/theme/spacing';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuthStore } from '@/src/store/auth-store';
import { useAppStore } from '@/src/store/app-store';
import { Bell, Shield, LogOut, ChevronRight, MapPin, Heart, Settings, Truck, ClipboardList, Smartphone, Siren, Package, Store, Wallet } from 'lucide-react-native';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { api } from '@/src/services/api';
import { useUnreadCount } from '@/src/hooks/useInbox';
import { useRouter } from 'expo-router';
import { unregisterFromPush } from '@/src/services/notifications';
import { useCartStore } from '@/src/store/cart-store';
import { useFavouritesStore } from '@/src/store/favourites-store';

const ROLE_BADGE: Record<string, string> = {
  USER: 'SHOPPER', PROVIDER: 'FOOD & SERVICES', SELLER: 'STORE OWNER', STORE_STAFF: 'STORE STAFF',
  DRIVER: 'DRIVER', ADMIN: 'ADMIN', WAREHOUSE: 'HUB TEAM', PICKUP_AGENT: 'PICKUP AGENT',
};

export default function ProfileScreen() {
  const colorScheme = useColorScheme() ?? 'dark';
  const activeTheme = theme[colorScheme];
  const router = useRouter();
  const { user, clearAuth } = useAuthStore();
  const { mode, toggleMode, notificationsEnabled } = useAppStore();
  const clearCart = useCartStore((s) => s.clearCart);
  const { data: unread = 0 } = useUnreadCount();

  const MENU_ITEMS: { id: string; label: string; icon: any; route: string; requiresAuth?: boolean; right?: React.ReactNode }[] = [
    { id: 'orders', label: 'My orders', icon: Package, route: '/market/orders', requiresAuth: true },
    { id: 'wallet', label: 'Wallet', icon: Wallet, route: '/wallet', requiresAuth: true },
    { id: 'addresses', label: 'Saved Addresses', icon: MapPin, route: '/addresses', requiresAuth: true },
    { id: 'favourites', label: 'Favourites', icon: Heart, route: '/favourites' },
    {
      id: 'phone', label: 'Phone Number', icon: Smartphone, route: '/verify-phone', requiresAuth: true,
      right: <Typography variant="caption" color={user?.phoneVerified ? palette.success : palette.warning}>{user?.phoneVerified ? 'Verified' : 'Verify'}</Typography>,
    },
    { id: 'emergency', label: 'Emergency Contacts', icon: Siren, route: '/emergency-contacts' },
    {
      id: 'notifications', label: 'Notifications', icon: Bell, route: '/notifications', requiresAuth: true,
      right: unread ? <Typography variant="caption" weight="bold" color={activeTheme.primary}>{unread} new</Typography>
        : <Typography variant="caption" color={activeTheme.textSecondary}>{notificationsEnabled ? 'On' : 'Off'}</Typography>,
    },
    { id: 'security', label: 'Privacy & Security', icon: Shield, route: '/security', requiresAuth: true },
  ];

  // One clear entry point per role, most important first
  const role = user?.role;
  const top: typeof MENU_ITEMS = [];
  if (role === 'ADMIN') top.push({ id: 'console', label: 'Admin console', icon: Settings, route: '/console' });
  if (role === 'WAREHOUSE' || role === 'PICKUP_AGENT') top.push({ id: 'ops', label: 'Kuwana Operations', icon: Truck, route: '/ops' });
  if (role === 'STORE_STAFF') top.push({ id: 'store-orders', label: 'Store orders', icon: ClipboardList, route: '/merchant/orders' });
  if (role === 'PROVIDER') top.push({ id: 'seller-orders', label: 'Food & service orders received', icon: ClipboardList, route: '/seller/orders' });
  if (role === 'DRIVER') top.push({ id: 'drive', label: 'Driver dashboard', icon: Truck, route: '/drive' });
  if (role === 'SELLER') top.push({ id: 'merchant', label: 'My store', icon: Store, route: '/merchant' });
  MENU_ITEMS.unshift(...top);
  // Shoppers: invitations to sell or drive come after their own account items
  if (!role || role === 'USER') {
    MENU_ITEMS.push(
      { id: 'merchant', label: 'Sell on Kuwana', icon: Store, route: '/merchant', requiresAuth: true },
      { id: 'drive', label: 'Drive with Kuwana', icon: Truck, route: '/drive', requiresAuth: true },
    );
  }

  const goToLogin = () => {
    try {
      router.replace('/(auth)/login');
    } catch (error) {
      console.error('[goToLogin] Navigation error:', error);
      // Fallback to href-based navigation
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.href = '/(auth)/login';
      }
    }
  };

  const handleMenuItemPress = (item: any) => {
    if (item.requiresAuth && !user) {
      goToLogin();
      return;
    }
    if (item.route) {
      router.push(item.route);
    }
  };

  const handleLogout = async () => {
    await unregisterFromPush();
    // End the session on the server too, so the saved refresh token can't be reused
    const { refreshToken } = useAuthStore.getState();
    if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => undefined);
    clearCart();
    // Favourites live on the server once signed in; don't leave them for the next person on this device
    useFavouritesStore.getState().setItems([]);
    clearAuth();
    router.replace('/(auth)/login');
  };

  return (
    <View style={[styles.container, { backgroundColor: activeTheme.background }]}>
      <View style={styles.header}>
        <TouchableOpacity
          disabled={!user}
          onPress={() => router.push('/edit-profile')}
          style={[styles.avatarBox, { backgroundColor: activeTheme.surfaceVariant }]}
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
        >
          {user?.avatarUrl
            ? <Image source={{ uri: user.avatarUrl }} style={styles.avatarImg} contentFit="cover" />
            : <Typography variant="h1" weight="bold" color={activeTheme.primary}>{user?.fullName?.charAt(0) || '?'}</Typography>}
        </TouchableOpacity>
        <Typography variant="h2" weight="bold" style={{ marginTop: spacing.md }}>
          {user?.fullName || 'Guest User'}
        </Typography>
        <Typography variant="bodySm" color={activeTheme.textSecondary}>
          {user?.email || 'Sign in to access your profile'}
        </Typography>
        {user && (
          <TouchableOpacity onPress={() => router.push('/edit-profile')} accessibilityRole="button">
            <Typography variant="bodySm" weight="semibold" color={activeTheme.primary} style={{ marginTop: 4 }}>Edit profile</Typography>
          </TouchableOpacity>
        )}
        
        <View style={styles.badgeRow}>
          <View style={[styles.roleBadge, { backgroundColor: activeTheme.primary + '20' }]}>
            <Typography variant="caption" weight="bold" color={activeTheme.primary}>
              {!user ? 'GUEST' : ROLE_BADGE[user.role] ?? user.role}
            </Typography>
          </View>
        </View>

        {!user && (
          <Button 
            label="Sign In Now" 
            variant="primary" 
            size="sm"
            onPress={goToLogin}
            style={{ marginTop: 20 }}
          />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {role === 'PROVIDER' && (
          <Card variant="flat" style={styles.modeCard}>
            <View style={styles.modeInfo}>
              <Typography variant="body" weight="bold">{mode === 'buyer' ? 'Show my seller dashboard' : 'Back to shopping'}</Typography>
              <Typography variant="caption" color={activeTheme.textSecondary}>
                {mode === 'buyer' ? 'Your food & service listings and orders on Home' : 'Browse and buy on Home'}
              </Typography>
            </View>
            <Switch value={mode === 'seller'} onValueChange={toggleMode} />
          </Card>
        )}

        <View style={styles.menuSection}>
          {MENU_ITEMS.map((item, index) => (
            <TouchableOpacity 
              key={item.id} 
              style={[
                styles.menuItem, 
                { borderBottomWidth: index === MENU_ITEMS.length - 1 ? 0 : 1, borderBottomColor: activeTheme.border }
              ]}
              onPress={() => handleMenuItemPress(item)}
            >
              <View style={styles.menuLeft}>
                <item.icon size={20} color={activeTheme.textSecondary} />
                <Typography variant="body" style={{ marginLeft: spacing.md }}>{item.label}</Typography>
              </View>
              {item.right || <ChevronRight size={20} color={activeTheme.border} />}
            </TouchableOpacity>
          ))}
        </View>

        <Button 
          label="Log Out" 
          variant="outline" 
          onPress={handleLogout} 
          style={styles.logoutBtn}
          icon={<LogOut size={18} color={activeTheme.primary} />}
        />
        
        <Typography variant="caption" color={activeTheme.textSecondary} align="center" style={{ marginTop: 24 }}>
          Kuwana v{Constants.expoConfig?.version ?? '1.0.0'}
        </Typography>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    paddingTop: 80,
    paddingBottom: 24,
  },
  avatarImg: { width: 100, height: 100, borderRadius: 50 },
  avatarBox: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 100,
  },
  modeCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  modeInfo: {
    flex: 1,
  },
  menuSection: {
    marginTop: spacing.md,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 4,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoutBtn: {
    marginTop: spacing.xl,
  }
});
