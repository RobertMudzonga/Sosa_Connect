import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { useMarketTheme } from './useMarketTheme';
import { useSavedProductIds, useToggleSavedProduct } from '../../hooks/useBuyer';
import { useAuthStore } from '../../store/auth-store';

/** Heart to save a catalog product to Favourites; signed-out shoppers are sent to log in */
export function SaveProductButton({ productId, size = 20 }: { productId: string; size?: number }) {
  const t = useMarketTheme();
  const router = useRouter();
  const signedIn = useAuthStore((s) => !!s.token);
  const { data: ids } = useSavedProductIds();
  const toggle = useToggleSavedProduct();
  const saved = !!ids?.includes(productId);
  return (
    <TouchableOpacity
      onPress={() => (signedIn ? toggle.mutate({ productId, saved }) : router.push('/(auth)/login'))}
      style={[styles.btn, { backgroundColor: t.surface, borderColor: t.border }]}
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={saved ? 'Remove from favourites' : 'Save to favourites'}
      hitSlop={8}
    >
      <Heart size={size} color={saved ? t.error : t.ink} fill={saved ? t.error : 'transparent'} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
