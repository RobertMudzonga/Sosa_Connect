import { shadowXs } from '../../theme/colors';
import React from 'react';
import { View, StyleSheet, TouchableOpacity, TextInput, TextInputProps, ViewStyle } from 'react-native';
import { Typography } from '../common/Typography';
import { radius, spacing } from '../../theme/spacing';
import { useMarketTheme } from '../marketplace/useMarketTheme';

/** Bordered card used across the seller portal */
export function Panel({ title, right, children, style }: { title?: string; right?: React.ReactNode; children: React.ReactNode; style?: ViewStyle }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.panel, shadowXs, { backgroundColor: t.surface, borderColor: t.border }, style]}>
      {(title || right) && (
        <View style={styles.panelHeader}>
          {!!title && <Typography variant="body" weight="bold" style={styles.flex}>{title}</Typography>}
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

export function StatTile({ label, value, hint, tone, onPress }: { label: string; value: string | number; hint?: string; tone?: 'warn' | 'bad' | 'good'; onPress?: () => void }) {
  const t = useMarketTheme();
  const color = tone === 'bad' ? t.error : tone === 'warn' ? t.warning : tone === 'good' ? t.success : t.text;
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper onPress={onPress} style={[styles.tile, shadowXs, { backgroundColor: t.surface, borderColor: t.border }]} accessibilityRole={onPress ? 'button' : undefined}>
      <Typography variant="caption" color={t.textSecondary}>{label}</Typography>
      <Typography variant="h3" weight="bold" color={color}>{value}</Typography>
      {!!hint && <Typography variant="caption" color={t.textSecondary}>{hint}</Typography>}
    </Wrapper>
  );
}

export function Pill({ label, tone }: { label: string; tone?: 'good' | 'warn' | 'bad' | 'info' }) {
  const t = useMarketTheme();
  const color = tone === 'good' ? t.success : tone === 'warn' ? t.warning : tone === 'bad' ? t.error : tone === 'info' ? t.accent : t.textSecondary;
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <Typography variant="caption" weight="bold" color={color}>{label}</Typography>
    </View>
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  const t = useMarketTheme();
  return (
    <View style={styles.field}>
      <Typography variant="bodySm" weight="semibold">{label}</Typography>
      <TextInput
        placeholderTextColor={t.textSecondary}
        {...props}
        style={[styles.input, { backgroundColor: t.surfaceVariant, color: t.text }, props.style]}
        accessibilityLabel={label}
      />
      {!!hint && <Typography variant="caption" color={t.textSecondary}>{hint}</Typography>}
    </View>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.tabs, { backgroundColor: t.surfaceVariant }]} accessibilityRole="tablist">
      {options.map((o) => (
        <TouchableOpacity
          key={o.value}
          onPress={() => onChange(o.value)}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === o.value }}
          style={[styles.tab, value === o.value && { backgroundColor: t.primary }]}
        >
          <Typography variant="caption" weight="bold" style={{ color: value === o.value ? '#fff' : t.textSecondary }} numberOfLines={1}>{o.label}</Typography>
        </TouchableOpacity>
      ))}
    </View>
  );
}

/** Parse a money/number field; undefined when blank or invalid */
export const parseAmount = (s: string) => {
  const n = Number(s.replace(/[^0-9.]/g, ''));
  return s.trim() !== '' && Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined;
};

export const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Performance metric card with trend indicator */
export function MetricCard({
  label,
  value,
  unit = '',
  trend,
  color = 'accent',
}: {
  label: string;
  value: string | number;
  unit?: string;
  trend?: 'up' | 'down' | 'stable';
  color?: 'accent' | 'success' | 'warning' | 'error';
}) {
  const t = useMarketTheme();
  const colorMap = { accent: t.accent, success: t.success, warning: t.warning, error: t.error };
  const textColor = colorMap[color];

  return (
    <View style={[styles.metricCard, shadowXs, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Typography variant="caption" color={t.textSecondary}>{label}</Typography>
      <View style={styles.metricValue}>
        <Typography variant="h2" weight="bold" color={textColor}>
          {value}{unit}
        </Typography>
        {trend && (
          <Typography variant="caption" color={trend === 'up' ? t.success : trend === 'down' ? t.error : t.textSecondary}>
            {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'}
          </Typography>
        )}
      </View>
    </View>
  );
}

/** Simple sparkline for quick trend visualization */
export function Sparkline({ data, color = 'accent' }: { data: number[]; color?: 'accent' | 'success' | 'warning' | 'error' }) {
  if (data.length < 2) return null;

  const t = useMarketTheme();
  const colorMap = { accent: t.accent, success: t.success, warning: t.warning, error: t.error };
  const lineColor = colorMap[color];

  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const height = 30;
  const width = 100;
  const points = data.map((v, i) => ({
    x: (i / (data.length - 1)) * width,
    y: height - ((v - min) / range) * height,
  }));

  const pathData = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  return (
    <View style={{ width: 100, height: 30, justifyContent: 'center', alignItems: 'center' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: '100%' }}>
        <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={lineColor} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        {/* Fallback for native: just show a colored dot */}
      </svg>
    </View>
  );
}

/** Urgency action card for top of merchant home */
export function UrgencyCard({ title, value, action, tone, onPress }: { title: string; value: string | number; action: string; tone: 'warn' | 'bad' | 'good'; onPress: () => void }) {
  const t = useMarketTheme();
  const bgColor = tone === 'bad' ? t.error : tone === 'warn' ? t.warning : t.success;
  const bgColorLight = tone === 'bad' ? '#fee2e2' : tone === 'warn' ? '#fef3c7' : '#dcfce7';

  return (
    <TouchableOpacity onPress={onPress} style={[styles.urgencyCard, { backgroundColor: bgColorLight, borderColor: bgColor }]} activeOpacity={0.7}>
      <View style={styles.urgencyContent}>
        <Typography variant="caption" color={t.textSecondary}>{title}</Typography>
        <Typography variant="h1" weight="bold" color={bgColor}>{value}</Typography>
      </View>
      <View style={[styles.urgencyAction, { backgroundColor: bgColor }]}>
        <Typography variant="bodySm" weight="bold" color="#fff">{action}</Typography>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  panel: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tile: { flex: 1, minWidth: 140, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, gap: 2 },
  pill: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 8, paddingVertical: 1, alignSelf: 'flex-start', maxWidth: '100%', flexShrink: 1 },
  field: { gap: 6 },
  input: { borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 11, fontSize: 15 },
  tabs: { flexDirection: 'row', padding: 3, borderRadius: radius.md, gap: 3 },
  tab: { flex: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: radius.sm, alignItems: 'center' },
  metricCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  metricValue: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  urgencyCard: { borderWidth: 2, borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  urgencyContent: { flex: 1, gap: 2 },
  urgencyAction: { paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.md, whiteSpace: 'nowrap' },
});
