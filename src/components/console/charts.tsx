import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, LayoutChangeEvent, Platform } from 'react-native';
import Svg, { Line, Path, Rect, Circle } from 'react-native-svg';
import { Typography } from '@/src/components/common/Typography';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { radius, spacing } from '@/src/theme/spacing';

/**
 * Small, dependency-free charts for the console (react-native-svg).
 * One series per chart, so no legend box: the panel title names it. A readout line above the plot
 * shows the hovered/tapped point (latest by default), and every chart can switch to a table.
 */

/** Categorical slots in fixed order (validated: CVD-safe on light surfaces; labels always shown) */
export const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
/** Payment methods keep their colour whatever is filtered (colour follows the entity) */
const METHOD_ORDER = ['ECOCASH', 'CARD', 'CASH', 'ONEMONEY', 'INNBUCKS', 'WALLET', 'ZIMSWITCH'];
export const methodColor = (m: string) => SERIES[Math.max(0, METHOD_ORDER.indexOf(m)) % SERIES.length];
export const METHOD_LABEL: Record<string, string> = { ECOCASH: 'EcoCash', ONEMONEY: 'OneMoney', CARD: 'Card', CASH: 'Cash on delivery', INNBUCKS: 'InnBucks', ZIMSWITCH: 'ZimSwitch', WALLET: 'Wallet credit' };

type Point = { label: string; value: number | null };
const H = 140;
const PAD = { top: 8, bottom: 20, left: 4, right: 4 };

function useWidth() {
  const [w, setW] = useState(0);
  return { w, onLayout: (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width)) };
}

function Readout({ text }: { text: string }) {
  const t = useMarketTheme();
  return <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{text}</Typography>;
}

function TableView({ data, format }: { data: Point[]; format: (v: number) => string }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.table, { borderColor: t.border }]}>
      {data.map((d) => (
        <View key={d.label} style={[styles.tr, { borderColor: t.border }]}>
          <Typography variant="caption" color={t.textSecondary} style={styles.flex}>{d.label}</Typography>
          <Typography variant="caption" weight="semibold">{d.value === null ? '—' : format(d.value)}</Typography>
        </View>
      ))}
    </View>
  );
}

function Toggle({ table, onToggle }: { table: boolean; onToggle: () => void }) {
  const t = useMarketTheme();
  return (
    <TouchableOpacity onPress={onToggle} accessibilityRole="button">
      <Typography variant="caption" weight="semibold" color={t.accent}>{table ? 'Show chart' : 'Show table'}</Typography>
    </TouchableOpacity>
  );
}

const hover = (fn: () => void) => (Platform.OS === 'web' ? { onMouseEnter: fn } : {}) as object;

/** Vertical bars from a zero baseline (counts, money per day) */
export function BarChart({ data, format, color = SERIES[0], tickEvery }: { data: Point[]; format: (v: number) => string; color?: string; tickEvery?: number }) {
  const t = useMarketTheme();
  const { w, onLayout } = useWidth();
  const [sel, setSel] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const i = sel ?? data.length - 1;
  const max = Math.max(1, ...data.map((d) => d.value ?? 0));
  const innerW = Math.max(0, w - PAD.left - PAD.right);
  const slot = data.length ? innerW / data.length : 0;
  const barW = Math.max(2, Math.min(28, slot - 2)); // 2px surface gap between bars
  const innerH = H - PAD.top - PAD.bottom;
  const every = tickEvery ?? Math.ceil(data.length / 6);

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={styles.flex}>{data[i] && <Readout text={`${data[i].label} · ${data[i].value === null ? '—' : format(data[i].value!)}`} />}</View>
        <Toggle table={table} onToggle={() => setTable(!table)} />
      </View>
      {table ? <TableView data={data} format={format} /> : (
        <View onLayout={onLayout} style={{ height: H }}>
          {w > 0 && (
            <Svg width={w} height={H}>
              <Line x1={PAD.left} x2={w - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} stroke={t.border} strokeWidth={1} />
              {data.map((d, k) => {
                const h = ((d.value ?? 0) / max) * innerH;
                const x = PAD.left + k * slot + (slot - barW) / 2;
                const y = H - PAD.bottom - h;
                const r = Math.min(4, barW / 2, h);
                // rounded top (data end), square at the baseline
                const path = h <= 0 ? '' : `M${x},${H - PAD.bottom} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${H - PAD.bottom} Z`;
                return (
                  <React.Fragment key={d.label}>
                    {!!path && <Path d={path} fill={color} opacity={sel === null || sel === k ? 1 : 0.45} />}
                    {/* hit target bigger than the mark */}
                    <Rect x={PAD.left + k * slot} y={PAD.top} width={slot} height={innerH} fill="transparent" onPress={() => setSel(k)} {...hover(() => setSel(k))} />
                  </React.Fragment>
                );
              })}
            </Svg>
          )}
          <View style={[styles.ticks, { left: PAD.left, right: PAD.right }]} pointerEvents="none">
            {data.map((d, k) => (
              <View key={d.label} style={styles.tick}>
                {k % every === 0 && <Typography variant="caption" color={t.textSecondary} style={styles.tickText} numberOfLines={1}>{d.label.slice(5)}</Typography>}
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

/** A 2px line with markers (rates and durations over time); gaps where there is no data */
export function LineChart({ data, format, color = SERIES[0] }: { data: Point[]; format: (v: number) => string; color?: string }) {
  const t = useMarketTheme();
  const { w, onLayout } = useWidth();
  const [sel, setSel] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const lastWithValue = [...data].reverse().findIndex((d) => d.value !== null);
  const i = sel ?? (lastWithValue < 0 ? data.length - 1 : data.length - 1 - lastWithValue);
  const vals = data.map((d) => d.value).filter((v): v is number => v !== null);
  const max = Math.max(1, ...vals) * 1.1;
  const innerW = Math.max(0, w - PAD.left - PAD.right - 8);
  const innerH = H - PAD.top - PAD.bottom;
  const x = (k: number) => PAD.left + 4 + (data.length > 1 ? (k / (data.length - 1)) * innerW : innerW / 2);
  const y = (v: number) => H - PAD.bottom - (v / max) * innerH;
  let d = '';
  let pen = false;
  data.forEach((p, k) => {
    if (p.value === null) { pen = false; return; }
    d += `${pen ? 'L' : 'M'}${x(k)},${y(p.value)} `;
    pen = true;
  });
  const slot = data.length ? innerW / Math.max(1, data.length - 1) : 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={styles.flex}>{data[i] && <Readout text={`${data[i].label} · ${data[i].value === null ? 'no deliveries' : format(data[i].value!)}`} />}</View>
        <Toggle table={table} onToggle={() => setTable(!table)} />
      </View>
      {table ? <TableView data={data} format={format} /> : (
        <View onLayout={onLayout} style={{ height: H }}>
          {w > 0 && (
            <Svg width={w} height={H}>
              <Line x1={PAD.left} x2={w - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} stroke={t.border} strokeWidth={1} />
              {data[i] && <Line x1={x(i)} x2={x(i)} y1={PAD.top} y2={H - PAD.bottom} stroke={t.border} strokeWidth={1} />}
              <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              {data.map((p, k) => p.value === null ? null : (
                <Circle key={p.label} cx={x(k)} cy={y(p.value)} r={k === i ? 5 : 4} fill={color} stroke={t.surface} strokeWidth={2} />
              ))}
              {data.map((p, k) => (
                <Rect key={`h${p.label}`} x={x(k) - slot / 2} y={PAD.top} width={Math.max(slot, 12)} height={innerH} fill="transparent" onPress={() => setSel(k)} {...hover(() => setSel(k))} />
              ))}
            </Svg>
          )}
        </View>
      )}
    </View>
  );
}

/** Part-to-whole as one horizontal bar with 2px gaps, plus a labelled list (the list is the table) */
export function SplitBar({ items, format }: { items: { key: string; label: string; value: number; extra?: string; color: string }[]; format: (v: number) => string }) {
  const t = useMarketTheme();
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!total) return <Typography variant="bodySm" color={t.textSecondary}>No orders in this period.</Typography>;
  return (
    <View style={styles.wrap}>
      <View style={styles.split}>
        {items.filter((i) => i.value > 0).map((i, k, arr) => (
          <View key={i.key} style={{ flex: i.value, backgroundColor: i.color, height: 14, marginRight: k < arr.length - 1 ? 2 : 0, borderTopLeftRadius: k === 0 ? 4 : 0, borderBottomLeftRadius: k === 0 ? 4 : 0, borderTopRightRadius: k === arr.length - 1 ? 4 : 0, borderBottomRightRadius: k === arr.length - 1 ? 4 : 0 }} />
        ))}
      </View>
      {items.map((i) => (
        <View key={i.key} style={styles.legendRow}>
          <View style={[styles.swatch, { backgroundColor: i.color }]} />
          <Typography variant="bodySm" style={styles.flex}>{i.label}</Typography>
          <Typography variant="bodySm" weight="semibold">{format(i.value)}</Typography>
          <Typography variant="caption" color={t.textSecondary} style={styles.pct}>{Math.round((i.value / total) * 100)}%{i.extra ? ` · ${i.extra}` : ''}</Typography>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ticks: { position: 'absolute', bottom: 0, height: 18, flexDirection: 'row' },
  tick: { flex: 1, alignItems: 'center', overflow: 'visible' },
  tickText: { fontSize: 10, width: 40, textAlign: 'center' },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm },
  tr: { flexDirection: 'row', paddingHorizontal: spacing.sm, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  split: { flexDirection: 'row', borderRadius: 4, overflow: 'hidden' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  pct: { minWidth: 92, textAlign: 'right' },
});
