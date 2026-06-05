import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme/colors';

type StatPillProps = {
  label: string;
  value: string;
  color: string;
};

export function StatPill({ label, value, color }: StatPillProps) {
  return (
    <View style={[styles.statPill, { borderColor: color }]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  statPill: {
    flexGrow: 1,
    minWidth: '30%',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: COLORS.panelAlt,
    gap: 4,
  },
  statLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  statValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
});
