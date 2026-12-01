import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Switch, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { CheckCircle2, ChevronRight, LogOut, MapPin, Star, AlertTriangle } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Field, parseAmount } from '@/src/components/merchant/ui';
import { CoordinateField } from '@/src/components/map/CoordinateField';
import { MapPoint } from '@/src/components/map/mapHtml';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { WorkspacePage } from '@/src/components/workspace/WorkspaceChrome';
import { useMyProvider } from '@/src/hooks/useProviders';
import { useProviderSummary, useWorkspaceAction } from '@/src/hooks/useWorkspace';
import { useAuthStore } from '@/src/store/auth-store';
import { useCartStore } from '@/src/store/cart-store';
import { useFavouritesStore } from '@/src/store/favourites-store';
import { unregisterFromPush } from '@/src/services/notifications';
import { api } from '@/src/services/api';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

const intOrUndef = (s: string) => (s.trim() === '' ? undefined : Number.isFinite(Number(s)) ? Math.round(Number(s)) : NaN);

function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useMarketTheme();
  return (
    <View style={styles.toggle}>
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="semibold">{label}</Typography>
        {!!hint && <Typography variant="caption" color={t.textSecondary}>{hint}</Typography>}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

/** Provider profile: business details, location pin, hours and how buyers can get their order */
export default function ProviderProfileScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const { data: provider, isLoading, error, refetch } = useMyProvider();
  const { data: summary } = useProviderSummary();
  const save = useWorkspaceAction((dto: Record<string, unknown>) => api.patch('/providers/me', dto));

  const [businessName, setBusinessName] = useState('');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState<MapPoint | null>(null);
  const [openingHours, setOpeningHours] = useState('');
  const [offersDelivery, setOffersDelivery] = useState(true);
  const [offersCollection, setOffersCollection] = useState(true);
  const [deliveryFee, setDeliveryFee] = useState('');
  const [minOrder, setMinOrder] = useState('');
  const [radiusKm, setRadiusKm] = useState('');
  const [prep, setPrep] = useState('');

  useEffect(() => {
    if (!provider) return;
    setBusinessName(provider.businessName ?? '');
    setDescription(provider.description ?? '');
    setPhone(provider.phone ?? '');
    setCity(provider.city ?? '');
    setAddress(provider.address ?? '');
    setPin(provider.lat != null && provider.lng != null ? { lat: provider.lat, lng: provider.lng } : null);
    setOpeningHours(provider.openingHours ?? '');
    setOffersDelivery(provider.offersDelivery !== false);
    setOffersCollection(provider.offersCollection !== false);
    setDeliveryFee(provider.deliveryFee?.toString() ?? '');
    setMinOrder(provider.minOrder?.toString() ?? '');
    setRadiusKm(provider.deliveryRadiusKm?.toString() ?? '');
    setPrep(provider.estimatedPrepMinutes?.toString() ?? '');
  }, [provider]);

  if (isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  if (!provider) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <Typography color={t.textSecondary} align="center">{getErrorMessage(error, 'No business found for this account.')}</Typography>
        <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
      </View>
    );
  }

  const handleSave = async () => {
    const numbers = { deliveryFee: parseAmount(deliveryFee), minOrder: parseAmount(minOrder), deliveryRadiusKm: parseAmount(radiusKm), estimatedPrepMinutes: intOrUndef(prep) };
    if (Number.isNaN(numbers.estimatedPrepMinutes as number)) return notify('Check the prep time', 'Enter the usual minutes, e.g. 20.');
    if ((deliveryFee.trim() && numbers.deliveryFee === undefined) || (minOrder.trim() && numbers.minOrder === undefined) || (radiusKm.trim() && numbers.deliveryRadiusKm === undefined)) {
      return notify('Check your numbers', 'Fees, minimum order and radius must be numbers, e.g. 2.50.');
    }
    if (!offersDelivery && !offersCollection) return notify('Choose at least one', 'Offer delivery, collection, or both.');
    if (businessName.trim().length < 2) return notify('Business name', 'Enter your business name.');
    if (phone.trim() && !/^\+?[0-9]{7,15}$/.test(phone.replace(/\s/g, ''))) return notify('Check the phone number', 'Use digits only, e.g. +263771234567.');
    try {
      await save.mutateAsync({
        businessName: businessName.trim(),
        description: description.trim() || undefined,
        phone: phone.replace(/\s/g, '') || undefined,
        city: city.trim() || undefined,
        address: address.trim() || undefined,
        ...(pin ? { lat: pin.lat, lng: pin.lng } : {}),
        openingHours: openingHours.trim() || undefined,
        offersDelivery, offersCollection,
        ...Object.fromEntries(Object.entries(numbers).filter(([, v]) => v !== undefined)),
      });
      notify('Saved', 'Your profile is up to date.');
    } catch (e) {
      notify('Not saved', getErrorMessage(e, 'Check your connection and try again; nothing was changed.'));
    }
  };

  const signOut = async () => {
    await unregisterFromPush();
    const { refreshToken } = useAuthStore.getState();
    if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => undefined);
    useCartStore.getState().clearCart();
    useFavouritesStore.getState().setItems([]);
    useAuthStore.getState().clearAuth();
    router.replace('/(auth)/login');
  };

  const radiusNum = parseAmount(radiusKm);
  const readiness = [
    { ok: !!pin, text: pin ? 'Map pin set: buyers searching nearby can find you.' : 'No map pin yet: you won’t show up in “near me” searches until you set one.' },
    { ok: !offersDelivery || !!radiusNum, text: !offersDelivery ? 'Collection only: buyers anywhere can find you, and come to you.' : radiusNum ? `You deliver up to ${radiusNum} km from your pin.` : 'Set a delivery radius so buyers too far away aren’t offered delivery.' },
    { ok: !!summary?.provider.isOpen, text: summary?.provider.isOpen ? 'Open for orders.' : 'Closed: switch to open on Home when you’re ready.' },
  ];

  return (
    <WorkspacePage>
      <Typography variant="h3" weight="bold">Profile</Typography>

      <Panel title="Can buyers find you?">
        {readiness.map((r) => (
          <View key={r.text} style={styles.ready}>
            {r.ok ? <CheckCircle2 size={18} color={t.success} /> : <AlertTriangle size={18} color={t.warning} />}
            <Typography variant="bodySm" style={styles.flex}>{r.text}</Typography>
          </View>
        ))}
      </Panel>

      <Panel title="Business">
        <Field label="Business name" value={businessName} onChangeText={setBusinessName} />
        <Field label="What you offer" value={description} onChangeText={setDescription} multiline placeholder="e.g. Home-cooked sadza and stews, delivered hot" style={styles.multi} />
        <Field label="Phone for customers" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+263771234567" />
      </Panel>

      <Panel title="Location" right={<MapPin size={18} color={t.accent} />}>
        <CoordinateField label="Map pin" value={pin} onChange={setPin} hint="Drag the pin to your door or counter. This is how buyers nearby find you, and where drivers collect." />
        <Field label="Town" value={city} onChangeText={setCity} placeholder="e.g. Harare" />
        <Field label="Address" value={address} onChangeText={setAddress} hint="Shown to customers who collect" />
      </Panel>

      <Panel title="Hours & orders">
        <Field label="Opening hours" value={openingHours} onChangeText={setOpeningHours} placeholder="e.g. Mon–Sat 08:00–20:00, Sun closed" />
        <Field label="Usual prep time (minutes)" value={prep} onChangeText={setPrep} keyboardType="number-pad" placeholder="20" />
        <Toggle label="Delivery" hint="A Kuwana driver, or your own rider, takes it to the customer" value={offersDelivery} onChange={setOffersDelivery} />
        <Toggle label="Collection" hint="The customer comes to you" value={offersCollection} onChange={setOffersCollection} />
        {offersDelivery && (
          <>
            <View style={styles.two}>
              <View style={styles.flex}><Field label="Delivery fee ($)" value={deliveryFee} onChangeText={setDeliveryFee} keyboardType="decimal-pad" placeholder="2.00" /></View>
              <View style={styles.flex}><Field label="Delivers up to (km)" value={radiusKm} onChangeText={setRadiusKm} keyboardType="decimal-pad" placeholder="8" /></View>
            </View>
          </>
        )}
        <Field label="Minimum order ($)" value={minOrder} onChangeText={setMinOrder} keyboardType="decimal-pad" placeholder="0" />
      </Panel>

      <Button label="Save profile" size="lg" loading={save.isPending} onPress={handleSave} />

      <TouchableOpacity onPress={() => router.push('/seller/reviews' as never)} style={[styles.link, { backgroundColor: t.surface, borderColor: t.border }]} accessibilityRole="link">
        <Star size={18} color={t.star} />
        <Typography variant="bodySm" weight="semibold" style={styles.flex}>Reviews ({provider.reviewCount ?? 0})</Typography>
        <ChevronRight size={18} color={t.textSecondary} />
      </TouchableOpacity>
      <TouchableOpacity onPress={signOut} style={[styles.link, { backgroundColor: t.surface, borderColor: t.border }]} accessibilityRole="button">
        <LogOut size={18} color={t.error} />
        <Typography variant="bodySm" weight="semibold" color={t.error} style={styles.flex}>Sign out</Typography>
      </TouchableOpacity>
    </WorkspacePage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  ready: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  two: { flexDirection: 'row', gap: spacing.sm },
  multi: { minHeight: 72, textAlignVertical: 'top' },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, minHeight: 52 },
});
