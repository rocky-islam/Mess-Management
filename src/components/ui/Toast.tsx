/**
 * MessMate Floating Toast Component
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useToastStore } from '../../stores/toast-store';

export const Toast: React.FC = () => {
  const { currentToast, hideToast } = useToastStore();

  if (!currentToast) return null;

  const getStyle = () => {
    switch (currentToast.type) {
      case 'success':
        return { bg: '#0F5132', border: '#20C997', icon: 'checkmark-circle' as const };
      case 'error':
        return { bg: '#991B1B', border: '#EF4444', icon: 'alert-circle' as const };
      case 'warning':
        return { bg: '#92400E', border: '#F59E0B', icon: 'warning' as const };
      case 'info':
      default:
        return { bg: '#1E293B', border: '#38BDF8', icon: 'information-circle' as const };
    }
  };

  const { bg, border, icon } = getStyle();

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={hideToast}
        style={[styles.toastContainer, { backgroundColor: bg, borderColor: border }]}
      >
        <Ionicons name={icon} size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
        <Text style={styles.toastText}>{currentToast.message}</Text>
        <Ionicons name="close" size={16} color="#E5E7EB" style={{ marginLeft: 8 }} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: Platform.OS === 'web' ? 20 : 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 99999,
  },
  toastContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 24,
    borderWidth: 1.5,
    maxWidth: '90%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
});
