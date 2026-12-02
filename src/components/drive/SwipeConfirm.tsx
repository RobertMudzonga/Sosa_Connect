import React, { useMemo, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, PanResponder, StyleSheet, View, Platform, TouchableOpacity } from 'react-native';
import { ChevronsRight } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';

/**
 * Slide-to-confirm for steps that can't be undone (confirm pickup, complete delivery).
 * Drag the knob to the end; letting go early springs it back. On web a click fallback is
 * also offered, since mouse dragging is awkward.
 */
export function SwipeConfirm({ label, onConfirm, disabled, color, busy }: { label: string; onConfirm: () => void; disabled?: boolean; color?: string; busy?: boolean }) {
  const t = useMarketTheme();
  const tint = color ?? t.success;
  const KNOB = 56;
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const max = Math.max(0, width - KNOB - 8);
  const done = useRef(false);

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !disabled && !busy,
    onMoveShouldSetPanResponder: () => !disabled && !busy,
    onPanResponderMove: (_e, g) => x.setValue(Math.min(max, Math.max(0, g.dx))),
    onPanResponderRelease: (_e, g) => {
      if (g.dx >= max * 0.85 && !done.current) {
        done.current = true;
        Animated.timing(x, { toValue: max, duration: 80, useNativeDriver: false }).start(() => {
          onConfirm();
          setTimeout(() => { done.current = false; x.setValue(0); }, 600);
        });
      } else {
        Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
      }
    },
  }), [disabled, busy, max, onConfirm, x]);

  const fade = x.interpolate({ inputRange: [0, Math.max(1, max)], outputRange: [1, 0.2], extrapolate: 'clamp' });

  return (
    <View>
      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        style={[styles.track, { backgroundColor: disabled ? t.surfaceVariant : `${tint}22`, borderColor: disabled ? t.border : tint }]}
        accessibilityRole="adjustable"
        accessibilityLabel={`${label}. Slide to confirm`}
        accessibilityActions={[{ name: 'activate', label }]}
        onAccessibilityAction={() => { if (!disabled && !busy) onConfirm(); }}
      >
        <Animated.View style={[styles.labelWrap, { opacity: fade }]} pointerEvents="none">
          <Typography variant="body" weight="bold" color={disabled ? t.textSecondary : tint}>{busy ? 'Sending…' : label}</Typography>
        </Animated.View>
        <Animated.View {...pan.panHandlers} style={[styles.knob, { width: KNOB, backgroundColor: disabled ? t.border : tint, transform: [{ translateX: x }] }]}>
          <ChevronsRight size={28} color="#fff" />
        </Animated.View>
      </View>
      {Platform.OS === 'web' && !disabled && (
        <TouchableOpacity onPress={() => { if (!busy) onConfirm(); }} style={styles.webBtn} accessibilityRole="button">
          <Typography variant="caption" color={t.textSecondary}>Can’t slide? Click here to confirm</Typography>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 64, borderRadius: 32, borderWidth: 2, justifyContent: 'center', padding: 4, overflow: 'hidden' },
  labelWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingLeft: 48 },
  knob: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  webBtn: { alignItems: 'center', paddingTop: 6 },
});
