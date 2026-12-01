import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, CircleUser, LogOut, ShoppingBag, ShieldCheck } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useAuthStore } from '@/src/store/auth-store';
import { signOut } from '@/src/utils/sign-out';
import { radius, spacing } from '@/src/theme/spacing';

/** Header button: who's signed in, quick links, and sign out (for screens outside the shop tabs) */
export function AccountMenu() {
  const t = useMarketTheme();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [open, setOpen] = useState(false);
  const go = (route: string) => { setOpen(false); router.push(route as never); };
  const items = [
    { label: 'Notifications', icon: Bell, onPress: () => go('/notifications') },
    { label: 'Privacy & security', icon: ShieldCheck, onPress: () => go('/security') },
    { label: 'Open the shop', icon: ShoppingBag, onPress: () => go('/(tabs)') },
  ];
  return (
    <>
      <TouchableOpacity onPress={() => setOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Account menu" style={styles.btn}>
        <CircleUser size={24} color={t.accent} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={[styles.sheet, { backgroundColor: t.surface }]}>
            <Typography variant="body" weight="bold" numberOfLines={1}>{user?.fullName || user?.email || 'Your account'}</Typography>
            {!!user?.email && <Typography variant="caption" color={t.textSecondary}>{user.email}</Typography>}
            {items.map((i) => (
              <TouchableOpacity key={i.label} onPress={i.onPress} style={[styles.item, { borderColor: t.border }]} accessibilityRole="button">
                <i.icon size={20} color={t.text} />
                <Typography variant="body">{i.label}</Typography>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              onPress={async () => { setOpen(false); await signOut(); router.replace('/(auth)/login'); }}
              style={[styles.item, { borderColor: t.border }]}
              accessibilityRole="button"
            >
              <LogOut size={20} color={t.error} />
              <Typography variant="body" color={t.error} weight="semibold">Sign out</Typography>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  btn: { paddingHorizontal: spacing.sm },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.4)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, paddingBottom: spacing.xxl, gap: 2, width: '100%', maxWidth: 560, alignSelf: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
