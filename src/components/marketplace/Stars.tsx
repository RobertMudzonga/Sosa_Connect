import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Star } from 'lucide-react-native';
import { useMarketTheme } from './useMarketTheme';

const LABEL = ['', 'Poor', 'Not great', 'OK', 'Good', 'Excellent'];

/** Read-only star row */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const t = useMarketTheme();
  return (
    <View style={styles.row} accessibilityLabel={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} color={t.star} fill={n <= Math.round(value) ? t.star : 'transparent'} />)}
    </View>
  );
}

/** Tap a star to rate 1–5 */
export function StarInput({ value, onChange, size = 30, label }: { value: number; onChange: (n: number) => void; size?: number; label: string }) {
  const t = useMarketTheme();
  return (
    <View style={styles.row} accessibilityRole="adjustable" accessibilityLabel={`${label}: ${value ? `${value} stars, ${LABEL[value]}` : 'not rated'}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity key={n} onPress={() => onChange(n)} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${n} star${n === 1 ? '' : 's'}, ${LABEL[n]}`}>
          <Star size={size} color={n <= value ? t.star : t.border} fill={n <= value ? t.star : 'transparent'} strokeWidth={1.5} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

export const starLabel = (n: number) => LABEL[n] ?? '';

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 4, alignItems: 'center' } });
