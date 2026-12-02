/**
 * MessMate Responsive Container
 * Ensures responsive centering, optimal readability, and SaaS-grade layout across Web, Tablet, and Mobile.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React from 'react';
import { View, StyleSheet, Platform, ViewStyle, StyleProp } from 'react-native';

interface ResponsiveContainerProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  maxWidth?: number;
}

export const ResponsiveContainer: React.FC<ResponsiveContainerProps> = ({
  children,
  style,
  maxWidth = 1000,
}) => {
  if (Platform.OS === 'web') {
    return (
      <View style={styles.webOuter}>
        <View style={[styles.webInner, { maxWidth }, style]}>
          {children}
        </View>
      </View>
    );
  }

  return <View style={[{ flex: 1 }, style]}>{children}</View>;
};

const styles = StyleSheet.create({
  webOuter: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  webInner: {
    width: '100%',
    flex: 1,
  },
});
