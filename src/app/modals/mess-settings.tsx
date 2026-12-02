/**
 * MessMate Mess Settings & Policy Configuration Modal
 * Manager / Owner configuration for meal deadlines, units, and shared expense policies.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { TimePicker } from '../../components/ui/TimePicker';
import { showToast } from '../../stores/toast-store';
import { supabase, isLiveSupabaseConfigured } from '../../database/supabase';
import { safeBack } from '../../utils/navigation';
import { clearAllMessDemoData } from '../../config/demo-data';

import { RentProrationPolicy, SharedExpensePolicy } from '../../domain/types';

export default function MessSettingsModal() {
  const { colors } = useThemeStore();
  const { activeMess, settings, updateSettings, updateMessDetails } = useMessStore();

  const [messName, setMessName] = useState(activeMess?.name || 'Dhanmondi Bachelor Haven');
  const [address, setAddress] = useState(activeMess?.address || 'House 42, Road 9/A, Dhanmondi, Dhaka');
  const [bDeadline, setBDeadline] = useState(settings?.breakfast_deadline_time || '22:00');
  const [lDeadline, setLDeadline] = useState(settings?.lunch_deadline_time || '09:00');
  const [dDeadline, setDDeadline] = useState(settings?.dinner_deadline_time || '16:00');
  const [bUnit, setBUnit] = useState((settings?.breakfast_unit || 0.5).toString());
  const [lUnit, setLUnit] = useState((settings?.lunch_unit || 1.0).toString());
  const [dUnit, setDUnit] = useState((settings?.dinner_unit || 1.0).toString());

  const [rentPolicy, setRentPolicy] = useState<RentProrationPolicy>(
    settings?.rent_proration_policy || 'daily'
  );
  const [sharedExpensePolicy, setSharedExpensePolicy] = useState<SharedExpensePolicy>(
    settings?.shared_expense_policy || 'equal'
  );
  const [autoLock, setAutoLock] = useState(settings?.auto_lock_meals ?? true);

  const [loading, setLoading] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);

  const handleClearDemoData = () => {
    Alert.alert(
      'সব ডেমো ডাটা সাফ করবেন?',
      'এটি মেসের সকল ডেমো নোটিশ, নিয়মাবলী, বাজারের পালা ও নমুনা রেকর্ড মুছে ফেলবে। আপনার মেস সম্পূর্ণ খালি ও ফ্রেশ অবস্থায় থাকবে, কোনো কাল্পনিক ডাটা থাকবে না।',
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'হ্যাঁ, সব মুছে ফেলুন',
          style: 'destructive',
          onPress: async () => {
            if (!activeMess) return;
            setClearingDemo(true);
            await clearAllMessDemoData(activeMess.id);
            setClearingDemo(false);
            showToast('সকল ডেমো ডাটা সফলভাবে সাফ করা হয়েছে! মেস এখন ১০০% ফ্রেশ।', 'success');
          },
        },
      ]
    );
  };

  const handleSave = async () => {
    if (!activeMess) return;

    if (!messName.trim()) {
      showToast('মেসের নাম অবশ্যই পূরণ করতে হবে!', 'error');
      return;
    }
    if (!address.trim()) {
      showToast('মেসের ঠিকানা অবশ্যই পূরণ করতে হবে!', 'error');
      return;
    }

    setLoading(true);
    const updated = {
      mess_id: activeMess.id,
      breakfast_unit: parseFloat(bUnit) || 0.5,
      lunch_unit: parseFloat(lUnit) || 1.0,
      dinner_unit: parseFloat(dUnit) || 1.0,
      breakfast_deadline_time: bDeadline,
      lunch_deadline_time: lDeadline,
      dinner_deadline_time: dDeadline,
      rent_proration_policy: rentPolicy,
      shared_expense_policy: sharedExpensePolicy,
      auto_lock_meals: autoLock,
      notify_on_manager_override: true,
      guest_meal_rate_multiplier: 1.0,
      updated_at: new Date().toISOString(),
    };

    updateMessDetails({ name: messName.trim(), address: address.trim() });
    updateSettings(updated);

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.from('messes').update({ name: messName, address }).eq('id', activeMess.id);
        await supabase.from('mess_settings').upsert(updated);
      } catch {
        // ignore
      }
    }

    setLoading(false);
    showToast('মেস সেটিংস ও ডেডলাইন সফলভাবে ডাটাবেজে আপডেট হয়েছে!', 'success');
    safeBack('/(tabs)/more');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="settings-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>মেস সেটিংস ও পলিসি কনফিগারেশন</Text>
        </View>
        <TouchableOpacity onPress={() => safeBack('/(tabs)/more')} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ResponsiveContainer>
        <ScrollView contentContainerStyle={styles.content}>
          {/* General Mess Identity Card */}
          <Card style={styles.card}>
            <Text style={[styles.sectionTitle, { color: colors.primary }]}>মেসের সাধারণ পরিচিতি</Text>
            <Input
              label="মেসের নাম"
              value={messName}
              onChangeText={setMessName}
              placeholder="উদাঃ ধানমন্ডি ব্যাচেলর হেভেন"
              required={true}
            />
            <Input
              label="ঠিকানা ও অবস্থান"
              value={address}
              onChangeText={setAddress}
              placeholder="উদাঃ বাড়ি ৪২, রোড ৯/এ, ধানমন্ডি, ঢাকা"
              required={true}
            />
          </Card>

          {/* Meal Booking Deadlines with Dedicated Time Pickers */}
          <Card style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Ionicons name="alarm-outline" size={20} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.sectionTitle, { color: colors.primary, marginBottom: 0 }]}>
                দৈনিক মিল বুকিংয়ের শেষ সময় (Deadlines)
              </Text>
            </View>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              টাইপিংয়ের ভুল এড়াতে নিচের বাটন বা স্টেপার দিয়ে সহজেই নির্ভুল সময় সেট করুন। নির্ধারিত সময় পার হলে মেম্বারদের মিল পরিবর্তন অপশন স্বয়ংক্রিয়ভাবে লক হয়ে যাবে।
            </Text>

            <TimePicker
              label="সকালের নাস্তা ডেডলাইন"
              subLabel="আগের রাত - সময় পার হলে সকালের নাস্তা লক হবে"
              value={bDeadline}
              onChange={setBDeadline}
              period="breakfast"
              required={true}
            />

            <TimePicker
              label="দুপুরের খাবার ডেডলাইন"
              subLabel="সকাল - সময় পার হলে দুপুরের খাবার লক হবে"
              value={lDeadline}
              onChange={setLDeadline}
              period="lunch"
              required={true}
            />

            <TimePicker
              label="রাতের খাবার ডেডলাইন"
              subLabel="বিকাল - সময় পার হলে রাতের খাবার লক হবে"
              value={dDeadline}
              onChange={setDDeadline}
              period="dinner"
              required={true}
            />
          </Card>

          {/* Meal Units Configuration */}
          <Card style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Ionicons name="pie-chart-outline" size={20} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.sectionTitle, { color: colors.primary, marginBottom: 0 }]}>
                মিল ইউনিট ওজন (Meal Units)
              </Text>
            </View>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              প্রতিবেলার মিল রেট গণনার জন্য ইউনিট সংখ্যা নির্ধারণ করুন।
            </Text>

            <Input
              label="সকালের নাস্তা ইউনিট"
              placeholder="0.5"
              keyboardType="numeric"
              value={bUnit}
              onChangeText={setBUnit}
              required={true}
              helperText="ডিফল্ট: ০.৫ (হাফ মিল)"
            />
            {/* Quick Presets */}
            <View style={styles.unitChipRow}>
              {['0.25', '0.5', '0.75', '1.0'].map((val) => (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.unitChip,
                    {
                      backgroundColor: bUnit === val ? colors.primary : colors.surface,
                      borderColor: bUnit === val ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setBUnit(val)}
                >
                  <Text style={[styles.unitChipText, { color: bUnit === val ? '#FFFFFF' : colors.text }]}>
                    {val} ইউনিট
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Input
              label="দুপুরের খাবার ইউনিট"
              placeholder="1.0"
              keyboardType="numeric"
              value={lUnit}
              onChangeText={setLUnit}
              required={true}
              helperText="ডিফল্ট: ১.০ (ফুল মিল)"
            />
            <View style={styles.unitChipRow}>
              {['0.5', '1.0', '1.5', '2.0'].map((val) => (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.unitChip,
                    {
                      backgroundColor: lUnit === val ? colors.primary : colors.surface,
                      borderColor: lUnit === val ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setLUnit(val)}
                >
                  <Text style={[styles.unitChipText, { color: lUnit === val ? '#FFFFFF' : colors.text }]}>
                    {val} ইউনিট
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Input
              label="রাতের খাবার ইউনিট"
              placeholder="1.0"
              keyboardType="numeric"
              value={dUnit}
              onChangeText={setDUnit}
              required={true}
              helperText="ডিফল্ট: ১.০ (ফুল মিল)"
            />
            <View style={styles.unitChipRow}>
              {['0.5', '1.0', '1.5', '2.0'].map((val) => (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.unitChip,
                    {
                      backgroundColor: dUnit === val ? colors.primary : colors.surface,
                      borderColor: dUnit === val ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setDUnit(val)}
                >
                  <Text style={[styles.unitChipText, { color: dUnit === val ? '#FFFFFF' : colors.text }]}>
                    {val} ইউনিট
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </Card>

          {/* Rent & Shared Expense Policy */}
          <Card style={styles.card}>
            <Text style={[styles.sectionTitle, { color: colors.primary }]}>মেস পলিসি ও খরচের বণ্টন নীতি</Text>

            {/* Rent Proration */}
            <Text style={[styles.policyLabel, { color: colors.text }]}>সিট ভাড়া হিসাব পদ্ধতি</Text>
            <View style={styles.policyRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.policyBtn,
                  {
                    backgroundColor: rentPolicy === 'daily' ? colors.badgeBg : colors.surface,
                    borderColor: rentPolicy === 'daily' ? colors.primary : colors.border,
                    borderWidth: rentPolicy === 'daily' ? 2 : 1,
                  },
                ]}
                onPress={() => setRentPolicy('daily')}
              >
                <Text style={[styles.policyBtnTitle, { color: rentPolicy === 'daily' ? colors.primary : colors.text }]}>
                  দৈনিক ভাড়া (Daily Prorated)
                </Text>
                <Text style={[styles.policyBtnSub, { color: colors.textSecondary }]}>
                  মেম্বার যেদিন মেসে যোগ দেবে বা ছাড়বে কেবল সেই কয়দিনের আনুপাতিক ভাড়া হবে
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.policyBtn,
                  {
                    backgroundColor: rentPolicy === 'full_month' ? colors.badgeBg : colors.surface,
                    borderColor: rentPolicy === 'full_month' ? colors.primary : colors.border,
                    borderWidth: rentPolicy === 'full_month' ? 2 : 1,
                  },
                ]}
                onPress={() => setRentPolicy('full_month')}
              >
                <Text style={[styles.policyBtnTitle, { color: rentPolicy === 'full_month' ? colors.primary : colors.text }]}>
                  স্থির মাসিক (Full Month)
                </Text>
                <Text style={[styles.policyBtnSub, { color: colors.textSecondary }]}>
                  পুরো মাসের নির্দিষ্ট এককালীন সিট ভাড়া প্রযোজ্য হবে
                </Text>
              </TouchableOpacity>
            </View>

            {/* Shared Expenses */}
            <Text style={[styles.policyLabel, { color: colors.text, marginTop: 14 }]}>
              শেয়ার্ড খরচের বণ্টন নীতি (ওয়াইফাই, গ্যাস, খালা বিল ইত্যাদি)
            </Text>
            <View style={styles.policyRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.policyBtn,
                  {
                    backgroundColor: sharedExpensePolicy === 'equal' ? colors.badgeBg : colors.surface,
                    borderColor: sharedExpensePolicy === 'equal' ? colors.primary : colors.border,
                    borderWidth: sharedExpensePolicy === 'equal' ? 2 : 1,
                  },
                ]}
                onPress={() => setSharedExpensePolicy('equal')}
              >
                <Text style={[styles.policyBtnTitle, { color: sharedExpensePolicy === 'equal' ? colors.primary : colors.text }]}>
                  সমবন্টন (Equal Share)
                </Text>
                <Text style={[styles.policyBtnSub, { color: colors.textSecondary }]}>
                  সকল সক্রিয় মেম্বারের মধ্যে সমানভাবে ভাগ হবে
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.policyBtn,
                  {
                    backgroundColor: sharedExpensePolicy === 'presence_based' ? colors.badgeBg : colors.surface,
                    borderColor: sharedExpensePolicy === 'presence_based' ? colors.primary : colors.border,
                    borderWidth: sharedExpensePolicy === 'presence_based' ? 2 : 1,
                  },
                ]}
                onPress={() => setSharedExpensePolicy('presence_based')}
              >
                <Text style={[styles.policyBtnTitle, { color: sharedExpensePolicy === 'presence_based' ? colors.primary : colors.text }]}>
                  উপস্থিতি ও মিল ভিত্তিক (Presence Based)
                </Text>
                <Text style={[styles.policyBtnSub, { color: colors.textSecondary }]}>
                  যে মেম্বার যত দিন মেসে উপস্থিত ও মিল চালু রাখবে সে অনুযায়ী আনুপাতিক ভাগ হবে
                </Text>
              </TouchableOpacity>
            </View>

            {/* Auto Lock Toggle */}
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.autoLockRow,
                {
                  backgroundColor: autoLock ? colors.badgeBg : colors.surface,
                  borderColor: autoLock ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setAutoLock(!autoLock)}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.autoLockTitle, { color: colors.text }]}>
                  স্বয়ংক্রিয় মিল বুকিং লক (Auto Lock)
                </Text>
                <Text style={[styles.autoLockSub, { color: colors.textSecondary }]}>
                  ডেডলাইনের সময় পার হওয়ার সাথে সাথে মেম্বারদের মিল বুকিং লক হয়ে যাবে
                </Text>
              </View>
              <Badge label={autoLock ? 'সক্রিয় (ON)' : 'নিষ্ক্রিয় (OFF)'} variant={autoLock ? 'success' : 'neutral'} />
            </TouchableOpacity>
          </Card>

          {/* Production Readiness & Clean Data Card */}
          <Card style={[styles.card, { borderColor: '#10B981', borderWidth: 1.5, backgroundColor: colors.surface }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="sparkles" size={20} color="#10B981" style={{ marginRight: 8 }} />
                <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
                  প্রোডাকশন ডেটা ও ক্লিন ডাটাবেজ
                </Text>
              </View>
              <Badge label="Production Ready" variant="success" />
            </View>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              অ্যাপটি লাইভ প্রোডাকশনে ব্যবহারের সময় মেসের সকল ডেমো নোটিশ, রুলস, বাজারের পালা ও নমুনা রেকর্ড মুছে ফেলে ১০০% ফ্রেশ ও বাস্তব ডাটাবেজে রূপান্তর করুন।
            </Text>
            <Button
              title="সমস্ত ডেমো ডাটা সাফ করুন (Clear All Demo Data)"
              variant="outline"
              size="md"
              isLoading={clearingDemo}
              icon={<Ionicons name="trash-outline" size={16} color="#DC2626" />}
              style={{ borderColor: '#F87171' }}
              onPress={handleClearDemoData}
            />
          </Card>

          <Button
            title="সেটিংস সংরক্ষণ ও ডাটাবেজে আপডেট করুন"
            variant="primary"
            size="lg"
            isLoading={loading}
            style={{ marginTop: 10, marginBottom: 24 }}
            onPress={handleSave}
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
  card: { padding: 16, marginBottom: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  sub: { fontSize: 12, lineHeight: 18, marginBottom: 10 },
  unitChipRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
    marginTop: -2,
  },
  unitChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  unitChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  policyLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  policyRow: {
    gap: 8,
  },
  policyBtn: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  policyBtnTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  policyBtnSub: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 16,
  },
  autoLockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    marginTop: 14,
  },
  autoLockTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  autoLockSub: {
    fontSize: 11,
    marginTop: 2,
  },
});
