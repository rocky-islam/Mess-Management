/**
 * MessMate Input Component
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React from 'react';
import { View, Text, TextInput, StyleSheet, TextInputProps } from 'react-native';
import { useThemeStore } from '../../stores/theme-store';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  rightIcon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  required,
  rightIcon,
  style,
  ...props
}) => {
  const { colors } = useThemeStore();

  return (
    <View style={styles.container}>
      {label && (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          {required && (
            <View style={styles.requiredContainer}>
              <Text style={[styles.requiredStar, { color: colors.error }]}>*</Text>
              <Text style={[styles.requiredBadge, { color: colors.error, backgroundColor: '#FEE2E2' }]}>
                আবশ্যক
              </Text>
            </View>
          )}
        </View>
      )}
      <View style={styles.inputWrapper}>
        <TextInput
          placeholderTextColor={colors.textSecondary}
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              color: colors.text,
              borderColor: error ? colors.error : colors.border,
              paddingRight: rightIcon ? 44 : 12,
            },
            style,
          ]}
          {...props}
        />
        {rightIcon && <View style={styles.rightIconWrapper}>{rightIcon}</View>}
      </View>
      {error ? (
        <Text style={[styles.error, { color: colors.error }]}>{error}</Text>
      ) : helperText ? (
        <Text style={[styles.helper, { color: colors.textSecondary }]}>{helperText}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  requiredContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  requiredStar: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 14,
  },
  requiredBadge: {
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: 'hidden',
    lineHeight: 12,
  },
  inputWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  rightIconWrapper: {
    position: 'absolute',
    right: 12,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  error: {
    fontSize: 11,
    marginTop: 4,
    fontWeight: '500',
  },
  helper: {
    fontSize: 11,
    marginTop: 4,
  },
});
