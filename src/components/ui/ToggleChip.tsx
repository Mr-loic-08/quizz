import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme/colors';

type ToggleChipProps = {
  label: string;
  active: boolean;
  color: string;
  onPress: () => void;
};

export function ToggleChip({ label, active, color, onPress }: ToggleChipProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.toggleChip,
        { borderColor: active ? color : COLORS.line, opacity: pressed ? 0.82 : 1 },
      ]}>
      <View
        style={[styles.toggleDot, { backgroundColor: active ? color : 'transparent' }]}
      />
      <Text style={styles.toggleLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggleChip: {
    minWidth: '46%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: COLORS.panelAlt,
  },
  toggleDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  toggleLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
});
