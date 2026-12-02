/**
 * MessMate Add Guest Meal Modal
 * Allows members or managers to book guest meals and attribute them to a specific host member.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore, DEMO_MEMBERSHIP } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { mealService } from '../../services/meal-service';
import { memberService } from '../../services/member-service';
import { MealPeriod, MessMember } from '../../domain/types';
import { showToast } from '../../stores/toast-store';
import { safeBack } from '../../utils/navigation';

export default function AddGuestMealModal() {
  const { colors } = useThemeStore();
  const { activeMess, activeMembership } = useMessStore();

  const currentMembership = activeMembership || DEMO_MEMBERSHIP;
  const isManagerOrOwner =
    currentMembership.role === 'manager' || currentMembership.role === 'owner';

  // Dates
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const tomorrowStr = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];

  const [members, setMembers] = useState<MessMember[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [hostMemberId, setHostMemberId] = useState<string>(currentMembership.id);
  const [mealPeriod, setMealPeriod] = useState<MealPeriod>('lunch');
  const [guestCount, setGuestCount] = useState<number>(1);
  const [guestName, setGuestName] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (activeMess) {
      memberService.getMembers(activeMess.id).then((mList) => {
        setMembers(mList);
        if (activeMembership?.id) {
          setHostMemberId(activeMembership.id);
        } else if (mList.length > 0) {
          setHostMemberId(mList[0].id);
        }
      });
    }
  }, [activeMess, activeMembership]);

  const selectedHost =
    members.find((m) => m.id === hostMemberId) || members[0] || currentMembership;

  const unitsPerGuest =
    mealPeriod === 'breakfast' ? 0.5 : mealPeriod === 'special' ? 1.5 : 1.0;
  const totalGuestUnits = (guestCount * unitsPerGuest).toFixed(1);

  const handleSaveGuestMeal = async () => {
    if (!activeMess) return;

    if (guestCount <= 0) {
      showToast('কমপক্ষে ১টি গেস্ট মিল নির্বাচন করুন!', 'warning');
      return;
    }

    setLoading(true);
    await mealService.addGuestMeal({
      messId: activeMess.id,
      memberId: hostMemberId,
      hostName: selectedHost.profile?.full_name || 'Host Member',
      date: selectedDate,
      mealPeriod,
      guestCount,
      unitsPerGuest,
      guestName: guestName.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    setLoading(false);
    safeBack();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="person-add" size={20} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>গেস্ট মিল বুকিং (Guest Meal)</Text>
        </View>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ResponsiveContainer>
        <ScrollView contentContainerStyle={styles.content}>
          {/* Sponsoring Host Card */}
          <Card style={styles.card}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>
              কার গেস্ট? (হোস্ট মেম্বার নির্বাচন) * (আবশ্যক)
            </Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              যে মেম্বারের অধীনে গেস্ট মিলের খরচ ও ইউনিট চার্জ করা হবে:
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.memberScroll}>
              {members.map((m) => {
                const isSelected = m.id === hostMemberId;
                return (
                  <TouchableOpacity
                    key={m.id}
                    activeOpacity={0.8}
                    onPress={() => setHostMemberId(m.id)}
                    style={[
                      styles.memberChip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surface,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={isSelected ? 'checkmark-circle' : 'person-circle-outline'}
                      size={16}
                      color={isSelected ? '#FFFFFF' : colors.primary}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={{ color: isSelected ? '#FFFFFF' : colors.text, fontWeight: '700', fontSize: 13 }}>
                      {m.profile?.full_name}
                    </Text>
                    {m.id === currentMembership.id && (
                      <Text style={{ fontSize: 10, color: isSelected ? '#D1FAE5' : colors.primary, marginLeft: 4 }}>
                        (আপনি)
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={[styles.selectedHostBanner, { backgroundColor: colors.badgeBg, borderColor: colors.primary }]}>
              <Text style={[styles.selectedHostText, { color: colors.primary }]}>
                নির্বাচিত হোস্ট: <Text style={{ fontWeight: '800' }}>{selectedHost.profile?.full_name}</Text> ({selectedHost.role.toUpperCase()})
              </Text>
            </View>
          </Card>

          {/* Date Selector */}
          <Card style={styles.card}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>তারিখ নির্বাচন করুন * (আবশ্যক)</Text>
            <View style={styles.dateRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.dateBtn,
                  {
                    backgroundColor: selectedDate === todayStr ? colors.primary : colors.surface,
                    borderColor: selectedDate === todayStr ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setSelectedDate(todayStr)}
              >
                <Text style={{ color: selectedDate === todayStr ? '#FFFFFF' : colors.text, fontWeight: '700' }}>
                  আজ (Today)
                </Text>
                <Text style={{ fontSize: 10, color: selectedDate === todayStr ? '#D1FAE5' : colors.textSecondary }}>
                  {todayStr}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.dateBtn,
                  {
                    backgroundColor: selectedDate === tomorrowStr ? colors.primary : colors.surface,
                    borderColor: selectedDate === tomorrowStr ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setSelectedDate(tomorrowStr)}
              >
                <Text style={{ color: selectedDate === tomorrowStr ? '#FFFFFF' : colors.text, fontWeight: '700' }}>
                  আগামীকাল (Tomorrow)
                </Text>
                <Text style={{ fontSize: 10, color: selectedDate === tomorrowStr ? '#D1FAE5' : colors.textSecondary }}>
                  {tomorrowStr}
                </Text>
              </TouchableOpacity>
            </View>
          </Card>

          {/* Meal Period */}
          <Card style={styles.card}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>কোন বেলার মিল? * (আবশ্যক)</Text>
            <View style={styles.periodRow}>
              {[
                { id: 'breakfast', name: 'সকালের নাস্তা', unit: 0.5, icon: 'sunny-outline' },
                { id: 'lunch', name: 'দুপুরের খাবার', unit: 1.0, icon: 'restaurant-outline' },
                { id: 'dinner', name: 'রাতের খাবার', unit: 1.0, icon: 'moon-outline' },
                { id: 'special', name: 'স্পেশাল মিল', unit: 1.5, icon: 'sparkles-outline' },
              ].map((p) => {
                const isSelected = p.id === mealPeriod;
                return (
                  <TouchableOpacity
                    key={p.id}
                    activeOpacity={0.8}
                    onPress={() => setMealPeriod(p.id as MealPeriod)}
                    style={[
                      styles.periodBox,
                      {
                        backgroundColor: isSelected ? colors.badgeBg : colors.surface,
                        borderColor: isSelected ? colors.primary : colors.border,
                        borderWidth: isSelected ? 2 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={p.icon as any}
                      size={20}
                      color={isSelected ? colors.primary : colors.textSecondary}
                    />
                    <Text style={[styles.periodName, { color: isSelected ? colors.primary : colors.text }]}>
                      {p.name}
                    </Text>
                    <Text style={[styles.periodUnit, { color: colors.textSecondary }]}>
                      {p.unit} ইউনিট
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          {/* Guest Count Stepper */}
          <Card style={styles.card}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>গেস্ট সংখ্যা (Guest Count) * (আবশ্যক)</Text>
            <View style={styles.stepperContainer}>
              <TouchableOpacity
                style={[styles.stepperBtn, { borderColor: colors.border }]}
                onPress={() => setGuestCount(Math.max(1, guestCount - 1))}
              >
                <Ionicons name="remove" size={20} color={colors.primary} />
              </TouchableOpacity>

              <View style={styles.stepperDisplay}>
                <Text style={[styles.stepperCount, { color: colors.primary }]}>{guestCount}</Text>
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>জন মেহমান</Text>
              </View>

              <TouchableOpacity
                style={[styles.stepperBtn, { borderColor: colors.border }]}
                onPress={() => setGuestCount(guestCount + 1)}
              >
                <Ionicons name="add" size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>

            {/* Quick Count Chips */}
            <View style={styles.quickCountRow}>
              {[1, 2, 3, 4, 5].map((cnt) => (
                <TouchableOpacity
                  key={cnt}
                  style={[
                    styles.quickCountChip,
                    {
                      backgroundColor: guestCount === cnt ? colors.primary : colors.surface,
                      borderColor: guestCount === cnt ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setGuestCount(cnt)}
                >
                  <Text style={{ color: guestCount === cnt ? '#FFFFFF' : colors.text, fontWeight: '700', fontSize: 12 }}>
                    {cnt} জন
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </Card>

          {/* Guest Details & Description */}
          <Card style={styles.card}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>গেস্টের বিবরণ ও পরিচিতি</Text>
            <Input
              label="গেস্টের নাম বা সম্পর্ক (ঐচ্ছিক)"
              placeholder="যেমন: আরিফ (ভার্সিটির বন্ধু) / ছোট ভাই"
              value={guestName}
              onChangeText={setGuestName}
            />
            <Input
              label="বিশেষ নোট বা মন্তব্য (ঐচ্ছিক)"
              placeholder="যেমন: কম ঝাল খাবার খাবেন"
              value={notes}
              onChangeText={setNotes}
            />
          </Card>

          {/* Summary & Impact Card */}
          <Card style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <Ionicons name="information-circle" size={22} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.summaryTitle, { color: colors.text }]}>হিসাব ও চার্জ বিবরণী</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>মোট গেস্ট মিল ইউনিট:</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.primary }}>
                {totalGuestUnits} Units
              </Text>
            </View>
            <Text style={[styles.summaryNotice, { color: colors.textSecondary }]}>
              💡 এই {totalGuestUnits} ইউনিট মিলের সম্পূর্ণ খরচ হোস্ট মেম্বার ({selectedHost.profile?.full_name})-এর মাসিক হিসাবে চার্জ করা হবে।
            </Text>
          </Card>

          <Button
            title="গেস্ট মিল নিশ্চিত করুন ও বুক করুন"
            variant="primary"
            size="lg"
            isLoading={loading}
            style={{ marginTop: 14, marginBottom: 24 }}
            onPress={handleSaveGuestMeal}
          />
        </ScrollView>
      </ResponsiveContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  closeBtn: { padding: 4 },
  content: { padding: 16 },
  card: { padding: 14, marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  sub: { fontSize: 11, marginBottom: 10 },
  memberScroll: { flexDirection: 'row', marginBottom: 10 },
  memberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
  },
  selectedHostBanner: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 4,
  },
  selectedHostText: { fontSize: 12, fontWeight: '600' },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateBtn: { flex: 1, padding: 12, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  periodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  periodBox: {
    width: '48%',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  periodName: { fontSize: 13, fontWeight: '700', marginTop: 4 },
  periodUnit: { fontSize: 10, marginTop: 2 },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
    gap: 16,
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDisplay: { alignItems: 'center', minWidth: 80 },
  stepperCount: { fontSize: 26, fontWeight: '900' },
  quickCountRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 6 },
  quickCountChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  summaryCard: { padding: 14, borderRadius: 12, borderWidth: 1.5, marginBottom: 10 },
  summaryTitle: { fontSize: 14, fontWeight: '700' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  summaryNotice: { fontSize: 11, marginTop: 8, lineHeight: 16 },
});
