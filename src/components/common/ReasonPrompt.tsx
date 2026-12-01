import React, { useEffect, useState } from 'react';
import { Modal, View, StyleSheet, TextInput, Pressable } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useReasonPrompt } from '@/src/store/reason-prompt';
import { radius, spacing } from '@/src/theme/spacing';

const QUICK = ['Buyer asked', 'Store asked', 'Fraud check', 'Policy update', 'Fixing a mistake'];

/** Confirmation with a required reason; mounted once at the root */
export function ReasonPrompt() {
  const t = useMarketTheme();
  const { open, effect, title, answer } = useReasonPrompt();
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);
  const ok = reason.trim().length >= 5;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => answer(null)}>
      <Pressable style={styles.backdrop} onPress={() => answer(null)} accessibilityLabel="Cancel">
        <Pressable style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]} onPress={() => {}}>
          <View style={styles.row}>
            <AlertTriangle size={20} color={t.warning} />
            <Typography variant="h3" weight="bold">{title}</Typography>
          </View>
          <View style={[styles.effect, { backgroundColor: t.surfaceVariant }]}>
            <Typography variant="caption" color={t.textSecondary} weight="semibold">WHAT HAPPENS</Typography>
            <Typography variant="bodySm">{effect}</Typography>
          </View>
          <Typography variant="bodySm" weight="semibold">Reason (kept in the audit log)</Typography>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="e.g. Buyer phoned to cancel, ticket 4412"
            placeholderTextColor={t.textSecondary}
            multiline
            maxLength={300}
            autoFocus
            style={[styles.input, { color: t.text, borderColor: t.border }]}
          />
          <View style={[styles.row, styles.wrap]}>
            {QUICK.map((q) => (
              <Pressable key={q} onPress={() => setReason((r) => (r ? `${r}; ${q}` : q))} style={[styles.chip, { borderColor: t.border }]}>
                <Typography variant="caption">{q}</Typography>
              </Pressable>
            ))}
          </View>
          <View style={[styles.row, styles.end]}>
            <Button label="Back" variant="ghost" size="sm" onPress={() => answer(null)} />
            <Button label="Confirm" size="sm" disabled={!ok} onPress={() => answer(reason.trim())} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  card: { width: '100%', maxWidth: 480, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  wrap: { flexWrap: 'wrap', gap: spacing.xs },
  end: { justifyContent: 'flex-end' },
  effect: { borderRadius: radius.md, padding: spacing.md, gap: 4 },
  input: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, minHeight: 72, textAlignVertical: 'top' },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
});
