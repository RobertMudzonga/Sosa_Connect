import React from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Modal, Pressable, TextInput, ActivityIndicator, useWindowDimensions, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, ExternalLink, Search, X } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useConsoleStore } from '@/src/store/console-store';
import { useHealth } from '@/src/hooks/useConsole';
import { getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

/** Shared building blocks for the admin console. Low-bandwidth friendly: no images, server-side paging. */

export const WIDE = 1000;
export const useWide = () => useWindowDimensions().width >= WIDE;

/** Money in the console's display currency. USD is the reporting base; ZiG uses the live rate. */
export function useMoney() {
  const currency = useConsoleStore((s) => s.currency);
  const rate = useHealth().data?.rate?.zwgPerUsd ?? null;
  const fmt = (v: number, cur: 'USD' | 'ZWG') =>
    cur === 'USD'
      ? `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : `ZiG ${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  /** amountUsd in the chosen currency; `native` adds what the buyer actually paid when it differs */
  return (amountUsd: number, native?: { currency: string; amount: number }) => {
    const main = currency === 'ZWG' && rate ? fmt(amountUsd * rate, 'ZWG') : fmt(amountUsd, 'USD');
    if (native && native.currency === 'ZWG' && currency === 'USD') return `${main} · paid ${fmt(native.amount, 'ZWG')}`;
    if (native && native.currency === 'USD' && currency === 'ZWG') return `${main} · paid ${fmt(native.amount, 'USD')}`;
    return main;
  };
}

/** Compact "12 min" / "3 h" / "2 d" */
export const ago = (minutes: number) => (minutes < 60 ? `${minutes} min` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes / 1440)} d`);
export const label = (s: string | null | undefined) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replace(/_/g, ' ') : '');

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  const t = useMarketTheme();
  return (
    <View style={styles.pageHeader}>
      <View style={styles.flex}>
        <Typography variant="h2" weight="bold">{title}</Typography>
        {!!subtitle && <Typography variant="bodySm" color={t.textSecondary}>{subtitle}</Typography>}
      </View>
      {right}
    </View>
  );
}

/** Page body with consistent padding; scrolls */
export function Page({ children, refreshControl }: { children: React.ReactNode; refreshControl?: React.ReactElement }) {
  const t = useMarketTheme();
  const wide = useWide();
  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={[styles.page, wide && styles.pageWide]} refreshControl={refreshControl as never} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

/** Horizontal chips; scrolls sideways on phones */
export function Chips<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void }) {
  const t = useMarketTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <TouchableOpacity key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={[styles.chip, { borderColor: on ? t.primary : t.border, backgroundColor: on ? t.primary : t.surface }]}>
            <Typography variant="caption" weight="bold" color={on ? '#fff' : t.text}>
              {o.label}{o.count !== undefined ? ` · ${o.count}` : ''}
            </Typography>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export function SearchBox({ value, onChangeText, placeholder, style }: { value: string; onChangeText: (s: string) => void; placeholder: string; style?: ViewStyle }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.search, { backgroundColor: t.surface, borderColor: t.border }, style]}>
      <Search size={16} color={t.textSecondary} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={t.textSecondary} style={[styles.searchInput, { color: t.text }]} accessibilityLabel={placeholder} autoCapitalize="none" />
      {!!value && <TouchableOpacity onPress={() => onChangeText('')} accessibilityLabel="Clear"><X size={16} color={t.textSecondary} /></TouchableOpacity>}
    </View>
  );
}

export interface Column<T> {
  key: string;
  label: string;
  /** Relative width on wide screens */
  flex?: number;
  align?: 'left' | 'right';
  render: (row: T) => React.ReactNode;
  /** Hidden in the phone card layout */
  wideOnly?: boolean;
}

/** A table on wide screens, stacked cards on phones. Pass `loading`/`error` for clear states. */
export function DataTable<T>({ columns, rows, rowKey, onRowPress, loading, error, empty = 'Nothing here.' }: {
  columns: Column<T>[]; rows: T[] | undefined; rowKey: (r: T) => string; onRowPress?: (r: T) => void; loading?: boolean; error?: unknown; empty?: string;
}) {
  const t = useMarketTheme();
  const wide = useWide();
  const cell = (c: Column<T>, r: T) => {
    const v = c.render(r);
    return typeof v === 'string' || typeof v === 'number' ? <Typography variant="bodySm" numberOfLines={2} align={c.align === 'right' ? 'right' : undefined}>{v}</Typography> : v;
  };
  const Row = onRowPress ? TouchableOpacity : View;

  return (
    <View style={[styles.table, { borderColor: t.border, backgroundColor: t.surface }]}>
      {wide && (
        <View style={[styles.tr, styles.th, { borderColor: t.border, backgroundColor: t.surfaceVariant }]}>
          {columns.map((c) => (
            <View key={c.key} style={{ flex: c.flex ?? 1 }}>
              <Typography variant="caption" weight="bold" color={t.textSecondary} align={c.align === 'right' ? 'right' : undefined}>{c.label.toUpperCase()}</Typography>
            </View>
          ))}
        </View>
      )}
      {loading && !rows ? (
        <View style={styles.state}><ActivityIndicator color={t.accent} /></View>
      ) : error && !rows ? (
        <View style={styles.state}><Typography variant="bodySm" color={t.error}>{getErrorMessage(error, 'Could not load. Pull to retry.')}</Typography></View>
      ) : !rows?.length ? (
        <View style={styles.state}><Typography variant="bodySm" color={t.textSecondary}>{empty}</Typography></View>
      ) : (
        rows.map((r) => (
          <Row key={rowKey(r)} onPress={onRowPress ? () => onRowPress(r) : undefined} style={[wide ? styles.tr : styles.card, { borderColor: t.border }]} accessibilityRole={onRowPress ? 'button' : undefined}>
            {wide
              ? columns.map((c) => <View key={c.key} style={{ flex: c.flex ?? 1 }}>{cell(c, r)}</View>)
              : columns.filter((c) => !c.wideOnly).map((c, i) => (
                  <View key={c.key} style={i === 0 ? undefined : styles.cardLine}>
                    {i > 0 && <Typography variant="caption" color={t.textSecondary} style={styles.cardLabel}>{c.label}</Typography>}
                    <View style={styles.flex}>{cell(c, r)}</View>
                  </View>
                ))}
          </Row>
        ))
      )}
    </View>
  );
}

export function Pager({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (p: number) => void }) {
  const t = useMarketTheme();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return total ? <Typography variant="caption" color={t.textSecondary}>{total} result{total === 1 ? '' : 's'}</Typography> : null;
  return (
    <View style={styles.pager}>
      <Typography variant="caption" color={t.textSecondary}>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}</Typography>
      <TouchableOpacity disabled={page <= 1} onPress={() => onChange(page - 1)} style={[styles.pageBtn, { borderColor: t.border, opacity: page <= 1 ? 0.4 : 1 }]} accessibilityLabel="Previous page"><ChevronLeft size={16} color={t.text} /></TouchableOpacity>
      <TouchableOpacity disabled={page >= pages} onPress={() => onChange(page + 1)} style={[styles.pageBtn, { borderColor: t.border, opacity: page >= pages ? 0.4 : 1 }]} accessibilityLabel="Next page"><ChevronRight size={16} color={t.text} /></TouchableOpacity>
    </View>
  );
}

/** Right-hand drawer on wide screens; full screen on phones */
export function SlideOver({ open, onClose, title, children, width = 560 }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; width?: number }) {
  const t = useMarketTheme();
  const wide = useWide();
  return (
    <Modal visible={open} transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose}>
      <View style={styles.overlay}>
        {wide && <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Close" />}
        <View style={[styles.drawer, { backgroundColor: t.background, borderColor: t.border }, wide ? { width } : styles.fill]}>
          <View style={[styles.drawerHead, { borderColor: t.border, backgroundColor: t.surface }]}>
            <Typography variant="h3" weight="bold" style={styles.flex} numberOfLines={1}>{title}</Typography>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close" style={styles.iconBtn}><X size={20} color={t.text} /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.drawerBody}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Links to the detailed tools that already exist for this area */
export function ToolLinks({ tools }: { tools: { label: string; hint: string; route: string }[] }) {
  const t = useMarketTheme();
  const router = useRouter();
  return (
    <View style={styles.tools}>
      {tools.map((tool) => (
        <TouchableOpacity key={tool.route} onPress={() => router.push(tool.route as never)} style={[styles.tool, { borderColor: t.border, backgroundColor: t.surface }]} accessibilityRole="link">
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold">{tool.label}</Typography>
            <Typography variant="caption" color={t.textSecondary}>{tool.hint}</Typography>
          </View>
          <ExternalLink size={14} color={t.accent} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

/** Two columns on wide screens, stacked on phones */
export function Split({ children, ratio = [1, 1] }: { children: [React.ReactNode, React.ReactNode]; ratio?: [number, number] }) {
  const wide = useWide();
  return (
    <View style={[styles.split, wide && styles.splitWide]}>
      <View style={wide ? { flex: ratio[0], minWidth: 0 } : undefined}>{children[0]}</View>
      <View style={wide ? { flex: ratio[1], minWidth: 0 } : undefined}>{children[1]}</View>
    </View>
  );
}

export function KeyValue({ k, v }: { k: string; v: React.ReactNode }) {
  const t = useMarketTheme();
  return (
    <View style={styles.kv}>
      <Typography variant="caption" color={t.textSecondary} style={styles.kvKey}>{k}</Typography>
      <View style={styles.flex}>{typeof v === 'string' || typeof v === 'number' ? <Typography variant="bodySm">{v}</Typography> : v}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fill: { width: '100%' },
  page: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  pageWide: { padding: spacing.lg },
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  chips: { gap: spacing.xs, paddingVertical: 2 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.sm, height: 40 },
  searchInput: { flex: 1, fontSize: 14, height: 40 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  th: { paddingVertical: 8 },
  card: { padding: spacing.md, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  cardLine: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  cardLabel: { width: 96, paddingTop: 2 },
  state: { padding: spacing.lg, alignItems: 'center' },
  pager: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, justifyContent: 'flex-end' },
  pageBtn: { borderWidth: 1, borderRadius: radius.sm, padding: 6 },
  overlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(15,23,42,0.35)' },
  drawer: { height: '100%', borderLeftWidth: StyleSheet.hairlineWidth },
  drawerHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  drawerBody: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  iconBtn: { padding: 4 },
  tools: { gap: spacing.xs },
  tool: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.sm },
  split: { gap: spacing.md },
  splitWide: { flexDirection: 'row', alignItems: 'flex-start' },
  kv: { flexDirection: 'row', gap: spacing.sm, paddingVertical: 2 },
  kvKey: { width: 120, paddingTop: 2 },
});
