import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { COLORS } from '../../theme/colors';

type SettingLineProps = {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
};

export function SettingLine({ label, value, onChange }: SettingLineProps) {
  return (
    <View style={styles.settingLine}>
      <Text style={styles.settingLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        thumbColor={value ? COLORS.yellow : '#f4f4f4'}
        trackColor={{ false: '#3a3c52', true: 'rgba(214, 41, 118, 0.55)' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  settingLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  settingLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
});
