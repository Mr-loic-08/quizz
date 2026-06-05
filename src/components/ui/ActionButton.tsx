import React from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import { COLORS } from '../../theme/colors';

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  color: string;
};

export function ActionButton({ label, onPress, color }: ActionButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        {
          borderColor: color,
          backgroundColor: pressed ? `${color}22` : COLORS.panelAlt,
        },
      ]}>
      <Text style={[styles.actionButtonText, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    flex: 1,
    minWidth: '46%',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '900',
  },
});
