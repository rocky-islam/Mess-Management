/**
 * MessMate Header Component with New App Logo
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { useNotificationStore } from '../../stores/notification-store';
import { Badge } from './Badge';

interface HeaderProps {
  onNotificationPress?: () => void;
  onMessPress?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onNotificationPress, onMessPress }) => {
  const { colors } = useThemeStore();
  const { activeMess, activeMembership } = useMessStore();
  const { unreadCount } = useNotificationStore();

  const handlePress = onMessPress || (() => router.push('/modals/auth'));

  return (
    <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <TouchableOpacity activeOpacity={0.7} onPress={handlePress} style={styles.messContainer}>
        <Image
          source={require('../../../assets/logo.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />
        <View style={styles.titleWrapper}>
          <Text style={[styles.messName, { color: colors.text }]} numberOfLines={1}>
            {activeMess?.name || 'MessMate'}
          </Text>
          <View style={styles.badgeRow}>
            <Badge
              label={activeMembership?.role.toUpperCase() || 'MEMBER'}
              variant="primary"
              style={styles.roleBadge}
            />
          </View>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onNotificationPress}
        style={[styles.bellButton, { backgroundColor: colors.background }]}
      >
        <Ionicons name="notifications-outline" size={22} color={colors.text} />
        {unreadCount > 0 && (
          <View style={[styles.unreadBadge, { backgroundColor: colors.error }]}>
            <Text style={styles.unreadText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  messContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  logoImage: {
    width: 38,
    height: 38,
    borderRadius: 8,
    marginRight: 10,
  },
  titleWrapper: {
    flex: 1,
  },
  messName: {
    fontSize: 16,
    fontWeight: '700',
  },
  badgeRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  roleBadge: {
    paddingVertical: 1,
    paddingHorizontal: 6,
  },
  bellButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginLeft: 12,
  },
  unreadBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  unreadText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: 'bold',
  },
});
