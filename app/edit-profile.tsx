import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Camera } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { TextField } from '@/src/components/common/TextField';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useAuthStore, UserProfile } from '@/src/store/auth-store';
import { api } from '@/src/services/api';
import { pickImage, uploadImage } from '@/src/services/uploads';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

/** Change your name and photo. Email is your sign-in; the phone number changes through verification. */
export default function EditProfileScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const choosePhoto = async () => {
    const uri = await pickImage('library');
    if (!uri) return;
    setUploading(true);
    try {
      setAvatarUrl(await uploadImage(uri));
    } catch (e) {
      notify('Photo not uploaded', getErrorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (fullName.trim().length < 2) {
      notify('Enter your name', 'At least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await api.put('/users/me', { fullName: fullName.trim(), avatarUrl });
      const { data } = await api.get<{ data: UserProfile }>('/auth/me');
      setUser(data.data);
      router.back();
    } catch (e) {
      notify('Not saved', getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const changed = fullName.trim() !== (user?.fullName ?? '') || avatarUrl !== (user?.avatarUrl ?? null);

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.center}>
        <TouchableOpacity onPress={choosePhoto} accessibilityRole="button" accessibilityLabel="Change profile photo" style={[styles.avatar, { backgroundColor: t.surfaceVariant }]}>
          {uploading ? <ActivityIndicator color={t.accent} />
            : avatarUrl ? <Image source={{ uri: avatarUrl }} style={styles.avatarImg} contentFit="cover" />
            : <Typography variant="h1" weight="bold" color={t.accent}>{fullName.trim().charAt(0).toUpperCase() || '?'}</Typography>}
          <View style={[styles.camera, { backgroundColor: t.ink, borderColor: t.surface }]}><Camera size={14} color="#fff" /></View>
        </TouchableOpacity>
        {avatarUrl && !uploading && (
          <Button label="Remove photo" size="sm" variant="ghost" onPress={() => setAvatarUrl(null)} />
        )}
      </View>

      <TextField label="Full name" value={fullName} onChangeText={setFullName} autoComplete="name" />

      <View style={[styles.readonly, { borderColor: t.border, backgroundColor: t.surface }]}>
        <Typography variant="caption" color={t.textSecondary}>Email (used to sign in)</Typography>
        <Typography variant="body">{user?.email}</Typography>
      </View>
      <TouchableOpacity onPress={() => router.push('/verify-phone')} style={[styles.readonly, { borderColor: t.border, backgroundColor: t.surface }]} accessibilityRole="button">
        <Typography variant="caption" color={t.textSecondary}>Mobile number</Typography>
        <Typography variant="body">{user?.phone ?? 'Add a number'}</Typography>
        <Typography variant="caption" color={t.accent}>{user?.phone ? 'Change (we’ll text you a code)' : 'Add and verify'}</Typography>
      </TouchableOpacity>

      <Button label="Save" size="lg" loading={saving} disabled={!changed || uploading} onPress={save} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  center: { alignItems: 'center', gap: spacing.xs },
  avatar: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 104, height: 104, borderRadius: 52 },
  camera: { position: 'absolute', right: 2, bottom: 2, width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  readonly: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: 2 },
});
