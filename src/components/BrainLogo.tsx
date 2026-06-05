import React from 'react';
import { StyleSheet, View } from 'react-native';

type BrainLogoProps = {
  size?: number;
};

function BrainLogo({ size = 88 }: BrainLogoProps) {
  const border = Math.max(4, Math.round(size * 0.06));
  const inner = size - border * 2;

  return (
    <View
      style={[
        styles.shell,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: border,
        },
      ]}>
      <View
        style={[
          styles.glow,
          {
            width: inner,
            height: inner,
            borderRadius: inner / 2,
          },
        ]}
      />
      <View style={styles.leftLobe} />
      <View style={styles.rightLobe} />
      <View style={styles.topFold} />
      <View style={styles.middleFold} />
      <View style={styles.bottomFold} />
      <View style={styles.stem} />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: '#feda75',
    backgroundColor: '#171220',
    overflow: 'hidden',
    shadowColor: '#d62976',
    shadowOpacity: 0.38,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 7,
  },
  glow: {
    position: 'absolute',
    backgroundColor: 'rgba(214, 41, 118, 0.14)',
  },
  leftLobe: {
    position: 'absolute',
    left: '15%',
    top: '18%',
    width: '35%',
    height: '52%',
    borderRadius: 999,
    backgroundColor: '#962fbf',
    transform: [{ rotate: '-10deg' }],
  },
  rightLobe: {
    position: 'absolute',
    right: '15%',
    top: '18%',
    width: '35%',
    height: '52%',
    borderRadius: 999,
    backgroundColor: '#fa7e1e',
    transform: [{ rotate: '10deg' }],
  },
  topFold: {
    position: 'absolute',
    top: '17%',
    width: '46%',
    height: '14%',
    borderRadius: 999,
    borderTopWidth: 6,
    borderTopColor: '#feda75',
    backgroundColor: 'transparent',
  },
  middleFold: {
    position: 'absolute',
    top: '38%',
    width: '54%',
    height: '15%',
    borderRadius: 999,
    borderBottomWidth: 6,
    borderBottomColor: '#d62976',
    backgroundColor: 'transparent',
    transform: [{ rotate: '-3deg' }],
  },
  bottomFold: {
    position: 'absolute',
    bottom: '18%',
    width: '44%',
    height: '14%',
    borderRadius: 999,
    borderBottomWidth: 6,
    borderBottomColor: '#4f5bd5',
    backgroundColor: 'transparent',
    transform: [{ rotate: '8deg' }],
  },
  stem: {
    position: 'absolute',
    bottom: '10%',
    width: '18%',
    height: '10%',
    borderRadius: 999,
    backgroundColor: '#4f5bd5',
  },
});

export default BrainLogo;
