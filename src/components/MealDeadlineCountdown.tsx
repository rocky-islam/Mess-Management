/**
 * MessMate Meal Deadline Countdown Component
 * Displays live ticking countdown timer for upcoming meal toggle deadlines.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../stores/theme-store';
import { getNextMealDeadlineCountdown, MealDeadlineCountdownInfo } from '../services/meal-service';

export function MealDeadlineCountdown({ style }: { style?: any }) {
  const { colors } = useThemeStore();
  const [countdown, setCountdown] = useState<MealDeadlineCountdownInfo>(getNextMealDeadlineCountdown());

  useEffect(() => {
    // Tick every second for smooth, real-time live countdown
    const interval = setInterval(() => {
      setCountdown(getNextMealDeadlineCountdown());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleInfoPress = () => {
    Alert.alert(
      'মিল বুকিং ডেডলাইন পলিসি',
      'মেসের খাবার অপচয় রোধ ও সঠিক সময়ে বাজার করার জন্য মেসমেইট অটোমেটিক ডেডলাইন অনুসরণ করে:\n\n' +
      '• সকালের নাস্তা: আগের দিন রাত ১০:০০ টা পর্যন্ত\n' +
      '• দুপুরের খাবার: প্রতিদিন সকাল ০৯:০০ টা পর্যন্ত\n' +
      '• রাতের খাবার: প্রতিদিন বিকাল ০৪:০০ টা পর্যন্ত\n\n' +
      'ডেডলাইনের পর মিল অন/অফ করতে মেস ম্যানেজারের সাথে যোগাযোগ করুন।',
      [{ text: 'বুঝেছি', style: 'default' }]
    );
  };

  const getStatusColor = () => {
    if (countdown.isCritical) return '#DC2626'; // Red (< 15 mins)
    if (countdown.isUrgent) return '#D97706'; // Amber (< 1 hour)
    return colors.primary; // Green/Brand
  };

  const getStatusBg = () => {
    if (countdown.isCritical) return '#FEE2E2';
    if (countdown.isUrgent) return '#FEF3C7';
    return colors.badgeBg;
  };

  const statusColor = getStatusColor();
  const statusBg = getStatusBg();

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handleInfoPress}
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: statusColor,
          borderWidth: 1.2,
        },
        style,
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.leftInfo}>
          <View style={[styles.iconWrap, { backgroundColor: statusBg }]}>
            <Ionicons
              name={countdown.isCritical ? 'alert-circle' : countdown.isUrgent ? 'alarm' : 'timer'}
              size={18}
              color={statusColor}
            />
          </View>
          <View style={{ flex: 1, marginLeft: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[styles.title, { color: colors.text }]}>
                {countdown.targetDateLabelBn} {countdown.periodLabelBn} বন্ধের বাকি
              </Text>
              <Ionicons name="information-circle-outline" size={14} color={colors.textSecondary} style={{ marginLeft: 4 }} />
            </View>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              শেষ সময়: {countdown.deadlineTimeBn} (এশিয়া/ঢাকা)
            </Text>
          </View>
        </View>

        <View style={[styles.badge, { backgroundColor: statusBg, borderColor: statusColor }]}>
          <Text style={[styles.badgeText, { color: statusColor }]}>
            {countdown.isCritical ? '⚠️ শেষ মুহূর্ত' : countdown.isUrgent ? '⏱️ দ্রুত করুন' : 'সময় বাকি'}
          </Text>
        </View>
      </View>

      <View style={[styles.timerStrip, { backgroundColor: statusBg }]}>
        <Ionicons name="hourglass-outline" size={16} color={statusColor} style={{ marginRight: 6 }} />
        <Text style={[styles.timerText, { color: statusColor }]}>
          {countdown.formattedTimeRemaining}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  leftInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 10,
    marginTop: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    marginLeft: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  timerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  timerText: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});
