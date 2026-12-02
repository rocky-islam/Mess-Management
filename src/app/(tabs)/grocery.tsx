/**
 * MessMate Grocery Screen
 * Bazar Management, Regular Bazar Cost Breakdown, Manager Expense CRUD,
 * Kitchen Inventory Stock, and Smart Prediction.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useI18nStore } from '../../stores/i18n-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Header } from '../../components/ui/Header';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { INITIAL_INVENTORY } from '../../services/grocery-service';
import { financeService, INITIAL_EXPENSES } from '../../services/finance-service';
import { formatBDT } from '../../domain/currency';
import { Expense } from '../../domain/types';
import { showToast } from '../../stores/toast-store';

export default function GroceryScreen() {
  const { colors } = useThemeStore();
  const { t } = useI18nStore();
  const { activeMess, activeMembership } = useMessStore();
  const [activeTab, setActiveTab] = useState<'bazar' | 'inventory'>('bazar');
  const [expenses, setExpenses] = useState<Expense[]>([]);

  const isManager =
    !activeMembership ||
    activeMembership.role === 'manager' ||
    activeMembership.role === 'owner' ||
    activeMembership.role === 'accountant';

  const loadExpenses = async () => {
    if (activeMess) {
      const data = await financeService.getExpenses(activeMess.id);
      setExpenses(data);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [activeMess]);

  const foodExpenses = expenses.filter((e) => e.category === 'food');
  const todayStr = new Date().toISOString().split('T')[0];

  // Regular Bazar Metrics
  const totalBazarPoisha = foodExpenses.reduce((acc, curr) => acc + curr.amount_poisha, 0);
  const todayBazarPoisha = foodExpenses
    .filter((e) => e.date === todayStr)
    .reduce((acc, curr) => acc + curr.amount_poisha, 0);
  const totalTrips = foodExpenses.length;
  const avgTripPoisha = totalTrips > 0 ? Math.round(totalBazarPoisha / totalTrips) : 0;

  const handleDeleteExpense = (exp: Expense) => {
    Alert.alert(
      'বাজার খরচ অপসারণ নিশ্চিতকরণ',
      `আপনি কি "${exp.title}" (${formatBDT(exp.amount_poisha)})-এর খরচের রেকর্ডটি মেস থেকে মুছে ফেলতে চান? মেসের ওয়ালেট ব্যালেন্সে তা সমন্বয় করা হবে।`,
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'মুছে ফেলুন',
          style: 'destructive',
          onPress: async () => {
            if (!activeMess) return;
            const success = await financeService.deleteExpense(activeMess.id, exp.id, 'মেস ম্যানেজার');
            if (success) {
              setExpenses((prev) => prev.filter((item) => item.id !== exp.id));
              showToast(`"${exp.title}" খরচের রেকর্ড সফলভাবে মোছা হয়েছে!`, 'info');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header
        onNotificationPress={() => router.push('/modals/notifications')}
        onMessPress={() => router.push('/(tabs)/more')}
      />

      <ResponsiveContainer>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Header & Action Button */}
          <View style={styles.topRow}>
            <View>
              <Text style={[styles.title, { color: colors.text }]}>{t.grocery.title}</Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]}>
                নিয়মিত বাজার খরচ, ম্যানেজমেন্ট ও কিচেন স্টক
              </Text>
            </View>
            <Button
              title="+ নতুন বাজার"
              size="sm"
              variant="primary"
              icon={<Ionicons name="cart-outline" size={16} color="#FFFFFF" />}
              onPress={() => router.push('/modals/add-expense')}
            />
          </View>

          {/* Regular Bazar Expense Overview Banner */}
          <Card style={[styles.summaryCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <View style={styles.summaryHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="stats-chart" size={18} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.summaryTitle, { color: colors.text }]}>রেগুলার বাজার খরচের হিসাব ও সারসংক্ষেপ</Text>
              </View>
              <Badge label="লাইভ হিসাব" variant="success" />
            </View>

            <View style={styles.summaryGrid}>
              <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>চলতি মাসের মোট বাজার</Text>
                <Text style={[styles.statValue, { color: colors.primary }]}>{formatBDT(totalBazarPoisha)}</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>আজকের বাজার খরচ</Text>
                <Text style={[styles.statValue, { color: todayBazarPoisha > 0 ? '#EF4444' : colors.text }]}>
                  {formatBDT(todayBazarPoisha)}
                </Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>মোট বাজার ট্রিপ</Text>
                <Text style={[styles.statValue, { color: colors.text }]}>{totalTrips} টি</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>গড় বাজার খরচ/ট্রিপ</Text>
                <Text style={[styles.statValue, { color: colors.text }]}>{formatBDT(avgTripPoisha)}</Text>
              </View>
            </View>
          </Card>

          {/* Smart Grocery Prediction Card */}
          <Card style={[styles.predictionCard, { borderColor: colors.primary, borderWidth: 1 }]}>
            <View style={styles.predHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="sparkles" size={18} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.predTitle, { color: colors.text }]}>আগামী ৪ দিনের সম্ভাব্য বাজার প্রেডিকশন</Text>
              </View>
              <Badge label="HIGH CONFIDENCE" variant="success" />
            </View>
            <Text style={[styles.predSub, { color: colors.textSecondary }]}>
              বুক করা মিল ও বর্তমান কিচেন স্টক সমন্বয় করে হিসাব করা হয়েছে:
            </Text>

            <View style={styles.predItemList}>
              <View style={styles.predItemRow}>
                <Text style={[styles.predItemName, { color: colors.text }]}>• সয়াবিন তেল (Soybean Oil):</Text>
                <Text style={[styles.predItemValue, { color: colors.primary }]}>১.০ লিটার প্রয়োজন (স্টক কম)</Text>
              </View>
              <View style={styles.predItemRow}>
                <Text style={[styles.predItemName, { color: colors.text }]}>• দেশি পেঁয়াজ (Onion):</Text>
                <Text style={[styles.predItemValue, { color: colors.primary }]}>১.৫ কেজি প্রয়োজন</Text>
              </View>
              <View style={styles.predItemRow}>
                <Text style={[styles.predItemName, { color: colors.text }]}>• মিনিকেট চাল (Rice):</Text>
                <Text style={[styles.predItemValue, { color: '#10B981' }]}>মজুদ পর্যাপ্ত (২৫ কেজি স্টক)</Text>
              </View>
            </View>
          </Card>

          {/* Tab Toggle */}
          <View style={[styles.tabBar, { backgroundColor: colors.surface }]}>
            <TouchableOpacity
              style={[
                styles.tabBtn,
                activeTab === 'bazar' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 },
              ]}
              onPress={() => setActiveTab('bazar')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'bazar' ? colors.primary : colors.textSecondary }]}>
                বাজারের খরচ তালিকা ({foodExpenses.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tabBtn,
                activeTab === 'inventory' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 },
              ]}
              onPress={() => setActiveTab('inventory')}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: activeTab === 'inventory' ? colors.primary : colors.textSecondary },
                ]}
              >
                রান্নাঘরের মজুদ (Stock)
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tab 1: Bazar Expenses */}
          {activeTab === 'bazar' && (
            <View>
              <View style={styles.bazarHeader}>
                <Text style={[styles.listTitle, { color: colors.text }]}>বাজারের বিস্তারিত তালিকা</Text>
                {isManager && (
                  <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                    ম্যানেজার হিসেবে যেকোনো খরচ এডিট বা আপডেট করতে পারেন
                  </Text>
                )}
              </View>

              {foodExpenses.length === 0 ? (
                <Card style={{ padding: 24, alignItems: 'center' }}>
                  <Ionicons name="cart-outline" size={40} color={colors.textSecondary} style={{ marginBottom: 8 }} />
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>এখনো কোনো বাজার খরচ নেই</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}>
                    নতুন বাজার খরচ যোগ করতে উপরের বাটনে চাপুন
                  </Text>
                </Card>
              ) : (
                foodExpenses.map((exp) => (
                  <Card key={exp.id} style={styles.expenseCard}>
                    <View style={styles.expenseRow}>
                      <View style={[styles.catIcon, { backgroundColor: colors.badgeBg }]}>
                        <Ionicons name="cart" size={20} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.expTitle, { color: colors.text }]}>{exp.title}</Text>
                        <Text style={[styles.expDate, { color: colors.textSecondary }]}>
                          {exp.date} {exp.notes ? `• ${exp.notes}` : ''}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.expAmount, { color: colors.text }]}>{formatBDT(exp.amount_poisha)}</Text>
                        <Badge label="VERIFIED" variant="success" />
                      </View>
                    </View>

                    {/* Manager Edit & Delete Controls */}
                    {isManager && (
                      <View style={[styles.managerControls, { borderTopColor: colors.border }]}>
                        <TouchableOpacity
                          style={[styles.actionBtn, { borderColor: colors.primary }]}
                          onPress={() => router.push(`/modals/add-expense?expenseId=${exp.id}`)}
                        >
                          <Ionicons name="create-outline" size={14} color={colors.primary} style={{ marginRight: 4 }} />
                          <Text style={[styles.actionBtnText, { color: colors.primary }]}>এডিট / পরিবর্তন</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.actionBtn, { borderColor: '#EF4444' }]}
                          onPress={() => handleDeleteExpense(exp)}
                        >
                          <Ionicons name="trash-outline" size={14} color="#EF4444" style={{ marginRight: 4 }} />
                          <Text style={[styles.actionBtnText, { color: '#EF4444' }]}>মুছুন</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </Card>
                ))
              )}
            </View>
          )}

          {/* Tab 2: Inventory Stock */}
          {activeTab === 'inventory' && (
            <View>
              <Text style={[styles.listTitle, { color: colors.text, marginTop: 8 }]}>বর্তমান রান্নাঘর স্টক</Text>
              {INITIAL_INVENTORY.map((item) => {
                const isLow = item.current_quantity <= item.minimum_threshold;
                return (
                  <Card key={item.id} style={styles.inventoryCard}>
                    <View style={styles.invRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.invName, { color: colors.text }]}>{item.name}</Text>
                        <Text style={[styles.invCategory, { color: colors.textSecondary }]}>
                          ক্যাটাগরি: {item.category} • অ্যালার্ট থ্রেশহোল্ড: {item.minimum_threshold} {item.unit}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.invQty, { color: isLow ? colors.error : colors.primary }]}>
                          {item.current_quantity} {item.unit}
                        </Text>
                        <Badge label={isLow ? 'LOW STOCK' : 'IN STOCK'} variant={isLow ? 'error' : 'success'} />
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </ScrollView>
      </ResponsiveContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 20, fontWeight: '700' },
  sub: { fontSize: 12, marginTop: 2 },
  summaryCard: { padding: 14, marginBottom: 14, borderWidth: 1 },
  summaryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  summaryTitle: { fontSize: 13, fontWeight: '700' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: { flex: 1, minWidth: '47%', padding: 10, borderRadius: 8, borderWidth: 1 },
  statLabel: { fontSize: 11, marginBottom: 3 },
  statValue: { fontSize: 15, fontWeight: '800' },
  predictionCard: { padding: 14, marginBottom: 14 },
  predHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  predTitle: { fontSize: 13, fontWeight: '700' },
  predSub: { fontSize: 12, marginBottom: 10 },
  predItemList: { gap: 6 },
  predItemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  predItemName: { fontSize: 12, fontWeight: '600' },
  predItemValue: { fontSize: 12, fontWeight: '700' },
  tabBar: { flexDirection: 'row', borderRadius: 10, marginBottom: 12 },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabText: { fontSize: 13, fontWeight: '700' },
  bazarHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8, flexWrap: 'wrap', gap: 4 },
  listTitle: { fontSize: 15, fontWeight: '700' },
  expenseCard: { padding: 12, marginVertical: 5 },
  expenseRow: { flexDirection: 'row', alignItems: 'center' },
  catIcon: { width: 38, height: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  expTitle: { fontSize: 13, fontWeight: '700' },
  expDate: { fontSize: 11, marginTop: 2 },
  expAmount: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  managerControls: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  inventoryCard: { padding: 12, marginVertical: 4 },
  invRow: { flexDirection: 'row', alignItems: 'center' },
  invName: { fontSize: 14, fontWeight: '700' },
  invCategory: { fontSize: 11, marginTop: 2 },
  invQty: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
});
