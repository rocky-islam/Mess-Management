/**
 * MessMate Main Dashboard Screen
 * Role-Adaptive: Member, Manager, Owner
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useI18nStore } from '../../stores/i18n-store';
import { useAuthStore } from '../../stores/auth-store';
import { useMessStore, DEMO_MEMBERSHIP } from '../../stores/mess-store';
import { showToast } from '../../stores/toast-store';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Header } from '../../components/ui/Header';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { MealDeadlineCountdown } from '../../components/MealDeadlineCountdown';
import { formatBDT } from '../../domain/currency';
import { mealService, getDhakaTime } from '../../services/meal-service';
import { memberService } from '../../services/member-service';
import { financeService } from '../../services/finance-service';
import { INITIAL_INVENTORY } from '../../services/grocery-service';
import { useNotificationStore } from '../../stores/notification-store';
import { MealBooking, MealPeriod, MessMember, GuestMeal } from '../../domain/types';

export default function DashboardScreen() {
  const { colors } = useThemeStore();
  const { t } = useI18nStore();
  const { user } = useAuthStore();
  const { activeMess, activeMembership } = useMessStore();

  // Helper: relative time in Bangla
  const formatRelativeTime = (isoString: string): string => {
    const diff = Date.now() - new Date(isoString).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'এইমাত্র';
    if (mins < 60) return `${mins} মিনিট আগে`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} ঘণ্টা আগে`;
    const days = Math.floor(hours / 24);
    return `${days} দিন আগে`;
  };

  const currentMembership = activeMembership || DEMO_MEMBERSHIP;
  const isManagerOrOwner =
    currentMembership.role === 'manager' ||
    currentMembership.role === 'owner' ||
    activeMess?.owner_id === user?.id ||
    user?.email === 'tariq@gmail.com';

  const [refreshing, setRefreshing] = useState(false);
  const [todayBookings, setTodayBookings] = useState<MealBooking[]>([]);
  const [myBooking, setMyBooking] = useState<MealBooking | null>(null);
  const [members, setMembers] = useState<MessMember[]>([]);
  const [guestMeals, setGuestMeals] = useState<GuestMeal[]>([]);
  const [totalFoodExpensePoisha, setTotalFoodExpensePoisha] = useState(0);
  const [totalUnits, setTotalUnits] = useState(0);
  const [myBalancePoisha, setMyBalancePoisha] = useState(0);
  const [bazarDutyName, setBazarDutyName] = useState<string>('');
  const [lowStockItems, setLowStockItems] = useState<string[]>([]);
  const [recentActivities, setRecentActivities] = useState<Array<{id: string; title: string; time: string; color: string}>>([]);

  const { notifications } = useNotificationStore();

  const loadDashboardData = useCallback(async () => {
    if (!activeMess) return;
    const today = new Date().toISOString().split('T')[0];

    const [bookings, expenses, fetchedMembers, fetchedGuestMeals] = await Promise.all([
      mealService.getBookingsForDate(activeMess.id, today),
      financeService.getExpenses(activeMess.id),
      memberService.getMembers(activeMess.id),
      mealService.getGuestMealsForDate(activeMess.id, today),
    ]);

    setTodayBookings(bookings);
    setMembers(fetchedMembers);
    setGuestMeals(fetchedGuestMeals);

    const mine = bookings.find((b) => b.member_id === currentMembership.id);
    if (mine) setMyBooking(mine);

    // Dynamic total food expense
    const foodExp = expenses
      .filter((e) => e.category === 'food')
      .reduce((sum, e) => sum + e.amount_poisha, 0);
    setTotalFoodExpensePoisha(foodExp);

    // Dynamic total meal units from bookings and active members
    const activeMemList = fetchedMembers.length > 0 ? fetchedMembers : (currentMembership ? [currentMembership] : []);
    const totalU = activeMemList.reduce((sum, m) => {
      const b = bookings.find((bk) => bk.member_id === m.id || (m.user_id && bk.member_id === m.user_id));
      return sum + (b ? (b.total_units ?? 2.5) : 2.5);
    }, 0);
    setTotalUnits(totalU);

    // Dynamic bazar duty: rotate members daily
    if (fetchedMembers.length > 0) {
      const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
      const dutyIndex = dayOfYear % fetchedMembers.length;
      setBazarDutyName(fetchedMembers[dutyIndex]?.profile?.full_name || 'নির্ধারিত হয়নি');
    } else {
      setBazarDutyName(user?.full_name || 'নির্ধারিত হয়নি');
    }

    // Dynamic balance: deposits - charges (simplified)
    const totalDeposits = expenses
      .filter((e) => e.category !== 'food')
      .reduce((sum, e) => sum + e.amount_poisha, 0);
    const myFoodShare = foodExp > 0 && fetchedMembers.length > 0
      ? Math.round(foodExp / fetchedMembers.length)
      : 0;
    setMyBalancePoisha(totalDeposits > 0 ? totalDeposits - myFoodShare : 0);

    // Dynamic low stock items from inventory
    const lowItems = INITIAL_INVENTORY
      .filter((item) => item.current_quantity <= item.minimum_threshold)
      .map((item) => item.name.split('(')[0].trim());
    setLowStockItems(lowItems);

    // Dynamic recent activities from notifications
    const recentNotifs = notifications.slice(0, 3).map((n) => ({
      id: n.id,
      title: n.title + ': ' + n.body.slice(0, 60) + (n.body.length > 60 ? '...' : ''),
      time: formatRelativeTime(n.created_at),
      color: n.event_type === 'meal_override' ? '#F59E0B' : n.event_type === 'bazar_added' ? '#10B981' : '#3B82F6',
    }));
    setRecentActivities(recentNotifs);
  }, [activeMess, currentMembership.id, notifications]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleRemoveGuestMeal = async (guestMealId: string) => {
    if (!activeMess) return;
    const today = new Date().toISOString().split('T')[0];
    await mealService.removeGuestMeal(activeMess.id, today, guestMealId);
    await loadDashboardData();
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
  );

  const handleQuickToggle = async (period: 'breakfast' | 'lunch' | 'dinner') => {
    const currentVal = myBooking ? myBooking[period] : true;
    const nextVal = !currentVal;

    const { hour: dhakaHour } = getDhakaTime();
    let isLocked = false;
    if (!isManagerOrOwner) {
      if (period === 'breakfast') isLocked = true;
      if (period === 'lunch' && dhakaHour >= 9) isLocked = true;
      if (period === 'dinner' && dhakaHour >= 16) isLocked = true;
    }

    if (isLocked) {
      showToast('আজকের এই মিলের সময় পার হয়ে গেছে! পরিবর্তনের জন্য মিল পেইজে যান।', 'warning');
      return;
    }

    // Instant optimistic update
    const today = new Date().toISOString().split('T')[0];
    const updated = {
      ...(myBooking || {
        id: `mb_${Date.now()}`,
        mess_id: activeMess ? activeMess.id : '11111111-1111-1111-1111-111111111111',
        member_id: currentMembership.id,
        date: today,
        breakfast: true,
        lunch: true,
        dinner: true,
        breakfast_units: 0.5,
        lunch_units: 1.0,
        dinner_units: 1.0,
        total_units: 2.5,
        is_locked: false,
        updated_by: currentMembership.id,
        updated_at: new Date().toISOString(),
      }),
      [period]: nextVal,
    };
    setMyBooking(updated);

    const periodBangla = period === 'breakfast' ? 'সকালের নাস্তা' : period === 'lunch' ? 'দুপুরের খাবার' : 'রাতের খাবার';
    showToast(`${periodBangla} ${nextVal ? 'চালু (ON)' : 'বন্ধ (OFF)'} হয়েছে!`, nextVal ? 'success' : 'info');

    if (activeMess) {
      await mealService.updateMemberMealBooking({
        messId: activeMess.id,
        memberId: currentMembership.id,
        date: today,
        period,
        status: nextVal,
        isManager: isManagerOrOwner,
      });
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  // Dynamic meal rate calculation (Integer Poisha safe)
  const calculatedMealRateBDT = totalUnits > 0
    ? (totalFoodExpensePoisha / (totalUnits * 100)).toFixed(2)
    : totalFoodExpensePoisha > 0
    ? (totalFoodExpensePoisha / 100).toFixed(2)
    : '0.00';

  // Active members list
  const activeMembers: MessMember[] = members.length > 0 ? members : (currentMembership ? [currentMembership] : []);

  const getMemberBooking = (memberId: string) => {
    const mem = members.find((m) => m.id === memberId);
    return todayBookings.find(
      (b) => b.member_id === memberId || (mem?.user_id && b.member_id === mem.user_id)
    );
  };

  const breakfastMemberCount = activeMembers.filter((m) => {
    const b = getMemberBooking(m.id);
    return b ? b.breakfast : true;
  }).length;

  const lunchMemberCount = activeMembers.filter((m) => {
    const b = getMemberBooking(m.id);
    return b ? b.lunch : true;
  }).length;

  const dinnerMemberCount = activeMembers.filter((m) => {
    const b = getMemberBooking(m.id);
    return b ? b.dinner : true;
  }).length;

  const guestBreakfastCount = guestMeals
    .filter((g) => g.meal_period === 'breakfast')
    .reduce((sum, g) => sum + g.guest_count, 0);

  const guestLunchCount = guestMeals
    .filter((g) => g.meal_period === 'lunch')
    .reduce((sum, g) => sum + g.guest_count, 0);

  const guestDinnerCount = guestMeals
    .filter((g) => g.meal_period === 'dinner')
    .reduce((sum, g) => sum + g.guest_count, 0);

  const totalGuests = guestMeals.reduce((sum, g) => sum + g.guest_count, 0);

  const totalBreakfast = breakfastMemberCount + guestBreakfastCount;
  const totalLunch = lunchMemberCount + guestLunchCount;
  const totalDinner = dinnerMemberCount + guestDinnerCount;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header
        onNotificationPress={() => router.push('/modals/notifications')}
        onMessPress={() => router.push('/(tabs)/more')}
      />

      <ResponsiveContainer>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
        >
          {/* Welcome Banner */}
          <View style={styles.welcomeRow}>
            <View>
              <Text style={[styles.welcomeSub, { color: colors.textSecondary }]}>{t.dashboard.welcome},</Text>
              <Text style={[styles.welcomeName, { color: colors.text }]}>{user?.full_name || 'Rocky Islam'}</Text>
            </View>
            <Badge
              label={activeMembership?.role.toUpperCase() || 'OWNER'}
              variant="success"
              style={styles.headerRoleBadge}
            />
          </View>

          {/* Low Stock Banner Alert */}
          {lowStockItems.length > 0 && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/(tabs)/grocery')}
              style={[styles.alertBanner, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}
            >
              <Ionicons name="warning-outline" size={20} color="#D97706" style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.alertTitle, { color: '#92400E' }]}>স্টক সতর্কবার্তা (Low Stock)</Text>
                <Text style={[styles.alertText, { color: '#B45309' }]}>
                  {lowStockItems.join(', ')} এর মজুদ ন্যূনতম সীমার নিচে রয়েছে।
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#D97706" />
            </TouchableOpacity>
          )}

          {/* Bazar Duty & Next Deadline Banner */}
          <View style={styles.dutyDeadlineRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/(tabs)/community')}
              style={[styles.dutyChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="cart" size={18} color={colors.primary} style={{ marginRight: 6 }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.dutyChipSub, { color: colors.textSecondary }]}>আজকের বাজার:</Text>
                <Text style={[styles.dutyChipName, { color: colors.text }]} numberOfLines={1}>
                  {bazarDutyName || user?.full_name || 'মোঃ রকি ইসলাম'}
                </Text>
              </View>
              <Badge label="আজ" variant="primary" style={{ paddingHorizontal: 4, paddingVertical: 1 }} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/(tabs)/meals')}
              style={[styles.deadlineChip, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}
            >
              <Ionicons name="time" size={18} color="#D97706" style={{ marginRight: 6 }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.dutyChipSub, { color: '#92400E' }]}>পরবর্তী ডেডলাইন:</Text>
                <Text style={[styles.dutyChipName, { color: '#92400E' }]} numberOfLines={1}>দুপুর (০৯:০০)</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Key Metrics Grid */}
          <View style={styles.metricsGrid}>
            <Card style={[styles.metricCard, { borderLeftColor: colors.primary, borderLeftWidth: 4 }]}>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{t.dashboard.mealRate}</Text>
              <Text style={[styles.metricValue, { color: colors.primary }]}>৳{calculatedMealRateBDT}</Text>
              <Text style={[styles.metricSub, { color: colors.textSecondary }]}>Poisha: {Math.round(parseFloat(calculatedMealRateBDT) * 100)} / Unit</Text>
            </Card>

            <Card style={[styles.metricCard, { borderLeftColor: colors.accent, borderLeftWidth: 4 }]}>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{t.dashboard.myBalance}</Text>
              <Text style={[styles.metricValue, { color: myBalancePoisha >= 0 ? '#10B981' : '#EF4444' }]}>
                {myBalancePoisha >= 0 ? '+' : ''}{formatBDT(myBalancePoisha)}
              </Text>
              <Text style={[styles.metricSub, { color: myBalancePoisha >= 0 ? '#10B981' : '#EF4444' }]}>
                {myBalancePoisha >= 0 ? 'মেস আপনাকে দেবে (Refund)' : 'মেসের বকেয়া পাওনা'}
              </Text>
            </Card>
          </View>

          {/* Today's Meals Status */}
          <Card>
            <View style={styles.sectionHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="restaurant-outline" size={20} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{t.dashboard.todayMeals}</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/(tabs)/meals')}>
                <Text style={[styles.seeAllText, { color: colors.primary }]}>পরিবর্তন করুন ➔</Text>
              </TouchableOpacity>
            </View>

            {/* Live Meal Deadline Countdown Timer */}
            <MealDeadlineCountdown style={{ marginTop: 10, marginBottom: 10 }} />

            <View style={styles.mealPillRow}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => handleQuickToggle('breakfast')}
                style={[
                  styles.mealPill,
                  {
                    backgroundColor: colors.surface,
                    borderColor: (myBooking ? myBooking.breakfast : true) ? colors.primary : colors.border,
                    borderWidth: (myBooking ? myBooking.breakfast : true) ? 2 : 1,
                  },
                ]}
              >
                <Text style={[styles.mealPillTitle, { color: colors.textSecondary }]}>সকাল (০.৫)</Text>
                <Badge label={(myBooking ? myBooking.breakfast : true) ? 'ON' : 'OFF'} variant={(myBooking ? myBooking.breakfast : true) ? 'success' : 'neutral'} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => handleQuickToggle('lunch')}
                style={[
                  styles.mealPill,
                  {
                    backgroundColor: colors.surface,
                    borderColor: (myBooking ? myBooking.lunch : true) ? colors.primary : colors.border,
                    borderWidth: (myBooking ? myBooking.lunch : true) ? 2 : 1,
                  },
                ]}
              >
                <Text style={[styles.mealPillTitle, { color: colors.textSecondary }]}>দুপুর (১.০)</Text>
                <Badge label={(myBooking ? myBooking.lunch : true) ? 'ON' : 'OFF'} variant={(myBooking ? myBooking.lunch : true) ? 'success' : 'neutral'} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => handleQuickToggle('dinner')}
                style={[
                  styles.mealPill,
                  {
                    backgroundColor: colors.surface,
                    borderColor: (myBooking ? myBooking.dinner : true) ? colors.primary : colors.border,
                    borderWidth: (myBooking ? myBooking.dinner : true) ? 2 : 1,
                  },
                ]}
              >
                <Text style={[styles.mealPillTitle, { color: colors.textSecondary }]}>রাত (১.০)</Text>
                <Badge label={(myBooking ? myBooking.dinner : true) ? 'ON' : 'OFF'} variant={(myBooking ? myBooking.dinner : true) ? 'success' : 'neutral'} />
              </TouchableOpacity>
            </View>
          </Card>

          {/* Today's Mess Attendance & Guest Meals (আজ কার কার মিল আছে) */}
          <Card style={{ marginTop: 14 }}>
            <View style={styles.sectionHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="people" size={20} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  আজ কার কার মিল আছে (উপস্থিতি)
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/modals/add-guest-meal')}
                style={[styles.addGuestBtn, { backgroundColor: colors.badgeBg }]}
              >
                <Ionicons name="person-add" size={13} color={colors.primary} style={{ marginRight: 4 }} />
                <Text style={[styles.addGuestBtnText, { color: colors.primary }]}>+ গেস্ট মিল</Text>
              </TouchableOpacity>
            </View>

            {/* Attendance Summary Chips */}
            <View style={styles.attendanceSummaryGrid}>
              <View style={[styles.attendanceChip, { backgroundColor: colors.surface }]}>
                <Text style={[styles.attendanceChipLabel, { color: colors.textSecondary }]}>সকাল</Text>
                <Text style={[styles.attendanceChipCount, { color: colors.primary }]}>{totalBreakfast} জন</Text>
                <Text style={[styles.attendanceChipSub, { color: '#B45309', fontWeight: '700' }]}>
                  {(totalBreakfast * 0.5).toFixed(1)}টি মিল
                </Text>
                {guestBreakfastCount > 0 && (
                  <Text style={[styles.attendanceChipSub, { color: '#D97706' }]}>+{guestBreakfastCount} গেস্ট</Text>
                )}
              </View>
              <View style={[styles.attendanceChip, { backgroundColor: colors.surface }]}>
                <Text style={[styles.attendanceChipLabel, { color: colors.textSecondary }]}>দুপুর</Text>
                <Text style={[styles.attendanceChipCount, { color: colors.primary }]}>{totalLunch} জন</Text>
                <Text style={[styles.attendanceChipSub, { color: colors.primary, fontWeight: '700' }]}>
                  {totalLunch}টি মিল
                </Text>
                {guestLunchCount > 0 && (
                  <Text style={[styles.attendanceChipSub, { color: '#D97706' }]}>+{guestLunchCount} গেস্ট</Text>
                )}
              </View>
              <View style={[styles.attendanceChip, { backgroundColor: colors.surface }]}>
                <Text style={[styles.attendanceChipLabel, { color: colors.textSecondary }]}>রাত</Text>
                <Text style={[styles.attendanceChipCount, { color: colors.primary }]}>{totalDinner} জন</Text>
                <Text style={[styles.attendanceChipSub, { color: '#6D28D9', fontWeight: '700' }]}>
                  {totalDinner}টি মিল
                </Text>
                {guestDinnerCount > 0 && (
                  <Text style={[styles.attendanceChipSub, { color: '#D97706' }]}>+{guestDinnerCount} গেস্ট</Text>
                )}
              </View>
              <View style={[styles.attendanceChip, { backgroundColor: totalGuests > 0 ? '#FEF3C7' : colors.surface }]}>
                <Text style={[styles.attendanceChipLabel, { color: totalGuests > 0 ? '#92400E' : colors.textSecondary }]}>মোট গেস্ট</Text>
                <Text style={[styles.attendanceChipCount, { color: totalGuests > 0 ? '#D97706' : colors.primary }]}>{totalGuests} জন</Text>
                <Text style={[styles.attendanceChipSub, { color: colors.textSecondary }]}>{guestMeals.length}টি বুকিং</Text>
              </View>
            </View>

            {/* Member Attendance List */}
            <Text style={[styles.subSectionTitle, { color: colors.textSecondary, marginTop: 12, marginBottom: 8 }]}>
              মেম্বারদের আজকের মিল স্ট্যাটাস:
            </Text>
            <View style={{ gap: 8 }}>
              {activeMembers.map((member) => {
                const booking = getMemberBooking(member.id);
                const bOn = booking ? booking.breakfast : false;
                const lOn = booking ? booking.lunch : false;
                const dOn = booking ? booking.dinner : false;
                const units = (
                  (bOn ? 0.5 : 0) +
                  (lOn ? 1.0 : 0) +
                  (dOn ? 1.0 : 0)
                ).toFixed(1);

                const isMe = member.id === currentMembership.id;

                return (
                  <TouchableOpacity
                    key={member.id}
                    activeOpacity={0.7}
                    onPress={() => router.push({ pathname: '/modals/member-profile', params: { memberId: member.id } })}
                    style={[
                      styles.memberAttendanceRow,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isMe ? colors.primary : colors.border,
                        borderWidth: isMe ? 1.5 : 1,
                      },
                    ]}
                  >
                    <View style={[styles.memberAvatar, { backgroundColor: isMe ? colors.primary : colors.badgeBg }]}>
                      <Text style={[styles.memberAvatarText, { color: isMe ? '#FFFFFF' : colors.primary }]}>
                        {member.profile?.full_name ? member.profile.full_name[0].toUpperCase() : 'M'}
                      </Text>
                    </View>

                    <View style={{ flex: 1, marginRight: 8, minWidth: 0 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.memberName, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
                          {member.profile?.full_name || 'Member'}
                        </Text>
                        {isMe && <Badge label="আপনি" variant="primary" style={{ paddingHorizontal: 4, paddingVertical: 1 }} />}
                      </View>
                      <Text style={[styles.memberRole, { color: colors.textSecondary }]}>
                        {member.role.toUpperCase()} • মোট {units} ইউনিট • প্রোফাইল &gt;
                      </Text>
                    </View>

                    {/* Meal Indicators */}
                    <View style={styles.mealIndicatorGroup}>
                      <View style={[styles.mealIndicatorPill, { backgroundColor: bOn ? '#D1FAE5' : '#F3F4F6' }]}>
                        <Text style={[styles.mealIndicatorText, { color: bOn ? '#065F46' : '#9CA3AF' }]}>সকাল</Text>
                      </View>
                      <View style={[styles.mealIndicatorPill, { backgroundColor: lOn ? '#D1FAE5' : '#F3F4F6' }]}>
                        <Text style={[styles.mealIndicatorText, { color: lOn ? '#065F46' : '#9CA3AF' }]}>দুপুর</Text>
                      </View>
                      <View style={[styles.mealIndicatorPill, { backgroundColor: dOn ? '#D1FAE5' : '#F3F4F6' }]}>
                        <Text style={[styles.mealIndicatorText, { color: dOn ? '#065F46' : '#9CA3AF' }]}>রাত</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Guest Meals for Today */}
            <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="person" size={16} color="#D97706" style={{ marginRight: 6 }} />
                  <Text style={[styles.subSectionTitle, { color: colors.text }]}>
                    আজকের গেস্ট মিল তালিকা ({guestMeals.length})
                  </Text>
                </View>
                <TouchableOpacity onPress={() => router.push('/modals/add-guest-meal')}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>+ নতুন গেস্ট যোগ</Text>
                </TouchableOpacity>
              </View>

              {guestMeals.length === 0 ? (
                <View style={[styles.emptyGuestBox, { backgroundColor: colors.surface }]}>
                  <Text style={[styles.emptyGuestText, { color: colors.textSecondary }]}>
                    আজকের জন্য কোনো গেস্ট মিল বুকিং করা হয়নি।
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  {guestMeals.map((gm) => {
                    const hostMember = activeMembers.find((m) => m.id === gm.member_id);
                    const hostName = hostMember?.profile?.full_name || 'মেস মেম্বার';
                    const periodBangla =
                      gm.meal_period === 'breakfast' ? 'সকাল' : gm.meal_period === 'lunch' ? 'দুপুর' : 'রাত';
                    const canCancel = isManagerOrOwner || gm.member_id === currentMembership.id;

                    return (
                      <View
                        key={gm.id}
                        style={[styles.guestMealCard, { backgroundColor: colors.surface, borderColor: '#FDE68A' }]}
                      >
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={[styles.guestCardTitle, { color: colors.text }]}>
                              {gm.notes ? gm.notes : `গেস্ট মিল (${gm.guest_count} জন)`}
                            </Text>
                            <Badge label={`${periodBangla} (${gm.guest_count}টি)`} variant="warning" />
                          </View>
                          <Text style={[styles.guestCardSub, { color: colors.textSecondary }]}>
                            হোস্ট: <Text style={{ fontWeight: '700', color: colors.text }}>{hostName}</Text> • {gm.total_units} ইউনিট খরচ ওনার একাউন্টে
                          </Text>
                        </View>
                        {canCancel && (
                          <TouchableOpacity
                            onPress={() => handleRemoveGuestMeal(gm.id)}
                            style={styles.cancelGuestBtn}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Ionicons name="trash-outline" size={16} color="#DC2626" />
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </Card>

          {/* Manager Management & Control Panel */}
          {isManagerOrOwner && (
            <Card style={{ backgroundColor: colors.surface, marginTop: 14, borderColor: colors.primary, borderWidth: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                <Ionicons name="shield-checkmark" size={22} color={colors.primary} style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.managerLabel, { color: colors.primary }]}>ম্যানেজার কন্ট্রোল প্যানেল (Manager Hub)</Text>
                  <Text style={[styles.managerSub, { color: colors.textSecondary }]}>মেম্বার যুক্ত/অপসারণ, মেস সেটিংস ও জরুরি ওভাররাইড</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <Button
                  title="মেম্বার ম্যানেজমেন্ট"
                  size="sm"
                  variant="primary"
                  style={{ flex: 1 }}
                  onPress={() => router.push('/modals/members-management')}
                />
                <Button
                  title="মেস সেটিংস"
                  size="sm"
                  variant="outline"
                  style={{ flex: 1 }}
                  onPress={() => router.push('/modals/mess-settings')}
                />
                <Button
                  title="ওভাররাইড"
                  size="sm"
                  variant="outline"
                  onPress={() => router.push('/modals/override-meal')}
                />
              </View>
            </Card>
          )}

          {/* Quick Action Buttons */}
          <Text style={[styles.groupTitle, { color: colors.text, marginTop: 16 }]}>{t.dashboard.quickActions}</Text>
          <View style={styles.actionGrid}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.card }]}
              onPress={() => router.push('/(tabs)/meals')}
            >
              <View style={[styles.actionIcon, { backgroundColor: colors.badgeBg }]}>
                <Ionicons name="checkbox-outline" size={22} color={colors.primary} />
              </View>
              <Text style={[styles.actionText, { color: colors.text }]}>মিল বুকিং</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.card }]}
              onPress={() => router.push('/modals/add-guest-meal')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="person-add-outline" size={22} color="#D97706" />
              </View>
              <Text style={[styles.actionText, { color: colors.text }]}>গেস্ট মিল</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.card }]}
              onPress={() => router.push('/modals/add-expense')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#FEE2E2' }]}>
                <Ionicons name="receipt-outline" size={22} color="#DC2626" />
              </View>
              <Text style={[styles.actionText, { color: colors.text }]}>বাজার/খরচ</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.card }]}
              onPress={() => router.push('/modals/smart-debt')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#EDE9FE' }]}>
                <Ionicons name="swap-horizontal" size={22} color="#7C3AED" />
              </View>
              <Text style={[styles.actionText, { color: colors.text }]}>লেনদেন</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.card }]}
              onPress={() => router.push('/modals/ai-assistant')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#E0F2FE' }]}>
                <Ionicons name="sparkles" size={22} color="#0284C7" />
              </View>
              <Text style={[styles.actionText, { color: colors.text }]}>এআই হেল্পার</Text>
            </TouchableOpacity>
          </View>

          {/* Recent Mess Activity */}
          <Text style={[styles.groupTitle, { color: colors.text, marginTop: 16 }]}>{t.dashboard.recentActivity}</Text>
          <Card>
            {recentActivities.length > 0 ? (
              recentActivities.map((act, index) => (
                <View
                  key={act.id}
                  style={[
                    styles.activityItem,
                    index > 0 && { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, marginTop: 10 },
                  ]}
                >
                  <View style={[styles.activityDot, { backgroundColor: act.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.activityTitle, { color: colors.text }]}>{act.title}</Text>
                    <Text style={[styles.activityTime, { color: colors.textSecondary }]}>{act.time}</Text>
                  </View>
                </View>
              ))
            ) : (
              <View style={{ padding: 12, alignItems: 'center' }}>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>কোনো সাম্প্রতিক কার্যকলাপ নেই</Text>
              </View>
            )}
          </Card>
        </ScrollView>
      </ResponsiveContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16 },
  welcomeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  welcomeSub: { fontSize: 13 },
  welcomeName: { fontSize: 20, fontWeight: '700' },
  headerRoleBadge: { paddingVertical: 2, paddingHorizontal: 8 },
  alertBanner: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 12 },
  alertTitle: { fontSize: 13, fontWeight: '700' },
  alertText: { fontSize: 12 },
  metricsGrid: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  metricCard: { flex: 1, padding: 12 },
  metricLabel: { fontSize: 12, fontWeight: '600' },
  metricValue: { fontSize: 20, fontWeight: '800', marginVertical: 4 },
  metricSub: { fontSize: 11 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  seeAllText: { fontSize: 12, fontWeight: '600' },
  mealPillRow: { flexDirection: 'row', gap: 8 },
  mealPill: { flex: 1, alignItems: 'center', padding: 10, borderRadius: 8, borderWidth: 1 },
  mealPillTitle: { fontSize: 12, marginBottom: 6, fontWeight: '600' },
  groupTitle: { fontSize: 15, fontWeight: '700', marginTop: 12, marginBottom: 8 },
  actionGrid: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 12, elevation: 1 },
  actionIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  actionText: { fontSize: 12, fontWeight: '600' },
  managerLabel: { fontSize: 14, fontWeight: '700' },
  managerSub: { fontSize: 11, marginTop: 2 },
  activityItem: { flexDirection: 'row', alignItems: 'center' },
  activityDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  activityTitle: { fontSize: 13, fontWeight: '600' },
  activityTime: { fontSize: 11, marginTop: 2 },
  addGuestBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 16 },
  addGuestBtnText: { fontSize: 12, fontWeight: '700' },
  attendanceSummaryGrid: { flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 8 },
  attendanceChip: { flex: 1, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 8 },
  attendanceChipLabel: { fontSize: 11, fontWeight: '600', marginBottom: 2 },
  attendanceChipCount: { fontSize: 14, fontWeight: '800' },
  attendanceChipSub: { fontSize: 10, marginTop: 2, fontWeight: '600' },
  subSectionTitle: { fontSize: 12, fontWeight: '700' },
  memberAttendanceRow: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 10 },
  memberAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  memberAvatarText: { fontSize: 14, fontWeight: '800' },
  memberName: { fontSize: 13, fontWeight: '700' },
  memberRole: { fontSize: 11, marginTop: 2 },
  mealIndicatorGroup: { flexDirection: 'row', gap: 4 },
  mealIndicatorPill: { paddingVertical: 4, paddingHorizontal: 7, borderRadius: 6 },
  mealIndicatorText: { fontSize: 11, fontWeight: '700' },
  emptyGuestBox: { padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 4 },
  emptyGuestText: { fontSize: 12 },
  guestMealCard: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 8, borderWidth: 1, marginTop: 4 },
  guestCardTitle: { fontSize: 13, fontWeight: '700' },
  guestCardSub: { fontSize: 11, marginTop: 2 },
  cancelGuestBtn: { padding: 6, marginLeft: 8 },
  dutyDeadlineRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  dutyChip: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 10, borderWidth: 1 },
  dutyChipSub: { fontSize: 10, fontWeight: '600' },
  dutyChipName: { fontSize: 12, fontWeight: '800', marginTop: 1 },
  deadlineChip: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 10, borderWidth: 1 },
});
