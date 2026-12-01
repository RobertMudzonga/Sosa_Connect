import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Check } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { TextField } from '@/src/components/common/TextField';
import { Panel } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { api } from '@/src/services/api';
import { useAuthStore } from '@/src/store/auth-store';
import { useCartStore } from '@/src/store/cart-store';
import { useMarketCartStore } from '@/src/store/market-cart-store';
import { useFavouritesStore } from '@/src/store/favourites-store';
import { notify } from '@/src/utils/notify';
import { getErrorMessage } from '@/src/utils/format';
import { LEGAL, openWebPage } from '@/src/utils/legal';
import { radius, spacing } from '@/src/theme/spacing';

interface DeletionCheck { canDelete: boolean; blockers: string[] }

/** Delete account (required by Google Play and the App Store) */
export default function DeleteAccountScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { data: check, isLoading, error, refetch } = useQuery({
    queryKey: ['account', 'deletion'],
    queryFn: async () => (await api.get<{ data: DeletionCheck }>('/users/me/deletion')).data.data,
  });

  const remove = async () => {
    setDeleting(true);
    try {
      await api.delete('/users/me', { data: { password } });
      // Clear everything this device holds for the account
      useCartStore.getState().clearCart();
      useMarketCartStore.getState().clear();
      useFavouritesStore.getState().setItems([]);
      useAuthStore.getState().clearAuth();
      notify('Account deleted', 'Your personal information has been erased. Thank you for using Kuwana.');
      router.replace('/(auth)/login');
    } catch (err) {
      notify('Could not delete your account', getErrorMessage(err));
      refetch();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: 'Delete account' }} />

      <Panel title="What happens">
        <Typography variant="bodySm" color={t.textSecondary}>
          Your name, email, phone number, saved addresses, favourites and devices are erased, and you’re signed out everywhere.
          You won’t be able to sign in again with this account.
        </Typography>
        <Typography variant="bodySm" color={t.textSecondary}>
          Order and payment records are kept without your name, because tax law requires it.{' '}
          <Typography variant="bodySm" weight="semibold" color={t.accent} onPress={() => openWebPage(LEGAL.privacy)}>Privacy Policy</Typography>
        </Typography>
      </Panel>

      {isLoading ? (
        <ActivityIndicator color={t.accent} />
      ) : error ? (
        <Typography variant="bodySm" color={t.error}>{getErrorMessage(error)}</Typography>
      ) : !check?.canDelete ? (
        <Panel title="Settle these first">
          {check?.blockers.map((b) => (
            <View key={b} style={styles.blocker}>
              <AlertTriangle size={16} color={t.warning} />
              <Typography variant="bodySm" style={styles.flex}>{b}</Typography>
            </View>
          ))}
          <Button label="Check again" variant="outline" onPress={() => refetch()} />
        </Panel>
      ) : (
        <Panel title="Confirm">
          <TextField label="Your password" secureTextEntry value={password} onChangeText={setPassword} autoComplete="current-password" />
          <Pressable
            onPress={() => setUnderstood((v) => !v)}
            style={styles.consent}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: understood }}
          >
            <View style={[styles.box, { borderColor: understood ? t.error : t.border, backgroundColor: understood ? t.error : 'transparent' }]}>
              {understood && <Check size={14} color="#fff" strokeWidth={3} />}
            </View>
            <Typography variant="bodySm" style={styles.flex}>I understand this permanently deletes my account and can’t be undone.</Typography>
          </Pressable>
          <Button label="Delete my account" variant="danger" loading={deleting} disabled={!password || !understood} onPress={remove} />
        </Panel>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  blocker: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', paddingVertical: 4 },
  consent: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginVertical: spacing.sm },
  box: { width: 22, height: 22, borderRadius: radius.sm, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
});
