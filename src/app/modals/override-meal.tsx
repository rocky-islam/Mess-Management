/**
 * MessMate Manager Override Modal
 * Enforces mandatory reason, server-side audit recording, and transparency notifications.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { safeBack } from '../../utils/navigation';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { useAuthStore } from '../../stores/auth-store';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { showToast } from '../../stores/toast-store';
import { mealService } from '../../services/meal-service';
import { memberService } from '../../services/member-service';
import { MealPeriod, MealOverrideAudit, MessMember } from '../../domain/types';

export default function OverrideMealModal() {
  const { colors } = useThemeStore();
  const { activeMess } = useMessStore();
  const { user } = useAuthStore();
  const { date: paramDate } = useLocalSearchParams<{ date?: string }>();
  const targetDate = paramDate || new Date().toISOString().split('T')[0];

  const [members, setMembers] = useState<MessMember[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [mealPeriod, setMealPeriod] = useState<MealPeriod>('lunch');
  const [newStatus, setNewStatus] = useState<'on' | 'off'>('on');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [audits, setAudits] = useState<MealOverrideAudit[]>([]);

  useEffect(() => {
    if (activeMess) {
      mealService.getOverrideAudits(activeMess.id).then(setAudits);
      memberService.getMembers(activeMess.id).then((mList) => {
        setMembers(mList);
        if (mList.length > 0) setSelectedMemberId(mList[0].id);
      });
    }
  }, [activeMess]);

  const handleSaveOverride = async () => {
    if (!reason || reason.trim().length < 3) {
      Alert.alert('কারণ প্রয়োজন', 'স্বচ্ছতা ও অডিটের স্বার্থে মিল পরিবর্তনের কারণ উল্লেখ করা বাধ্যতামূলক।');
      return;
    }

    if (!activeMess) return;

    setLoading(true);
    const selectedMember = members.find((m) => m.id === selectedMemberId);

    const result = await mealService.overrideMemberMeal({
      messId: activeMess.id,
      memberId: selectedMemberId,
      memberName: selectedMember?.profile?.full_name || 'Member',
      date: targetDate,
      mealPeriod,
      newStatus,
      changedBy: user?.id || '00000000-0000-0000-0000-000000000001',
      reason,
    });

    setLoading(false);
    if (result.success) {
      showToast('মিল ওভাররাইড সফলভাবে সম্পন্ন হয়েছে ও অডিট লগ তৈরি হয়েছে!', 'success');
      safeBack();
    } else {
      showToast(result.message, 'error');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>ম্যানেজার মিল ওভাররাইড</Text>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ResponsiveContainer>
        <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.warningCard}>
          <Ionicons name="shield-checkmark" size={20} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={[styles.warningText, { color: colors.primary }]}>
            ম্যানেজার দ্বারা কৃত প্রতিটি মিল পরিবর্তন অডিট লগে লিপিবদ্ধ হবে এবং সমস্ত মেম্বারদের কাছে নোটিফিকেশন যাবে।
          </Text>
        </Card>

        {/* Member Selector */}
        <Text style={[styles.fieldLabel, { color: colors.text }]}>মেম্বার নির্বাচন করুন</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.memberScroll}>
          {members.map((m) => {
            const isSelected = m.id === selectedMemberId;
            return (
              <TouchableOpacity
                key={m.id}
                onPress={() => setSelectedMemberId(m.id)}
                style={[
                  styles.memberChip,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ color: isSelected ? '#FFFFFF' : colors.text, fontWeight: '600' }}>
                  {m.profile?.full_name || 'সদস্য'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Meal Period */}
        <Text style={[styles.fieldLabel, { color: colors.text }]}>মিল পিরিয়ড</Text>
        <View style={styles.row}>
          {(['breakfast', 'lunch', 'dinner'] as MealPeriod[]).map((p) => {
            const isSelected = p === mealPeriod;
            return (
              <TouchableOpacity
                key={p}
                onPress={() => setMealPeriod(p)}
                style={[
                  styles.toggleBtn,
                  {
                    backgroundColor: isSelected ? colors.badgeBg : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ color: isSelected ? colors.primary : colors.text, fontWeight: '700' }}>
                  {p.toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* New Status */}
        <Text style={[styles.fieldLabel, { color: colors.text }]}>নতুন স্ট্যাটাস</Text>
        <View style={styles.row}>
          <TouchableOpacity
            onPress={() => setNewStatus('on')}
            style={[
              styles.toggleBtn,
              {
                backgroundColor: newStatus === 'on' ? colors.badgeBg : colors.surface,
                borderColor: newStatus === 'on' ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={{ color: newStatus === 'on' ? colors.primary : colors.text, fontWeight: '700' }}>
              মিল চালু (ON)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setNewStatus('off')}
            style={[
              styles.toggleBtn,
              {
                backgroundColor: newStatus === 'off' ? '#FEE2E2' : colors.surface,
                borderColor: newStatus === 'off' ? '#EF4444' : colors.border,
              },
            ]}
          >
            <Text style={{ color: newStatus === 'off' ? '#B91C1C' : colors.text, fontWeight: '700' }}>
              মিল বন্ধ (OFF)
            </Text>
          </TouchableOpacity>
        </View>

        {/* Reason Input */}
        <Input
          label="পরিবর্তনের কারণ"
          placeholder="যেমন: সদস্যের জরুরি অনুরোধ / বিশেষ মিটিং"
          value={reason}
          onChangeText={setReason}
          required={true}
          helperText={`ন্যূনতম ৩ অক্ষর প্রয়োজন (বর্তমান: ${reason.trim().length} অক্ষর)`}
        />

        {/* Quick Reason Suggestions */}
        <Text style={[styles.presetTitle, { color: colors.textSecondary }]}>
          দ্রুত কারণ নির্বাচনের জন্য ক্লিক করুন:
        </Text>
        <View style={styles.quickReasonRow}>
          {[
            'মেম্বার কল করে নিশ্চিত করেছেন',
            'জরুরি প্রয়োজনে মেসের বাইরে আছেন',
            'গেস্টের জন্য অতিরিক্ত মিল বুকিং',
            'ভুলবশত বুকিং অফ করা হয়েছিল',
            'অফিসে বিশেষ কাজের জন্য মিল বাতিল',
          ].map((rText) => (
            <TouchableOpacity
              key={rText}
              style={[
                styles.quickReasonChip,
                {
                  backgroundColor: reason === rText ? colors.primary : colors.surface,
                  borderColor: reason === rText ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setReason(rText)}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: reason === rText ? '#FFFFFF' : colors.text }}>
                • {rText}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title="ওভাররাইড নিশ্চিত করুন ও নোটিফাই পাঠান"
          variant="primary"
          size="lg"
          isLoading={loading}
          style={{ marginTop: 20 }}
          onPress={handleSaveOverride}
        />

        {/* Audit Trail Log History */}
        <Text style={[styles.fieldLabel, { color: colors.text, marginTop: 24 }]}>
          ম্যানেজার অ্যাক্টিভিটি ও অডিট হিস্ট্রি ({audits.length})
        </Text>
        {audits.length === 0 ? (
          <Card style={{ padding: 14 }}>
            <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center' }}>
              এখনো কোনো ম্যানেজার মিল ওভাররাইড অডিট রেকর্ড নেই।
            </Text>
          </Card>
        ) : (
          audits.map((a) => (
            <Card key={a.id} style={styles.auditCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={[styles.auditDate, { color: colors.textSecondary }]}>
                  {a.date} • {a.meal_period.toUpperCase()}
                </Text>
                <Badge
                  label={a.new_status === 'on' ? 'FORCED ON' : 'FORCED OFF'}
                  variant={a.new_status === 'on' ? 'success' : 'error'}
                />
              </View>
              <Text style={[styles.auditReason, { color: colors.text }]}>
                কারণ: {a.reason}
              </Text>
              <Text style={[styles.auditMeta, { color: colors.textSecondary }]}>
                সার্ভার টাইম: {new Date(a.server_timestamp).toLocaleString('bn-BD')}
              </Text>
            </Card>
          ))
        )}
        </ScrollView>
      </ResponsiveContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  closeBtn: { padding: 4 },
  content: { padding: 16 },
  warningCard: { flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 16 },
  warningText: { fontSize: 12, flex: 1, lineHeight: 18 },
  fieldLabel: { fontSize: 13, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  memberScroll: { flexDirection: 'row', marginBottom: 10 },
  memberChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  presetTitle: { fontSize: 11, fontWeight: '700', marginTop: 4, marginBottom: 6 },
  quickReasonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  quickReasonChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  toggleBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1.5, alignItems: 'center' },
  auditCard: { padding: 12, marginVertical: 4 },
  auditDate: { fontSize: 11, fontWeight: '700' },
  auditReason: { fontSize: 13, fontWeight: '600', marginVertical: 3 },
  auditMeta: { fontSize: 10, fontStyle: 'italic' },
});
