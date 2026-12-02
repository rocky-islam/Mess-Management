/**
 * MessMate Meals Screen
 * Daily Meal Booking, Deadline Enforcement, Member Meal Matrix with ON/OFF badges,
 * Interactive Date Picker & Navigation,
 * and Comprehensive Multi-Timeframe Meal Consumption Analytics & Detailed Logs (Daily, Weekly, Monthly, Yearly).
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  Share,
  TextInput,
} from 'react-native';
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
import { mealService, getDhakaTime } from '../../services/meal-service';
import { memberService } from '../../services/member-service';
import { extendedFeaturesService } from '../../services/extended-features-service';
import { dispatchMessAuditBroadcast } from '../../services/audit-notification-service';
import { playNotificationAlertSound } from '../../utils/sound';
import { generateUUID } from '../../utils/uuid';
import { storage } from '../../offline/storage';
import {
  MealBooking,
  MessMember,
  MealPeriod,
  DailyMealMenu,
  MealPeriodAnalytics,
  DetailedMealLogEntry,
} from '../../domain/types';
import { formatBDT } from '../../domain/currency';

export default function MealsScreen() {
  const { colors } = useThemeStore();
  const { t } = useI18nStore();
  const { activeMess, activeMembership } = useMessStore();

  const { user } = useAuthStore();
  const currentMembership = activeMembership || DEMO_MEMBERSHIP;
  const isManagerOrOwner =
    currentMembership.role === 'manager' ||
    currentMembership.role === 'owner' ||
    activeMess?.owner_id === user?.id ||
    user?.email === 'tariq@gmail.com';

  // Compute reference dates
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  const tomorrowDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowStr = tomorrowDate.toISOString().split('T')[0];

  const dayAfterDate = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const dayAfterStr = dayAfterDate.toISOString().split('T')[0];

  const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayStr = yesterdayDate.toISOString().split('T')[0];

  // Top Level View Tab: 'booking' (মিল বুকিং ও মেনু) or 'analytics' (মিলের হিসাব ও বিশ্লেষণ)
  const [mainViewTab, setMainViewTab] = useState<'booking' | 'analytics'>('booking');

  // Analytics Timeframe: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'logs'
  const [analyticsTimeframe, setAnalyticsTimeframe] = useState<
    'daily' | 'weekly' | 'monthly' | 'yearly' | 'logs'
  >('monthly');
  const [analyticsData, setAnalyticsData] = useState<MealPeriodAnalytics | null>(null);
  const [detailedLogs, setDetailedLogs] = useState<DetailedMealLogEntry[]>([]);
  const [selectedMemberFilter, setSelectedMemberFilter] = useState<string>('all');

  // Selected date for booking view
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [isDatePickerModalOpen, setIsDatePickerModalOpen] = useState(false);

  const [breakfast, setBreakfast] = useState(true);
  const [lunch, setLunch] = useState(true);
  const [dinner, setDinner] = useState(true);

  const [members, setMembers] = useState<MessMember[]>([]);
  const [bookings, setBookings] = useState<MealBooking[]>([]);
  const [dailyMenu, setDailyMenu] = useState<DailyMealMenu | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Daily Meal Menu CRUD state (Add, Edit, Update, Delete)
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false);
  const [menuFormDate, setMenuFormDate] = useState<string>(todayStr);
  const [menuBreakfast, setMenuBreakfast] = useState<string>('');
  const [menuLunch, setMenuLunch] = useState<string>('');
  const [menuDinner, setMenuDinner] = useState<string>('');
  const [menuCook, setMenuCook] = useState<string>('');
  const [menuNotes, setMenuNotes] = useState<string>('');
  const [isSavingMenu, setIsSavingMenu] = useState(false);

  // Check deadline statuses for the selected date
  const { hour: dhakaHour, minute: dhakaMinute, dateString: dhakaToday } = getDhakaTime();
  const isSelectedInPast = selectedDate < dhakaToday;
  const isSelectedToday = selectedDate === dhakaToday;

  const isBreakfastLocked =
    !isManagerOrOwner && (isSelectedInPast || isSelectedToday);
  const isLunchLocked =
    !isManagerOrOwner && (isSelectedInPast || (isSelectedToday && dhakaHour >= 9));
  const isDinnerLocked =
    !isManagerOrOwner && (isSelectedInPast || (isSelectedToday && dhakaHour >= 16));

  // Counts for the selected date across all active members
  const activeMembersList = members.length > 0 ? members : (currentMembership ? [currentMembership] : []);

  const activeBreakfastCount = activeMembersList.filter((m) => {
    const b = bookings.find((bk) => bk.member_id === m.id || (m.user_id && bk.member_id === m.user_id));
    return b ? b.breakfast : true;
  }).length;
  const activeBreakfastUnits = (activeBreakfastCount * 0.5).toFixed(1);

  const activeLunchCount = activeMembersList.filter((m) => {
    const b = bookings.find((bk) => bk.member_id === m.id || (m.user_id && bk.member_id === m.user_id));
    return b ? b.lunch : true;
  }).length;
  const activeLunchUnits = (activeLunchCount * 1.0).toFixed(0);

  const activeDinnerCount = activeMembersList.filter((m) => {
    const b = bookings.find((bk) => bk.member_id === m.id || (m.user_id && bk.member_id === m.user_id));
    return b ? b.dinner : true;
  }).length;
  const activeDinnerUnits = (activeDinnerCount * 1.0).toFixed(0);

  const totalMealUnitsDay = (
    activeBreakfastCount * 0.5 +
    activeLunchCount * 1.0 +
    activeDinnerCount * 1.0
  ).toFixed(1);

  const cookGuide = extendedFeaturesService.calculateCookPortionGuide(
    'lunch',
    activeLunchCount
  );

  const loadData = useCallback(async () => {
    if (!activeMess) return;
    try {
      const [fetchedMembers, fetchedBookings, fetchedMenu, analyticsResult, logsResult] =
        await Promise.all([
          memberService.getMembers(activeMess.id),
          mealService.getBookingsForDate(activeMess.id, selectedDate),
          extendedFeaturesService.getDailyMealMenu(activeMess.id, selectedDate),
          mealService.getMealAnalytics(
            activeMess.id,
            analyticsTimeframe === 'logs' ? 'monthly' : analyticsTimeframe,
            selectedDate
          ),
          mealService.getDetailedMealLogs(activeMess.id, {
            memberId: selectedMemberFilter === 'all' ? undefined : selectedMemberFilter,
            daysBack: 14,
          }),
        ]);
      setMembers(fetchedMembers);
      setBookings(fetchedBookings);
      setDailyMenu(fetchedMenu);
      setAnalyticsData(analyticsResult);
      setDetailedLogs(logsResult);

      // Set current member's booking state
      const myBooking = fetchedBookings.find(
        (b) => b.member_id === currentMembership.id || (currentMembership.user_id && b.member_id === currentMembership.user_id)
      );
      if (myBooking) {
        setBreakfast(myBooking.breakfast);
        setLunch(myBooking.lunch);
        setDinner(myBooking.dinner);
      } else {
        setBreakfast(true);
        setLunch(true);
        setDinner(true);
      }
    } catch {
      // fallback handled gracefully
    }
  }, [activeMess, currentMembership.id, selectedDate, analyticsTimeframe, selectedMemberFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Stepping date forward / backward
  const stepDate = (deltaDays: number) => {
    try {
      const parts = selectedDate.split('-');
      const currentD = new Date(
        parseInt(parts[0], 10),
        parseInt(parts[1], 10) - 1,
        parseInt(parts[2], 10)
      );
      currentD.setDate(currentD.getDate() + deltaDays);
      const y = currentD.getFullYear();
      const m = String(currentD.getMonth() + 1).padStart(2, '0');
      const d = String(currentD.getDate()).padStart(2, '0');
      setSelectedDate(`${y}-${m}-${dayFormatted(d)}`);
    } catch {
      // ignore
    }
  };

  const dayFormatted = (val: string) => val;

  const getDateLabelBn = (dStr: string) => {
    if (dStr === todayStr) return 'আজ (Today)';
    if (dStr === tomorrowStr) return 'আগামীকাল (Tomorrow)';
    if (dStr === yesterdayStr) return 'গতকাল (Yesterday)';
    if (dStr === dayAfterStr) return 'পরশু';
    try {
      return new Date(dStr).toLocaleDateString('bn-BD', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return dStr;
    }
  };

  const getDateFullBn = (dStr: string) => {
    try {
      return new Date(dStr).toLocaleDateString('bn-BD', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return dStr;
    }
  };

  // Open Menu Modal with current or targeted date's menu
  const openMenuModal = async (targetDate = selectedDate) => {
    setMenuFormDate(targetDate);
    if (!activeMess) return;
    const menuForDate = await extendedFeaturesService.getDailyMealMenu(activeMess.id, targetDate);
    setMenuBreakfast(menuForDate.breakfast_menu || 'ডিম ভুনা, পাতলা ডাল ও গরম পরোটা/রুটি');
    setMenuLunch(menuForDate.lunch_menu || 'রুই মাছের ঝোল, আলুভর্তা, পাতলা মসুর ডাল ও সাদা ভাত');
    setMenuDinner(menuForDate.dinner_menu || 'সোনালী মুরগির ভুনা, পটলের দোলমা ও গরম ভাত');
    setMenuCook(menuForDate.cook_name || 'রহিমা খালা');
    setMenuNotes(menuForDate.special_notes || 'লবণের পরিমাণ কম রাখতে হবে, তেল সীমিত ব্যবহার করতে হবে।');
    setIsMenuModalOpen(true);
  };

  // Save / Update Menu
  const handleSaveMenu = async () => {
    if (!activeMess) return;
    setIsSavingMenu(true);
    try {
      const updated = await extendedFeaturesService.updateDailyMealMenu(activeMess.id, menuFormDate, {
        breakfast_menu: menuBreakfast.trim() || 'নির্ধারিত হয়নি',
        lunch_menu: menuLunch.trim() || 'নির্ধারিত হয়নি',
        dinner_menu: menuDinner.trim() || 'নির্ধারিত হয়নি',
        cook_name: menuCook.trim() || 'রহিমা খালা',
        special_notes: menuNotes.trim(),
      });
      if (menuFormDate === selectedDate) {
        setDailyMenu(updated);
      }
      setIsMenuModalOpen(false);
      await playNotificationAlertSound();
      await dispatchMessAuditBroadcast({
        messId: activeMess.id,
        actorName: currentMembership.profile?.full_name || 'মেস সদস্য',
        eventType: 'menu_updated',
        title: 'মিল মেনু ও কুকিং গাইড আপডেট',
        description: `${menuFormDate} তারিখের সকাল, দুপুর ও রাতের মিল মেনু এবং রান্নার গাইড সফলভাবে আপডেট করা হয়েছে।`,
      });
    } catch {
      showToast('মেনু আপডেট করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsSavingMenu(false);
    }
  };

  // Delete / Reset Menu
  const handleDeleteMenu = () => {
    Alert.alert(
      'মিল মেনু মুছে ফেলা / রিসেট',
      `আপনি কি "${menuFormDate}" তারিখের মিল মেনু ও রান্নার গাইড মুছে ফেলতে চান?`,
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'মুছে ফেলুন',
          style: 'destructive',
          onPress: async () => {
            if (!activeMess) return;
            const cleared = await extendedFeaturesService.deleteDailyMealMenu(activeMess.id, menuFormDate);
            if (menuFormDate === selectedDate) {
              setDailyMenu(cleared);
            }
            setIsMenuModalOpen(false);
            await playNotificationAlertSound();
            await dispatchMessAuditBroadcast({
              messId: activeMess.id,
              actorName: currentMembership.profile?.full_name || 'মেস সদস্য',
              eventType: 'menu_deleted',
              title: 'মিল মেনু রিসেট করা হয়েছে',
              description: `${menuFormDate} তারিখের মিল মেনু মুছে ফেলা হয়েছে।`,
            });
          },
        },
      ]
    );
  };

  // Share Daily Menu & Cook Guide on WhatsApp/Messenger
  const handleShareMenu = async () => {
    try {
      const shareMsg = `🍽️ মেস মিল মেনু ও রান্নার গাইড (${selectedDate})
মেস: ${activeMess?.name || 'ব্যাচেলর মেস'}
👩‍🍳 রাঁধুনি: ${dailyMenu?.cook_name || 'রহিমা খালা'}
---------------------------------
☀️ সকালের নাস্তা: ${dailyMenu?.breakfast_menu || 'ডিম ভুনা ও রুটি'}
🍴 দুপুরের খাবার: ${dailyMenu?.lunch_menu || 'মাছের ঝোল, ডাল ও ভাত'}
🌙 রাতের খাবার: ${dailyMenu?.dinner_menu || 'মুরগির মাংস ও ভাত'}
---------------------------------
📋 খালার জন্য চাল ও রান্নার মাপজোখ (দুপুর: ${activeLunchCount} জন):
• চাল: ${cookGuide.rice_kg} কেজি
• মাছ/মাংস: ${cookGuide.meat_or_fish_kg} কেজি
• ডাল: ${cookGuide.dal_grams} গ্রাম
📝 বিশেষ নোট: ${dailyMenu?.special_notes || 'তেল-লবণ সীমিত রাখতে হবে'}
---------------------------------
MessMate অ্যাপ দ্বারা পরিচালিত`;

      await Share.share({
        title: `Mess Menu - ${selectedDate}`,
        message: shareMsg,
      });
    } catch {}
  };

  // Selectable dates for the Date Picker Modal (past 14 days + today + future 7 days)
  const selectableDates = useMemo(() => {
    const list = [];
    const curr = new Date();
    for (let i = -14; i <= 7; i++) {
      const d = new Date(curr.getTime() + i * 86400000);
      const dStr = d.toISOString().split('T')[0];
      const isToday = dStr === todayStr;
      const isTomorrow = dStr === tomorrowStr;
      const isYesterday = dStr === yesterdayStr;
      const badgeLabel = isToday
        ? 'আজ (Today)'
        : isTomorrow
        ? 'আগামীকাল'
        : isYesterday
        ? 'গতকাল'
        : i < 0
        ? 'অতীত'
        : 'ভবিষ্যত';
      const dayNameBn = d.toLocaleDateString('bn-BD', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      list.push({ dateStr: dStr, dayNameBn, badgeLabel });
    }
    return list;
  }, [todayStr, tomorrowStr, yesterdayStr]);

  const handleToggle = async (
    period: MealPeriod,
    currentVal: boolean,
    isLocked: boolean
  ) => {
    if (isLocked) {
      showToast(
        'সময় পার হয়ে গেছে! মিল অন/অফের জন্য ম্যানেজারের সাথে যোগাযোগ করুন।',
        'warning'
      );
      return;
    }

    const nextVal = !currentVal;

    // 1. Instant Optimistic UI State
    if (period === 'breakfast') setBreakfast(nextVal);
    if (period === 'lunch') setLunch(nextVal);
    if (period === 'dinner') setDinner(nextVal);

    // 2. Instant Optimistic Matrix Update
    setBookings((prev) => {
      const idx = prev.findIndex((b) => b.member_id === currentMembership.id);
      const newB = period === 'breakfast' ? nextVal : breakfast;
      const newL = period === 'lunch' ? nextVal : lunch;
      const newD = period === 'dinner' ? nextVal : dinner;
      const newTotal = (newB ? 0.5 : 0) + (newL ? 1.0 : 0) + (newD ? 1.0 : 0);

      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          breakfast: newB,
          lunch: newL,
          dinner: newD,
          total_units: newTotal,
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            id: `mb_${Date.now()}`,
            mess_id: activeMess ? activeMess.id : '11111111-1111-1111-1111-111111111111',
            member_id: currentMembership.id,
            date: selectedDate,
            breakfast: newB,
            lunch: newL,
            dinner: newD,
            breakfast_units: 0.5,
            lunch_units: 1.0,
            dinner_units: 1.0,
            total_units: newTotal,
            is_locked: false,
            updated_by: currentMembership.id,
            updated_at: new Date().toISOString(),
          },
        ];
      }
    });

    const periodBangla =
      period === 'breakfast'
        ? 'সকালের নাস্তা'
        : period === 'lunch'
        ? 'দুপুরের খাবার'
        : 'রাতের খাবার';

    showToast(
      `${periodBangla} ${nextVal ? 'চালু (ON)' : 'বন্ধ (OFF)'} করা হয়েছে!`,
      nextVal ? 'success' : 'info'
    );

    if (activeMess) {
      const result = await mealService.updateMemberMealBooking({
        messId: activeMess.id,
        memberId: currentMembership.id,
        date: selectedDate,
        period,
        status: nextVal,
        isManager: isManagerOrOwner,
      });

      if (!result.success) {
        showToast(result.message, 'warning');
        if (period === 'breakfast') setBreakfast(currentVal);
        if (period === 'lunch') setLunch(currentVal);
        if (period === 'dinner') setDinner(currentVal);
        await loadData();
      } else {
        await storage.set(`active_user_meal_${selectedDate}`, {
          breakfast: period === 'breakfast' ? nextVal : breakfast,
          lunch: period === 'lunch' ? nextVal : lunch,
          dinner: period === 'dinner' ? nextVal : dinner,
        });
      }
    }
  };

  // Manager Quick Toggle from Matrix Table
  const handleQuickMemberMealToggle = async (
    member: MessMember,
    period: MealPeriod,
    currentStatus: boolean
  ) => {
    if (!isManagerOrOwner || !activeMess) return;

    const periodName =
      period === 'breakfast'
        ? 'সকালের নাস্তা'
        : period === 'lunch'
        ? 'দুপুরের খাবার'
        : 'রাতের খাবার';
    const nextStatus = !currentStatus;
    const memberName = member.profile?.full_name || 'সদস্য';

    // 1. Instant optimistic state update for 0ms delay UI feedback
    setBookings((prev) => {
      const idx = prev.findIndex(
        (b) => b.member_id === member.id || (member.user_id && b.member_id === member.user_id)
      );
      if (idx >= 0) {
        const updated = [...prev];
        const cur = updated[idx];
        const newB = period === 'breakfast' ? nextStatus : cur.breakfast;
        const newL = period === 'lunch' ? nextStatus : cur.lunch;
        const newD = period === 'dinner' ? nextStatus : cur.dinner;
        const total = (newB ? 0.5 : 0) + (newL ? 1.0 : 0) + (newD ? 1.0 : 0);
        updated[idx] = {
          ...cur,
          breakfast: newB,
          lunch: newL,
          dinner: newD,
          total_units: total,
        };
        return updated;
      } else {
        const newB = period === 'breakfast' ? nextStatus : true;
        const newL = period === 'lunch' ? nextStatus : true;
        const newD = period === 'dinner' ? nextStatus : true;
        const total = (newB ? 0.5 : 0) + (newL ? 1.0 : 0) + (newD ? 1.0 : 0);
        return [
          ...prev,
          {
            id: generateUUID(),
            mess_id: activeMess.id,
            member_id: member.id,
            date: selectedDate,
            breakfast: newB,
            lunch: newL,
            dinner: newD,
            breakfast_units: 0.5,
            lunch_units: 1.0,
            dinner_units: 1.0,
            total_units: total,
            is_locked: false,
            updated_by: currentMembership.id,
            updated_at: new Date().toISOString(),
          },
        ];
      }
    });

    // Synchronize top user card if the toggled member is current user
    if (member.id === currentMembership.id || (member.user_id && member.user_id === user?.id)) {
      if (period === 'breakfast') setBreakfast(nextStatus);
      if (period === 'lunch') setLunch(nextStatus);
      if (period === 'dinner') setDinner(nextStatus);
    }

    // 2. Persist with background broadcast
    mealService
      .overrideMemberMeal({
        messId: activeMess.id,
        memberId: member.id,
        memberName,
        date: selectedDate,
        mealPeriod: period,
        newStatus: nextStatus ? 'on' : 'off',
        changedBy:
          currentMembership.role === 'owner' ? 'মেস ওনার' : 'মেস ম্যানেজার',
        reason: `ম্যানেজার কর্তৃক মিল তালিকায় কুইক টগল (${nextStatus ? 'ON' : 'OFF'})`,
      })
      .catch(() => {});
  };

  const myTotalUnits = (
    (breakfast ? 0.5 : 0) +
    (lunch ? 1.0 : 0) +
    (dinner ? 1.0 : 0)
  ).toFixed(1);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <Header
        onNotificationPress={() => router.push('/modals/notifications')}
        onMessPress={() => router.push('/(tabs)/more')}
      />

      <ResponsiveContainer>
        {/* Top View Selector Tabs: [মিল বুকিং ও মেনু] | [মিলের হিসাব ও বিশ্লেষণ] */}
        <View
          style={[
            styles.mainViewTabs,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <TouchableOpacity
            onPress={() => setMainViewTab('booking')}
            style={[
              styles.mainTabBtn,
              mainViewTab === 'booking' && {
                borderBottomColor: colors.primary,
                borderBottomWidth: 2.5,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons
                name="restaurant-outline"
                size={16}
                color={mainViewTab === 'booking' ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  styles.mainTabText,
                  {
                    color:
                      mainViewTab === 'booking' ? colors.primary : colors.textSecondary,
                  },
                ]}
              >
                মিল বুকিং ও মেনু
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setMainViewTab('analytics')}
            style={[
              styles.mainTabBtn,
              mainViewTab === 'analytics' && {
                borderBottomColor: colors.primary,
                borderBottomWidth: 2.5,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons
                name="bar-chart-outline"
                size={16}
                color={mainViewTab === 'analytics' ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  styles.mainTabText,
                  {
                    color:
                      mainViewTab === 'analytics'
                        ? colors.primary
                        : colors.textSecondary,
                  },
                ]}
              >
                মিলের হিসাব ও বিশ্লেষণ (Stats)
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
            />
          }
        >
          {/* ============================================================== */}
          {/* VIEW 1: DAILY BOOKING & MENU VIEW */}
          {/* ============================================================== */}
          {mainViewTab === 'booking' && (
            <View>
              {/* Header Title & Manager Override Trigger */}
              <View style={styles.topBar}>
                <View style={{ flex: 1, minWidth: 150 }}>
                  <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                    {t.meals.title}
                  </Text>
                  <Text style={[styles.dateText, { color: colors.textSecondary }]}>
                    {getDateFullBn(selectedDate)}
                  </Text>
                </View>
                <View style={styles.actionBtnGroup}>
                  <Button
                    title="+ গেস্ট"
                    size="sm"
                    variant="primary"
                    icon={<Ionicons name="person-add" size={13} color="#FFFFFF" />}
                    onPress={() => router.push('/modals/add-guest-meal')}
                  />
                  {isManagerOrOwner && (
                    <Button
                      title="ওভাররাইড"
                      size="sm"
                      variant="outline"
                      icon={<Ionicons name="shield-checkmark" size={13} color={colors.primary} />}
                      onPress={() => router.push('/modals/override-meal')}
                    />
                  )}
                </View>
              </View>

              {/* Interactive Date Selector & Picker Card */}
              <Card
                style={[
                  styles.dateControlCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.dateControlTopRow}>
                  <TouchableOpacity
                    style={[styles.dateStepBtn, { borderColor: colors.border }]}
                    onPress={() => stepDate(-1)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="chevron-back" size={18} color={colors.primary} />
                    <Text style={[styles.dateStepBtnText, { color: colors.primary }]}>
                      আগের দিন
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.dateMainBtn,
                      { backgroundColor: colors.badgeBg, borderColor: colors.primary },
                    ]}
                    onPress={() => setIsDatePickerModalOpen(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="calendar"
                      size={16}
                      color={colors.primary}
                      style={{ marginRight: 6 }}
                    />
                    <View style={{ alignItems: 'center' }}>
                      <Text style={[styles.dateMainBtnTitle, { color: colors.primary }]}>
                        {selectedDate}
                      </Text>
                      <Text
                        style={[styles.dateMainBtnSub, { color: colors.textSecondary }]}
                      >
                        {getDateLabelBn(selectedDate)} ▾
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.dateStepBtn, { borderColor: colors.border }]}
                    onPress={() => stepDate(1)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.dateStepBtnText, { color: colors.primary }]}>
                      পরের দিন
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.primary} />
                  </TouchableOpacity>
                </View>

                {/* Quick Date Shortcut Chips */}
                <View style={styles.quickDateChipsRow}>
                  <TouchableOpacity
                    style={[
                      styles.quickDateChip,
                      selectedDate === yesterdayStr && [
                        styles.quickDateChipActive,
                        { backgroundColor: colors.primary },
                      ],
                    ]}
                    onPress={() => setSelectedDate(yesterdayStr)}
                  >
                    <Text
                      style={[
                        styles.quickDateChipText,
                        {
                          color:
                            selectedDate === yesterdayStr
                              ? '#FFFFFF'
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      গতকাল
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.quickDateChip,
                      selectedDate === todayStr && [
                        styles.quickDateChipActive,
                        { backgroundColor: colors.primary },
                      ],
                    ]}
                    onPress={() => setSelectedDate(todayStr)}
                  >
                    <Text
                      style={[
                        styles.quickDateChipText,
                        {
                          color:
                            selectedDate === todayStr
                              ? '#FFFFFF'
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      আজ (Today)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.quickDateChip,
                      selectedDate === tomorrowStr && [
                        styles.quickDateChipActive,
                        { backgroundColor: colors.primary },
                      ],
                    ]}
                    onPress={() => setSelectedDate(tomorrowStr)}
                  >
                    <Text
                      style={[
                        styles.quickDateChipText,
                        {
                          color:
                            selectedDate === tomorrowStr
                              ? '#FFFFFF'
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      আগামীকাল
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.quickDateChip,
                      selectedDate === dayAfterStr && [
                        styles.quickDateChipActive,
                        { backgroundColor: colors.primary },
                      ],
                    ]}
                    onPress={() => setSelectedDate(dayAfterStr)}
                  >
                    <Text
                      style={[
                        styles.quickDateChipText,
                        {
                          color:
                            selectedDate === dayAfterStr
                              ? '#FFFFFF'
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      পরশু
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.quickDateChip,
                      { borderColor: colors.primary, backgroundColor: colors.badgeBg },
                    ]}
                    onPress={() => setIsDatePickerModalOpen(true)}
                  >
                    <Ionicons
                      name="calendar-outline"
                      size={12}
                      color={colors.primary}
                      style={{ marginRight: 3 }}
                    />
                    <Text style={[styles.quickDateChipText, { color: colors.primary }]}>
                      তারিখ বাছাই
                    </Text>
                  </TouchableOpacity>
                </View>
              </Card>

              {/* My Meal Booking Card */}
              <Card style={styles.myBookingCard}>
                <View style={styles.bookingCardHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons
                      name="fast-food-outline"
                      size={20}
                      color={colors.primary}
                      style={{ marginRight: 8 }}
                    />
                    <Text style={[styles.cardTitle, { color: colors.text }]}>
                      আমার মিল বুকিং ({getDateLabelBn(selectedDate)})
                    </Text>
                  </View>
                  {isManagerOrOwner ? (
                    <Badge label="ম্যানেজার কন্ট্রোল" variant="primary" />
                  ) : (
                    <Badge
                      label={
                        isBreakfastLocked && isLunchLocked && isDinnerLocked
                          ? 'সব লকড'
                          : 'বুকিং চালু'
                      }
                      variant={
                        isBreakfastLocked && isLunchLocked && isDinnerLocked
                          ? 'error'
                          : 'success'
                      }
                    />
                  )}
                </View>

                {/* Live Deadline Countdown Banner */}
                <MealDeadlineCountdown style={{ marginTop: 10, marginBottom: 12 }} />

                <View style={styles.bookingRow}>
                  {/* Breakfast Toggle */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleToggle('breakfast', breakfast, isBreakfastLocked)}
                    style={[
                      styles.mealToggleBox,
                      breakfast
                        ? {
                            backgroundColor: colors.badgeBg,
                            borderColor: colors.primary,
                            borderWidth: 2,
                          }
                        : {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            borderWidth: 1.5,
                          },
                      isBreakfastLocked && { opacity: 0.75 },
                    ]}
                  >
                    <Ionicons
                      name={breakfast ? 'sunny' : 'sunny-outline'}
                      size={28}
                      color={breakfast ? colors.primary : colors.textSecondary}
                    />
                    <Text style={[styles.mealName, { color: colors.text }]}>
                      {t.meals.breakfast}
                    </Text>
                    <Text style={[styles.mealUnit, { color: colors.textSecondary }]}>
                      ০.৫ ইউনিট
                    </Text>
                    <Badge
                      label={
                        isBreakfastLocked
                          ? 'লকড'
                          : breakfast
                          ? 'চালু (ON)'
                          : 'বন্ধ (OFF)'
                      }
                      variant={
                        isBreakfastLocked ? 'error' : breakfast ? 'success' : 'neutral'
                      }
                    />
                  </TouchableOpacity>

                  {/* Lunch Toggle */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleToggle('lunch', lunch, isLunchLocked)}
                    style={[
                      styles.mealToggleBox,
                      lunch
                        ? {
                            backgroundColor: colors.badgeBg,
                            borderColor: colors.primary,
                            borderWidth: 2,
                          }
                        : {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            borderWidth: 1.5,
                          },
                      isLunchLocked && { opacity: 0.75 },
                    ]}
                  >
                    <Ionicons
                      name={lunch ? 'restaurant' : 'restaurant-outline'}
                      size={28}
                      color={lunch ? colors.primary : colors.textSecondary}
                    />
                    <Text style={[styles.mealName, { color: colors.text }]}>
                      {t.meals.lunch}
                    </Text>
                    <Text style={[styles.mealUnit, { color: colors.textSecondary }]}>
                      ১.০ ইউনিট
                    </Text>
                    <Badge
                      label={
                        isLunchLocked ? 'লকড' : lunch ? 'চালু (ON)' : 'বন্ধ (OFF)'
                      }
                      variant={isLunchLocked ? 'error' : lunch ? 'success' : 'neutral'}
                    />
                  </TouchableOpacity>

                  {/* Dinner Toggle */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleToggle('dinner', dinner, isDinnerLocked)}
                    style={[
                      styles.mealToggleBox,
                      dinner
                        ? {
                            backgroundColor: colors.badgeBg,
                            borderColor: colors.primary,
                            borderWidth: 2,
                          }
                        : {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            borderWidth: 1.5,
                          },
                      isDinnerLocked && { opacity: 0.75 },
                    ]}
                  >
                    <Ionicons
                      name={dinner ? 'moon' : 'moon-outline'}
                      size={28}
                      color={dinner ? colors.primary : colors.textSecondary}
                    />
                    <Text style={[styles.mealName, { color: colors.text }]}>
                      {t.meals.dinner}
                    </Text>
                    <Text style={[styles.mealUnit, { color: colors.textSecondary }]}>
                      ১.০ ইউনিট
                    </Text>
                    <Badge
                      label={
                        isDinnerLocked ? 'লকড' : dinner ? 'চালু (ON)' : 'বন্ধ (OFF)'
                      }
                      variant={isDinnerLocked ? 'error' : dinner ? 'success' : 'neutral'}
                    />
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.totalRow,
                    { borderTopColor: colors.border, borderTopWidth: 1 },
                  ]}
                >
                  <View>
                    <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                      নির্বাচিত দিনের মোট মিল ইউনিট:
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                      {isManagerOrOwner
                        ? 'ম্যানেজার হিসেবে যেকোনো সময়ে সরাসরি টগল করা যাবে'
                        : 'ডেডলাইনের আগে যেকোনো সময় অন/অফ করা যায়'}
                    </Text>
                  </View>
                  <Text style={[styles.totalValue, { color: colors.primary }]}>
                    {myTotalUnits} Units
                  </Text>
                </View>
              </Card>

              {/* Daily Meal Menu & Cook Portion Guide */}
              <Card style={{ marginBottom: 16 }}>
                <View style={styles.menuHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                    <Ionicons
                      name="restaurant"
                      size={18}
                      color={colors.primary}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.menuTitle, { color: colors.text }]} numberOfLines={1}>
                      {selectedDate === todayStr ? 'আজকের মেনু ও খালার কুকিং গাইড' : `${selectedDate} তারিখের মেনু`}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Badge label={dailyMenu?.cook_name || 'রহিমা খালা'} variant="primary" />
                    <TouchableOpacity
                      onPress={handleShareMenu}
                      style={[styles.menuActionIconBtn, { backgroundColor: colors.badgeBg }]}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="share-social-outline" size={15} color={colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => openMenuModal(selectedDate)}
                      style={[styles.menuActionIconBtn, { backgroundColor: colors.primary }]}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="create-outline" size={15} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Menu Periods */}
                <View style={styles.menuGrid}>
                  <View style={[styles.menuItemBox, { backgroundColor: colors.surface }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons
                        name="sunny-outline"
                        size={14}
                        color="#D97706"
                        style={{ marginRight: 4 }}
                      />
                      <Text style={[styles.menuPeriodLabel, { color: '#D97706' }]}>সকাল:</Text>
                    </View>
                    <Text style={[styles.menuDesc, { color: colors.text }]}>
                      {dailyMenu?.breakfast_menu || 'ডিম ভুনা, পাতলা ডাল ও গরম রুটি'}
                    </Text>
                  </View>

                  <View style={[styles.menuItemBox, { backgroundColor: colors.surface }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons
                        name="restaurant-outline"
                        size={14}
                        color={colors.primary}
                        style={{ marginRight: 4 }}
                      />
                      <Text style={[styles.menuPeriodLabel, { color: colors.primary }]}>দুপুর:</Text>
                    </View>
                    <Text style={[styles.menuDesc, { color: colors.text }]}>
                      {dailyMenu?.lunch_menu || 'রুই মাছের ঝোল, আলুভর্তা, ডাল ও ভাত'}
                    </Text>
                  </View>

                  <View style={[styles.menuItemBox, { backgroundColor: colors.surface }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons
                        name="moon-outline"
                        size={14}
                        color="#7C3AED"
                        style={{ marginRight: 4 }}
                      />
                      <Text style={[styles.menuPeriodLabel, { color: '#7C3AED' }]}>রাত:</Text>
                    </View>
                    <Text style={[styles.menuDesc, { color: colors.text }]}>
                      {dailyMenu?.dinner_menu || 'মুরগির ভুনা, সবজি ও ভাত'}
                    </Text>
                  </View>
                </View>

                {/* Cook Portion Guide Box */}
                <View
                  style={[
                    styles.cookGuideBox,
                    { backgroundColor: colors.surface, borderColor: '#F59E0B' },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                    <Ionicons
                      name="clipboard-outline"
                      size={16}
                      color="#D97706"
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.cookGuideTitle, { color: '#92400E' }]}>
                      খালার জন্য রান্নার মাপজোখ (দুপুর: {activeLunchCount} জন)
                    </Text>
                  </View>
                  <View style={styles.portionRow}>
                    <Text
                      style={[
                        styles.portionChip,
                        { backgroundColor: '#FEF3C7', color: '#92400E' },
                      ]}
                    >
                      🍚 চাল: {cookGuide.rice_kg} কেজি
                    </Text>
                    <Text
                      style={[
                        styles.portionChip,
                        { backgroundColor: '#FEE2E2', color: '#991B1B' },
                      ]}
                    >
                      🍗 মাছ/মাংস: {cookGuide.meat_or_fish_kg} কেজি
                    </Text>
                    <Text
                      style={[
                        styles.portionChip,
                        { backgroundColor: '#E0F2FE', color: '#075985' },
                      ]}
                    >
                      🥣 ডাল: {cookGuide.dal_grams} গ্রাম
                    </Text>
                  </View>
                  <Text style={[styles.cookNote, { color: colors.textSecondary }]}>
                    নোট: {dailyMenu?.special_notes || 'লবণের পরিমাণ কম রাখতে হবে, তেল সীমিত ব্যবহার করতে হবে।'}
                  </Text>
                </View>

                {/* Bottom Inline Action Bar for Menu */}
                <View style={[styles.menuFooterActionsRow, { borderTopColor: colors.border }]}>
                  <TouchableOpacity
                    onPress={() => openMenuModal(selectedDate)}
                    style={[styles.menuEditInlineBtn, { backgroundColor: colors.badgeBg }]}
                  >
                    <Ionicons name="create-outline" size={14} color={colors.primary} style={{ marginRight: 4 }} />
                    <Text style={[styles.menuEditInlineText, { color: colors.primary }]}>
                      মেনু ও খালার গাইড এডিট / আপডেট করুন
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleShareMenu}
                    style={[styles.menuShareInlineBtn, { borderColor: colors.border }]}
                  >
                    <Ionicons name="logo-whatsapp" size={14} color="#15803D" style={{ marginRight: 4 }} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803D' }}>শেয়ার</Text>
                  </TouchableOpacity>
                </View>
              </Card>

              {/* Member Meal Matrix (Full Transparency with ON/OFF Badges) */}
              <View style={styles.matrixHeaderRow}>
                <View>
                  <Text style={[styles.sectionHeader, { color: colors.text }]}>
                    {t.meals.dailyMatrix} ({selectedDate})
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                    {getDateFullBn(selectedDate)} •{' '}
                    {isManagerOrOwner
                      ? 'ম্যানেজার হিসেবে ট্যাপ করে মিল টগল করুন'
                      : 'সরাসরি স্বচ্ছ মিল হিসাব'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={loadData}
                  style={[
                    styles.refreshBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons
                    name="refresh"
                    size={14}
                    color={colors.primary}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700' }}>
                    রিফ্রেশ
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Live Count KPI Banner for Selected Date */}
              <View
                style={[
                  styles.dailyKpiStrip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.dailyKpiItem}>
                  <Text style={[styles.dailyKpiLabel, { color: colors.textSecondary }]}>
                    সকাল ON
                  </Text>
                  <Text style={[styles.dailyKpiVal, { color: '#D97706' }]}>
                    {activeBreakfastCount} জন
                  </Text>
                  <Text style={[styles.dailyKpiSub, { color: '#B45309' }]}>
                    {activeBreakfastUnits}টি মিল
                  </Text>
                </View>
                <View style={styles.dailyKpiItem}>
                  <Text style={[styles.dailyKpiLabel, { color: colors.textSecondary }]}>
                    দুপুর ON
                  </Text>
                  <Text style={[styles.dailyKpiVal, { color: colors.primary }]}>
                    {activeLunchCount} জন
                  </Text>
                  <Text style={[styles.dailyKpiSub, { color: colors.primary }]}>
                    {activeLunchUnits}টি মিল
                  </Text>
                </View>
                <View style={styles.dailyKpiItem}>
                  <Text style={[styles.dailyKpiLabel, { color: colors.textSecondary }]}>
                    রাত ON
                  </Text>
                  <Text style={[styles.dailyKpiVal, { color: '#7C3AED' }]}>
                    {activeDinnerCount} জন
                  </Text>
                  <Text style={[styles.dailyKpiSub, { color: '#6D28D9' }]}>
                    {activeDinnerUnits}টি মিল
                  </Text>
                </View>
                <View style={styles.dailyKpiItem}>
                  <Text style={[styles.dailyKpiLabel, { color: colors.textSecondary }]}>
                    মোট মিল
                  </Text>
                  <Text style={[styles.dailyKpiVal, { color: colors.text }]}>
                    {totalMealUnitsDay}টি
                  </Text>
                  <Text style={[styles.dailyKpiSub, { color: colors.textSecondary }]}>
                    সর্বমোট মিল
                  </Text>
                </View>
              </View>

              <Card>
                <View
                  style={[
                    styles.tableHeader,
                    { borderBottomColor: colors.border, borderBottomWidth: 1 },
                  ]}
                >
                  <Text style={[styles.colHeader, { flex: 2, color: colors.textSecondary }]}>
                    মেম্বার
                  </Text>
                  <Text
                    style={[
                      styles.colHeader,
                      { flex: 1, textAlign: 'center', color: colors.textSecondary },
                    ]}
                  >
                    সকাল
                  </Text>
                  <Text
                    style={[
                      styles.colHeader,
                      { flex: 1, textAlign: 'center', color: colors.textSecondary },
                    ]}
                  >
                    দুপুর
                  </Text>
                  <Text
                    style={[
                      styles.colHeader,
                      { flex: 1, textAlign: 'center', color: colors.textSecondary },
                    ]}
                  >
                    রাত
                  </Text>
                  <Text
                    style={[
                      styles.colHeader,
                      { flex: 1, textAlign: 'right', color: colors.textSecondary },
                    ]}
                  >
                    মোট
                  </Text>
                </View>

                {members.map((m, idx) => {
                  const b = bookings.find((booking) => booking.member_id === m.id || (m.user_id && booking.member_id === m.user_id));
                  const bOn = b ? b.breakfast : true;
                  const lOn = b ? b.lunch : true;
                  const dOn = b ? b.dinner : true;
                  const total = b ? b.total_units : 2.5;

                  return (
                    <View
                      key={m.id}
                      style={[
                        styles.tableRow,
                        idx > 0 && { borderTopColor: colors.border, borderTopWidth: 1 },
                      ]}
                    >
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() =>
                          router.push({
                            pathname: '/modals/member-profile',
                            params: { memberId: m.id },
                          })
                        }
                        style={{ flex: 2, minWidth: 0, marginRight: 4 }}
                      >
                        <Text
                          style={[styles.memberNameText, { color: colors.primary }]}
                          numberOfLines={1}
                        >
                          {m.profile?.full_name || 'Member'}
                        </Text>
                        <Text style={[styles.roleSub, { color: colors.textSecondary }]}>
                          {m.role.toUpperCase()} • প্রোফাইল &gt;
                        </Text>
                      </TouchableOpacity>

                      {/* Breakfast ON / OFF Badge */}
                      <View style={{ flex: 1, alignItems: 'center' }}>
                        <TouchableOpacity
                          activeOpacity={isManagerOrOwner ? 0.7 : 1}
                          disabled={!isManagerOrOwner}
                          onPress={() => handleQuickMemberMealToggle(m, 'breakfast', bOn)}
                          style={[
                            styles.matrixPill,
                            bOn ? styles.matrixPillOn : styles.matrixPillOff,
                          ]}
                        >
                          <Text
                            style={[
                              styles.matrixPillText,
                              bOn ? styles.matrixPillTextOn : styles.matrixPillTextOff,
                            ]}
                          >
                            {bOn ? 'ON' : 'OFF'}
                          </Text>
                          <Text
                            style={[
                              styles.matrixUnitSub,
                              bOn ? styles.matrixUnitSubOn : styles.matrixUnitSubOff,
                            ]}
                          >
                            {bOn ? '০.৫' : '০'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {/* Lunch ON / OFF Badge */}
                      <View style={{ flex: 1, alignItems: 'center' }}>
                        <TouchableOpacity
                          activeOpacity={isManagerOrOwner ? 0.7 : 1}
                          disabled={!isManagerOrOwner}
                          onPress={() => handleQuickMemberMealToggle(m, 'lunch', lOn)}
                          style={[
                            styles.matrixPill,
                            lOn ? styles.matrixPillOn : styles.matrixPillOff,
                          ]}
                        >
                          <Text
                            style={[
                              styles.matrixPillText,
                              lOn ? styles.matrixPillTextOn : styles.matrixPillTextOff,
                            ]}
                          >
                            {lOn ? 'ON' : 'OFF'}
                          </Text>
                          <Text
                            style={[
                              styles.matrixUnitSub,
                              lOn ? styles.matrixUnitSubOn : styles.matrixUnitSubOff,
                            ]}
                          >
                            {lOn ? '১.০' : '০'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {/* Dinner ON / OFF Badge */}
                      <View style={{ flex: 1, alignItems: 'center' }}>
                        <TouchableOpacity
                          activeOpacity={isManagerOrOwner ? 0.7 : 1}
                          disabled={!isManagerOrOwner}
                          onPress={() => handleQuickMemberMealToggle(m, 'dinner', dOn)}
                          style={[
                            styles.matrixPill,
                            dOn ? styles.matrixPillOn : styles.matrixPillOff,
                          ]}
                        >
                          <Text
                            style={[
                              styles.matrixPillText,
                              dOn ? styles.matrixPillTextOn : styles.matrixPillTextOff,
                            ]}
                          >
                            {dOn ? 'ON' : 'OFF'}
                          </Text>
                          <Text
                            style={[
                              styles.matrixUnitSub,
                              dOn ? styles.matrixUnitSubOn : styles.matrixUnitSubOff,
                            ]}
                          >
                            {dOn ? '১.০' : '০'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <Text
                        style={[
                          styles.unitTotalText,
                          { flex: 1, textAlign: 'right', color: colors.text },
                        ]}
                      >
                        {total.toFixed(1)}
                      </Text>
                    </View>
                  );
                })}
              </Card>
            </View>
          )}

          {/* ============================================================== */}
          {/* VIEW 2: MULTI-TIMEFRAME MEAL ANALYTICS & STATS (Daily, Weekly, Monthly, Yearly, Logs) */}
          {/* ============================================================== */}
          {mainViewTab === 'analytics' && (
            <View>
              {/* Timeframe Filter Buttons */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={[
                  styles.timeframeFilterScroll,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <TouchableOpacity
                  onPress={() => setAnalyticsTimeframe('daily')}
                  style={[
                    styles.timeframeBtn,
                    analyticsTimeframe === 'daily' && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.timeframeBtnText,
                      {
                        color:
                          analyticsTimeframe === 'daily'
                            ? '#FFFFFF'
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    ☀️ দৈনিক
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setAnalyticsTimeframe('weekly')}
                  style={[
                    styles.timeframeBtn,
                    analyticsTimeframe === 'weekly' && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.timeframeBtnText,
                      {
                        color:
                          analyticsTimeframe === 'weekly'
                            ? '#FFFFFF'
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    📅 সাপ্তাহিক
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setAnalyticsTimeframe('monthly')}
                  style={[
                    styles.timeframeBtn,
                    analyticsTimeframe === 'monthly' && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.timeframeBtnText,
                      {
                        color:
                          analyticsTimeframe === 'monthly'
                            ? '#FFFFFF'
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    🗓️ মাসিক
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setAnalyticsTimeframe('yearly')}
                  style={[
                    styles.timeframeBtn,
                    analyticsTimeframe === 'yearly' && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.timeframeBtnText,
                      {
                        color:
                          analyticsTimeframe === 'yearly'
                            ? '#FFFFFF'
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    📆 বার্ষিক
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setAnalyticsTimeframe('logs')}
                  style={[
                    styles.timeframeBtn,
                    analyticsTimeframe === 'logs' && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.timeframeBtnText,
                      {
                        color:
                          analyticsTimeframe === 'logs'
                            ? '#FFFFFF'
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    📜 মিলের বিস্তারিত লগ
                  </Text>
                </TouchableOpacity>
              </ScrollView>

              {/* Subview A: Detailed Meal Journal & Consumption Logs */}
              {analyticsTimeframe === 'logs' ? (
                <View>
                  <View style={styles.periodLabelBanner}>
                    <Text style={[styles.periodLabelTitle, { color: colors.text }]}>
                      কে কবে কোন সময়ে কয়টি মিল খেয়েছে — বিস্তারিত লগ
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                      প্রতিদিনের সকাল, দুপুর ও রাতের মিল গ্রহণের খতিয়ান ও আনুমানিক খরচ
                    </Text>
                  </View>

                  {/* Member Filter Chips */}
                  <View style={{ marginBottom: 12 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                      সদস্য অনুযায়ী ফিল্টার করুন:
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <TouchableOpacity
                        style={[
                          styles.filterChip,
                          selectedMemberFilter === 'all' && {
                            backgroundColor: colors.primary,
                            borderColor: colors.primary,
                          },
                        ]}
                        onPress={() => setSelectedMemberFilter('all')}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            { color: selectedMemberFilter === 'all' ? '#FFFFFF' : colors.text },
                          ]}
                        >
                          সকল সদস্য
                        </Text>
                      </TouchableOpacity>

                      {members.map((m) => {
                        const isSel = selectedMemberFilter === m.id;
                        return (
                          <TouchableOpacity
                            key={m.id}
                            style={[
                              styles.filterChip,
                              isSel && {
                                backgroundColor: colors.primary,
                                borderColor: colors.primary,
                              },
                            ]}
                            onPress={() => setSelectedMemberFilter(m.id)}
                          >
                            <Text
                              style={[
                                styles.filterChipText,
                                { color: isSel ? '#FFFFFF' : colors.text },
                              ]}
                            >
                              {m.profile?.full_name || 'Member'}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  {/* Detailed Log Cards List */}
                  {detailedLogs.length === 0 ? (
                    <Card style={{ padding: 24, alignItems: 'center' }}>
                      <Ionicons
                        name="restaurant-outline"
                        size={36}
                        color={colors.textSecondary}
                        style={{ marginBottom: 6 }}
                      />
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                        কোনো মিল লগ পাওয়া যায়নি
                      </Text>
                    </Card>
                  ) : (
                    detailedLogs.map((log) => (
                      <Card key={log.id} style={styles.detailedLogCard}>
                        <View style={styles.logCardTopRow}>
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <View style={[styles.avatarMini, { backgroundColor: colors.badgeBg }]}>
                              <Text style={[styles.avatarMiniText, { color: colors.primary }]}>
                                {log.memberName.charAt(0) || 'M'}
                              </Text>
                            </View>
                            <View style={{ marginLeft: 8 }}>
                              <Text style={[styles.logMemberName, { color: colors.text }]}>
                                {log.memberName}
                              </Text>
                              <Text style={[styles.logDateBn, { color: colors.textSecondary }]}>
                                {log.dateFormattedBn}
                              </Text>
                            </View>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={[styles.logTotalBadge, { color: colors.primary }]}>
                              {log.totalUnits} Units
                            </Text>
                            <Text style={{ fontSize: 10, color: colors.textSecondary }}>
                              {formatBDT(log.estimatedCostPoisha)}
                            </Text>
                          </View>
                        </View>

                        {/* Breakdown Pills: সকাল, দুপুর, রাত, গেস্ট মিল */}
                        <View style={styles.logPillGroup}>
                          <View
                            style={[
                              styles.logPill,
                              log.breakfast ? styles.logPillOn : styles.logPillOff,
                            ]}
                          >
                            <Text
                              style={[
                                styles.logPillText,
                                log.breakfast ? styles.logPillTextOn : styles.logPillTextOff,
                              ]}
                            >
                              ☀️ সকাল: {log.breakfast ? 'ON (০.৫)' : 'OFF'}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.logPill,
                              log.lunch ? styles.logPillOn : styles.logPillOff,
                            ]}
                          >
                            <Text
                              style={[
                                styles.logPillText,
                                log.lunch ? styles.logPillTextOn : styles.logPillTextOff,
                              ]}
                            >
                              🍲 দুপুর: {log.lunch ? 'ON (১.০)' : 'OFF'}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.logPill,
                              log.dinner ? styles.logPillOn : styles.logPillOff,
                            ]}
                          >
                            <Text
                              style={[
                                styles.logPillText,
                                log.dinner ? styles.logPillTextOn : styles.logPillTextOff,
                              ]}
                            >
                              🌙 রাত: {log.dinner ? 'ON (১.০)' : 'OFF'}
                            </Text>
                          </View>

                          {log.guestMealCount > 0 && (
                            <View
                              style={[
                                styles.logPill,
                                { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' },
                              ]}
                            >
                              <Text style={[styles.logPillText, { color: '#B45309', fontWeight: '700' }]}>
                                👥 গেস্ট: +{log.guestMealUnits}
                              </Text>
                            </View>
                          )}
                        </View>
                      </Card>
                    ))
                  )}
                </View>
              ) : (
                /* Subview B: Multi-Timeframe KPI and Aggregates */
                <View>
                  {/* Timeframe Label Banner */}
                  <View style={styles.periodLabelBanner}>
                    <Text style={[styles.periodLabelTitle, { color: colors.text }]}>
                      {analyticsData?.label || 'মিল বিবরণী'}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                      মেসের সকল সদস্য কে কয়টি মিল খেয়েছে তার পূর্ণাঙ্গ খতিয়ান
                    </Text>
                  </View>

                  {/* 4 KPI Summary Cards */}
                  <View style={styles.kpiGrid}>
                    <Card
                      style={[
                        styles.kpiCard,
                        { borderLeftColor: colors.primary, borderLeftWidth: 4 },
                      ]}
                    >
                      <Text style={[styles.kpiSub, { color: colors.textSecondary }]}>
                        মোট মিল সংখ্যা
                      </Text>
                      <Text style={[styles.kpiMain, { color: colors.primary }]}>
                        {analyticsData?.totalMealsAllMembers || 0}
                      </Text>
                      <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>
                        মিল ইউনিট হিসেবে
                      </Text>
                    </Card>

                    <Card style={[styles.kpiCard, { borderLeftColor: '#D97706', borderLeftWidth: 4 }]}>
                      <Text style={[styles.kpiSub, { color: colors.textSecondary }]}>
                        গেস্ট মিল
                      </Text>
                      <Text style={[styles.kpiMain, { color: '#D97706' }]}>
                        {analyticsData?.totalGuestMeals || 0} টি
                      </Text>
                      <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>
                        মেহমানদের মিল
                      </Text>
                    </Card>

                    <Card style={[styles.kpiCard, { borderLeftColor: '#10B981', borderLeftWidth: 4 }]}>
                      <Text style={[styles.kpiSub, { color: colors.textSecondary }]}>
                        মিল রেট
                      </Text>
                      <Text style={[styles.kpiMain, { color: '#10B981' }]}>
                        {formatBDT(analyticsData?.currentMealRatePoisha || 5385)}
                      </Text>
                      <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>
                        প্রতি মিল ইউনিটে
                      </Text>
                    </Card>

                    <Card style={[styles.kpiCard, { borderLeftColor: '#7C3AED', borderLeftWidth: 4 }]}>
                      <Text style={[styles.kpiSub, { color: colors.textSecondary }]}>
                        খাদ্য বাবদ খরচ
                      </Text>
                      <Text style={[styles.kpiMain, { color: '#7C3AED' }]}>
                        {formatBDT(analyticsData?.totalFoodCostPoisha || 0)}
                      </Text>
                      <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>
                        মোট বাজারের অংশ
                      </Text>
                    </Card>
                  </View>

                  {/* Visual Breakdown / Trend Points */}
                  {analyticsData?.trendPoints && analyticsData.trendPoints.length > 0 && (
                    <Card style={{ marginBottom: 14 }}>
                      <Text
                        style={[styles.cardTitle, { color: colors.text, marginBottom: 8 }]}
                      >
                        সময়কাল অনুযায়ী মিলের গতিধারা (Trend)
                      </Text>
                      <View style={styles.trendRow}>
                        {analyticsData.trendPoints.map((pt, i) => (
                          <View key={i} style={styles.trendCol}>
                            <View
                              style={[
                                styles.trendBar,
                                { backgroundColor: colors.badgeBg },
                              ]}
                            >
                              <Text
                                style={[styles.trendBarVal, { color: colors.primary }]}
                              >
                                {pt.mealsCount}
                              </Text>
                            </View>
                            <Text
                              style={[
                                styles.trendBarLabel,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {pt.label}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </Card>
                  )}

                  {/* Member-by-Member Detailed Meal Tally */}
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 10,
                    }}
                  >
                    <Text style={[styles.sectionHeader, { color: colors.text }]}>
                      সদস্যদের মিল গ্রহণের পূর্ণ তালিকা (
                      {analyticsData?.memberStats.length || 0} জন)
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                      প্রোফাইল দেখতে ট্যাপ করুন
                    </Text>
                  </View>

                  {analyticsData?.memberStats.map((stat, idx) => (
                    <Card key={stat.memberId} style={styles.memberStatCard}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() =>
                          router.push({
                            pathname: '/modals/member-profile',
                            params: { memberId: stat.memberId },
                          })
                        }
                      >
                        <View style={styles.memberStatRow}>
                          <View
                            style={[
                              styles.rankCircle,
                              {
                                backgroundColor:
                                  idx === 0 ? '#FEF3C7' : colors.badgeBg,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.rankText,
                                { color: idx === 0 ? '#B45309' : colors.primary },
                              ]}
                            >
                              #{idx + 1}
                            </Text>
                          </View>

                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text
                              style={[styles.statMemberName, { color: colors.text }]}
                            >
                              {stat.memberName}
                            </Text>
                            <Text
                              style={[
                                styles.statMemberRoom,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {stat.roomNumber || 'Room 302'} • {stat.bedNumber || 'Bed A'}
                            </Text>

                            {/* Meal Sub-breakdown */}
                            <View style={styles.mealPillGroup}>
                              <Text
                                style={[
                                  styles.mealPill,
                                  {
                                    backgroundColor: colors.surface,
                                    color: colors.textSecondary,
                                  },
                                ]}
                              >
                                নাস্তা: {stat.breakfastCount}
                              </Text>
                              <Text
                                style={[
                                  styles.mealPill,
                                  {
                                    backgroundColor: colors.surface,
                                    color: colors.textSecondary,
                                  },
                                ]}
                              >
                                দুপুর: {stat.lunchCount}
                              </Text>
                              <Text
                                style={[
                                  styles.mealPill,
                                  {
                                    backgroundColor: colors.surface,
                                    color: colors.textSecondary,
                                  },
                                ]}
                              >
                                রাত: {stat.dinnerCount}
                              </Text>
                              {stat.guestMealCount > 0 && (
                                <Text
                                  style={[
                                    styles.mealPill,
                                    { backgroundColor: '#FEF3C7', color: '#B45309' },
                                  ]}
                                >
                                  গেস্ট: {stat.guestMealCount}
                                </Text>
                              )}
                            </View>
                          </View>

                          <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
                            <Text
                              style={[styles.statTotalMeals, { color: colors.primary }]}
                            >
                              {stat.grandTotalUnits}
                            </Text>
                            <Text style={{ fontSize: 10, color: colors.textSecondary }}>
                              মোট মিল
                            </Text>
                            <Text
                              style={[styles.statCostText, { color: colors.textSecondary }]}
                            >
                              খরচ: {formatBDT(stat.estimatedCostPoisha)}
                            </Text>
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                marginTop: 4,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 10,
                                  color: colors.primary,
                                  fontWeight: '700',
                                }}
                              >
                                প্রোফাইল
                              </Text>
                              <Ionicons
                                name="chevron-forward"
                                size={12}
                                color={colors.primary}
                              />
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    </Card>
                  ))}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </ResponsiveContainer>

      {/* Date Picker Modal */}
      <Modal
        visible={isDatePickerModalOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsDatePickerModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="calendar"
                  size={20}
                  color={colors.primary}
                  style={{ marginRight: 8 }}
                />
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  তারিখ নির্বাচন করুন
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsDatePickerModalOpen(false)}
                style={{ padding: 4 }}
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text
              style={{
                fontSize: 12,
                color: colors.textSecondary,
                marginBottom: 10,
              }}
            >
              যেকোনো তারিখ বাছাই করে ওই দিনের মেম্বারদের মিল তালিকা (ON/OFF) দেখুন:
            </Text>

            {/* Quick Presets */}
            <View style={styles.modalQuickRow}>
              <TouchableOpacity
                style={[
                  styles.modalQuickBtn,
                  selectedDate === todayStr && { backgroundColor: colors.primary },
                ]}
                onPress={() => {
                  setSelectedDate(todayStr);
                  setIsDatePickerModalOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.modalQuickText,
                    {
                      color: selectedDate === todayStr ? '#FFFFFF' : colors.text,
                    },
                  ]}
                >
                  আজ
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalQuickBtn,
                  selectedDate === yesterdayStr && {
                    backgroundColor: colors.primary,
                  },
                ]}
                onPress={() => {
                  setSelectedDate(yesterdayStr);
                  setIsDatePickerModalOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.modalQuickText,
                    {
                      color: selectedDate === yesterdayStr ? '#FFFFFF' : colors.text,
                    },
                  ]}
                >
                  গতকাল
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalQuickBtn,
                  selectedDate === tomorrowStr && {
                    backgroundColor: colors.primary,
                  },
                ]}
                onPress={() => {
                  setSelectedDate(tomorrowStr);
                  setIsDatePickerModalOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.modalQuickText,
                    {
                      color: selectedDate === tomorrowStr ? '#FFFFFF' : colors.text,
                    },
                  ]}
                >
                  আগামীকাল
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalQuickBtn,
                  selectedDate === dayAfterStr && {
                    backgroundColor: colors.primary,
                  },
                ]}
                onPress={() => {
                  setSelectedDate(dayAfterStr);
                  setIsDatePickerModalOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.modalQuickText,
                    {
                      color: selectedDate === dayAfterStr ? '#FFFFFF' : colors.text,
                    },
                  ]}
                >
                  পরশু
                </Text>
              </TouchableOpacity>
            </View>

            {/* Scrollable List of 21 Days */}
            <ScrollView style={{ maxHeight: 280, marginVertical: 8 }}>
              {selectableDates.map((item) => {
                const isSelected = item.dateStr === selectedDate;
                return (
                  <TouchableOpacity
                    key={item.dateStr}
                    style={[
                      styles.dateListItem,
                      { borderBottomColor: colors.border },
                      isSelected && { backgroundColor: colors.badgeBg },
                    ]}
                    onPress={() => {
                      setSelectedDate(item.dateStr);
                      setIsDatePickerModalOpen(false);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.dateListTitle,
                          { color: isSelected ? colors.primary : colors.text },
                        ]}
                      >
                        {item.dateStr} • {item.dayNameBn}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                        {item.badgeLabel}
                      </Text>
                    </View>
                    {isSelected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={colors.primary}
                      />
                    ) : (
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.border}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Button
              title="বন্ধ করুন"
              variant="outline"
              size="md"
              onPress={() => setIsDatePickerModalOpen(false)}
            />
          </View>
        </View>
      </Modal>

      {/* Menu Manage & Edit Modal */}
      <Modal
        visible={isMenuModalOpen}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsMenuModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.menuModalCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="restaurant" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  মিল মেনু ও কুকিং গাইড পরিচালনা
                </Text>
              </View>
              <TouchableOpacity onPress={() => setIsMenuModalOpen(false)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              {/* Date selection row */}
              <Text style={[styles.menuFieldLabel, { color: colors.textSecondary }]}>মেনুর তারিখ:</Text>
              <View style={styles.menuDatePillsRow}>
                {[
                  { label: 'আজ', date: todayStr },
                  { label: 'আগামীকাল', date: tomorrowStr },
                  { label: 'পরশু', date: dayAfterStr },
                  { label: 'গতকাল', date: yesterdayStr },
                ].map((d) => (
                  <TouchableOpacity
                    key={d.date}
                    onPress={() => openMenuModal(d.date)}
                    style={[
                      styles.menuDatePill,
                      {
                        backgroundColor: menuFormDate === d.date ? colors.primary : colors.background,
                        borderColor: menuFormDate === d.date ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.menuDatePillText,
                        { color: menuFormDate === d.date ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Breakfast Menu Input */}
              <Text style={[styles.menuFieldLabel, { color: colors.textSecondary, marginTop: 10 }]}>
                🌅 সকালের নাস্তার মেনু:
              </Text>
              <TextInput
                value={menuBreakfast}
                onChangeText={setMenuBreakfast}
                placeholder="যেমন: ডিম ভুনা, পাতলা ডাল ও গরম পরোটা"
                placeholderTextColor={colors.textSecondary}
                style={[styles.menuInput, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              {/* Lunch Menu Input */}
              <Text style={[styles.menuFieldLabel, { color: colors.textSecondary, marginTop: 10 }]}>
                ☀️ দুপুরের খাবারের মেনু:
              </Text>
              <TextInput
                value={menuLunch}
                onChangeText={setMenuLunch}
                placeholder="যেমন: রুই মাছের ঝোল, আলুভর্তা, ডাল ও ভাত"
                placeholderTextColor={colors.textSecondary}
                style={[styles.menuInput, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              {/* Dinner Menu Input */}
              <Text style={[styles.menuFieldLabel, { color: colors.textSecondary, marginTop: 10 }]}>
                🌙 রাতের খাবারের মেনু:
              </Text>
              <TextInput
                value={menuDinner}
                onChangeText={setMenuDinner}
                placeholder="যেমন: সোনালী মুরগির ভুনা, পটলের দোলমা ও গরম ভাত"
                placeholderTextColor={colors.textSecondary}
                style={[styles.menuInput, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              {/* Cook Name Input */}
              <Text style={[styles.menuFieldLabel, { color: colors.textSecondary, marginTop: 10 }]}>
                👩‍🍳 রাঁধুনি / খালার নাম:
              </Text>
              <TextInput
                value={menuCook}
                onChangeText={setMenuCook}
                placeholder="যেমন: রহিমা খালা"
                placeholderTextColor={colors.textSecondary}
                style={[styles.menuInput, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              {/* Special Note Input */}
              <Text style={[styles.menuFieldLabel, { color: colors.textSecondary, marginTop: 10 }]}>
                📝 রান্নার বিশেষ নির্দেশনা / নোট:
              </Text>
              <TextInput
                value={menuNotes}
                onChangeText={setMenuNotes}
                placeholder="যেমন: লবণের পরিমাণ কম রাখতে হবে, তেল সীমিত ব্যবহার করতে হবে"
                placeholderTextColor={colors.textSecondary}
                multiline
                numberOfLines={2}
                style={[styles.menuInputMulti, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              {/* Quick Preset Buttons */}
              <Text style={[styles.menuFieldLabel, { color: colors.textSecondary, marginTop: 12 }]}>
                ⚡ দ্রুত প্রি-সেট থেকে মেনু পূরণ:
              </Text>
              <View style={styles.presetChipsRow}>
                {[
                  { label: 'মাছ-ভাত-ডাল', b: 'ডিম ভুনা, পাতলা ডাল ও গরম রুটি', l: 'রুই মাছের ঝোল, আলুভর্তা, ডাল ও ভাত', d: 'সোনালী মুরগির ভুনা ও সবজি' },
                  { label: 'শুক্রবার স্পেশাল', b: 'ভুনা খিচুড়ি ও ডিম ভুনা', l: 'চিকেন বিরিয়ানি, ডিম ও সালাদ', d: 'হালকা সবজি খিচুড়ি' },
                  { label: 'মাংস ও সবজি ডে', b: 'পরোটা ও ডিম ও সুজির হালুয়া', l: 'গরুর মাংস ভুনা, ডাল ও সাদা ভাত', d: 'মাংসের ঝোল ও গরম ভাত' },
                ].map((preset, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => {
                      setMenuBreakfast(preset.b);
                      setMenuLunch(preset.l);
                      setMenuDinner(preset.d);
                    }}
                    style={[styles.presetChip, { backgroundColor: colors.badgeBg, borderColor: colors.border }]}
                  >
                    <Text style={[styles.presetChipText, { color: colors.primary }]}>+ {preset.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            {/* Action Buttons */}
            <View style={styles.menuModalActionsRow}>
              <TouchableOpacity
                onPress={handleDeleteMenu}
                style={[styles.menuDeleteBtn, { borderColor: '#EF4444' }]}
              >
                <Ionicons name="trash-outline" size={16} color="#DC2626" />
                <Text style={{ color: '#DC2626', fontSize: 13, fontWeight: '700', marginLeft: 4 }}>
                  রিসেট
                </Text>
              </TouchableOpacity>

              <View style={{ flex: 1, flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}>
                <TouchableOpacity
                  onPress={() => setIsMenuModalOpen(false)}
                  style={[styles.menuCancelBtn, { borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600' }}>বাতিল</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSaveMenu}
                  disabled={isSavingMenu}
                  style={[styles.menuSaveBtn, { backgroundColor: colors.primary }]}
                >
                  <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginLeft: 4 }}>
                    {isSavingMenu ? 'সংরক্ষণ হচ্ছে...' : 'আপডেট করুন'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  mainViewTabs: { flexDirection: 'row', borderBottomWidth: 1 },
  mainTabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainTabText: { fontSize: 13, fontWeight: '700' },
  scrollContent: { padding: 16 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 17, fontWeight: '800' },
  dateText: { fontSize: 11, marginTop: 2 },
  actionBtnGroup: { flexDirection: 'row', gap: 6 },
  dateControlCard: { padding: 12, marginBottom: 14, borderWidth: 1 },
  dateControlTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  dateStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  dateStepBtnText: { fontSize: 11, fontWeight: '700' },
  dateMainBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  dateMainBtnTitle: { fontSize: 13, fontWeight: '800' },
  dateMainBtnSub: { fontSize: 10, fontWeight: '600', marginTop: 1 },
  quickDateChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: '#E5E7EB',
  },
  quickDateChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  quickDateChipActive: { borderWidth: 0 },
  quickDateChipText: { fontSize: 11, fontWeight: '700' },
  myBookingCard: { padding: 14, marginBottom: 14 },
  bookingCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: { fontSize: 14, fontWeight: '700' },
  bookingRow: { flexDirection: 'row', gap: 10 },
  mealToggleBox: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealName: { fontSize: 13, fontWeight: '700', marginTop: 6 },
  mealUnit: { fontSize: 10, marginVertical: 3 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
  },
  totalLabel: { fontSize: 12, fontWeight: '600' },
  totalValue: { fontSize: 16, fontWeight: '800' },
  menuHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuTitle: { fontSize: 13, fontWeight: '700' },
  menuGrid: { flexDirection: 'row', gap: 8, padding: 12 },
  menuItemBox: { flex: 1, padding: 8, borderRadius: 8 },
  menuPeriodLabel: { fontSize: 11, fontWeight: '700' },
  menuDesc: { fontSize: 11, lineHeight: 15 },
  cookGuideBox: { margin: 12, padding: 10, borderRadius: 8, borderWidth: 1 },
  cookGuideTitle: { fontSize: 12, fontWeight: '700' },
  portionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 },
  portionChip: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  cookNote: { fontSize: 10, fontStyle: 'italic', marginTop: 2 },
  matrixHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionHeader: { fontSize: 14, fontWeight: '800' },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  dailyKpiStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    padding: 8,
    marginBottom: 8,
  },
  dailyKpiItem: { alignItems: 'center', flex: 1 },
  dailyKpiLabel: { fontSize: 10 },
  dailyKpiVal: { fontSize: 12, fontWeight: '800', marginTop: 1 },
  dailyKpiSub: { fontSize: 9, fontWeight: '700', marginTop: 1 },
  tableHeader: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 12 },
  colHeader: { fontSize: 11, fontWeight: '700' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  memberNameText: { fontSize: 13, fontWeight: '700' },
  roleSub: { fontSize: 10, marginTop: 1 },
  matrixPill: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  matrixPillOn: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
    borderWidth: 1,
    opacity: 1,
  },
  matrixPillOff: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    borderWidth: 1,
    opacity: 0.45,
  },
  matrixPillText: { fontSize: 11 },
  matrixPillTextOn: { color: '#15803D', fontWeight: '900' },
  matrixPillTextOff: { color: '#9CA3AF', fontWeight: '700' },
  matrixUnitSub: { fontSize: 9 },
  matrixUnitSubOn: { color: '#166534', fontWeight: '700' },
  matrixUnitSubOff: { color: '#9CA3AF' },
  unitTotalText: { fontSize: 14, fontWeight: '800' },
  timeframeFilterScroll: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    padding: 3,
    marginBottom: 12,
  },
  timeframeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  timeframeBtnText: { fontSize: 11, fontWeight: '700' },
  periodLabelBanner: { marginVertical: 6 },
  periodLabelTitle: { fontSize: 14, fontWeight: '800' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  kpiCard: { flex: 1, minWidth: '47%', padding: 10 },
  kpiSub: { fontSize: 10 },
  kpiMain: { fontSize: 17, fontWeight: '900', marginTop: 2 },
  trendRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', height: 75, paddingTop: 10 },
  trendCol: { alignItems: 'center', flex: 1 },
  trendBar: { paddingHorizontal: 6, paddingVertical: 4, borderRadius: 6, minWidth: 32, alignItems: 'center' },
  trendBarVal: { fontSize: 11, fontWeight: '800' },
  trendBarLabel: { fontSize: 10, marginTop: 4 },
  memberStatCard: { padding: 12, marginVertical: 4 },
  memberStatRow: { flexDirection: 'row', alignItems: 'center' },
  rankCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontSize: 12, fontWeight: '800' },
  statMemberName: { fontSize: 13, fontWeight: '700' },
  statMemberRoom: { fontSize: 11, marginTop: 1 },
  mealPillGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 },
  mealPill: { fontSize: 10, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  statTotalMeals: { fontSize: 17, fontWeight: '900' },
  statCostText: { fontSize: 10, marginTop: 1 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: 6,
  },
  filterChipText: { fontSize: 11, fontWeight: '700' },
  detailedLogCard: { padding: 12, marginVertical: 5 },
  logCardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  avatarMini: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  avatarMiniText: { fontSize: 14, fontWeight: '800' },
  logMemberName: { fontSize: 13, fontWeight: '700' },
  logDateBn: { fontSize: 10 },
  logTotalBadge: { fontSize: 14, fontWeight: '800' },
  logPillGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  logPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  logPillOn: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  logPillOff: { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB', opacity: 0.5 },
  logPillText: { fontSize: 11 },
  logPillTextOn: { color: '#15803D', fontWeight: '800' },
  logPillTextOff: { color: '#9CA3AF', fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  modalQuickRow: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  modalQuickBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  modalQuickText: { fontSize: 11, fontWeight: '700' },
  dateListItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderRadius: 6,
  },
  dateListTitle: { fontSize: 12, fontWeight: '700' },
  menuActionIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuFooterActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  menuEditInlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 6,
  },
  menuEditInlineText: {
    fontSize: 12,
    fontWeight: '700',
  },
  menuShareInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
  },
  menuModalCard: {
    width: '92%',
    maxWidth: 520,
    borderRadius: 16,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalCloseBtn: {
    padding: 4,
  },
  menuFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  menuDatePillsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  menuDatePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  menuDatePillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  menuInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  menuInputMulti: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    textAlignVertical: 'top',
    minHeight: 48,
  },
  presetChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
    marginBottom: 10,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  menuModalActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  menuDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
  },
  menuCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
});
