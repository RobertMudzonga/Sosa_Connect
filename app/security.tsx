import React, { useState } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, ExternalLink, FileText, Shield, Trash2 } from 'lucide-react-native';
import { LEGAL, openWebPage } from '@/src/utils/legal';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { TextField } from '@/src/components/common/TextField';
import { theme } from '@/src/theme/colors';
import { spacing } from '@/src/theme/spacing';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { api } from '@/src/services/api';
import { notify } from '@/src/utils/notify';
import { getErrorMessage } from '@/src/utils/format';
import { getPasswordProblem, PASSWORD_HINT } from '@/src/utils/password';

export default function SecurityScreen() {
  const colorScheme = useColorScheme() ?? 'dark';
  const activeTheme = theme[colorScheme];
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const Row = ({ icon: Icon, label, onPress, danger, external }: { icon: typeof Shield; label: string; onPress: () => void; danger?: boolean; external?: boolean }) => (
    <TouchableOpacity onPress={onPress} style={[styles.row, { borderBottomColor: activeTheme.border }]} accessibilityRole="button">
      <View style={styles.rowLeft}>
        <Icon size={20} color={danger ? activeTheme.error : activeTheme.textSecondary} />
        <Typography variant="body" color={danger ? activeTheme.error : undefined}>{label}</Typography>
      </View>
      {external ? <ExternalLink size={18} color={activeTheme.textSecondary} /> : <ChevronRight size={20} color={activeTheme.border} />}
    </TouchableOpacity>
  );

  const handleChange = async () => {
    const passwordProblem = getPasswordProblem(newPassword);
    if (passwordProblem) {
      notify('Choose a stronger password', passwordProblem);
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('Passwords do not match', 'Please re-enter your new password.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Password changed', 'Your password has been updated.');
    } catch (error) {
      notify('Could not change password', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: activeTheme.background }} contentContainerStyle={styles.scroll}>
      <Typography variant="h3" weight="bold" style={{ marginBottom: spacing.md }}>Change password</Typography>
      <TextField label="Current password" secureTextEntry value={currentPassword} onChangeText={setCurrentPassword} />
      <TextField label="New password" secureTextEntry value={newPassword} onChangeText={setNewPassword} hint={PASSWORD_HINT} />
      <TextField label="Confirm new password" secureTextEntry value={confirmPassword} onChangeText={setConfirmPassword} />
      <Button label="Update password" variant="primary" loading={saving} disabled={!currentPassword || !newPassword} onPress={handleChange} />

      <Typography variant="h3" weight="bold" style={styles.section}>Your data</Typography>
      <Row icon={Shield} label="Privacy Policy" external onPress={() => openWebPage(LEGAL.privacy)} />
      <Row icon={FileText} label="Terms of Use" external onPress={() => openWebPage(LEGAL.terms)} />
      <Row icon={Trash2} label="Delete account" danger onPress={() => router.push('/delete-account')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  section: { marginTop: spacing.xl, marginBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
